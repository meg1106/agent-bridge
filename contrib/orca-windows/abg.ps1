# abg claude／abg codex：載入 agent-bridge，並讓同一個 Orca 分頁的左右兩格自動成對。說明見 README.md。
# 用法：abg claude [--pair 名稱] [其他參數]；abg codex [--pair 名稱] [其他參數]
# 不用 param() 區塊：否則 -p、--model 這類參數會被 PowerShell 當成自己的參數吃掉。

# 成對名稱：--pair 指定的，或「資料夾名-Orca 分頁 ID 前 4 碼」；不在 Orca 裡就回傳空值，用外掛的預設名稱。
function Get-AbgPairName([string]$Explicit) {
    if ($Explicit) {
        if ($Explicit -notmatch '^[A-Za-z0-9][A-Za-z0-9._-]{0,49}$') { throw "--pair 只能用英文、數字、點、底線、連字號，最多 50 字：$Explicit" }
        return $Explicit
    }
    if ("$env:ORCA_PANE_KEY" -notmatch '^([0-9a-f]{4})[0-9a-f-]*:') { return $null }
    $tab = $Matches[1]
    $folder = (Split-Path -Leaf (Get-Location).Path) -replace '[^A-Za-z0-9._-]+', '-' -replace '^[-._]+', ''
    if (-not $folder) { $folder = 'session' }
    return "$($folder.Substring(0, [Math]::Min(40, $folder.Length)))-$tab"
}

# 恢復時的名稱：外掛或 abg 自動取的（結尾是 4 碼十六進位，撞名時再加 -2）改用目前分頁的名稱，左右兩格才一定相同；--pair 自訂的照舊。
function Get-AbgRestoredName([string]$Agent, [string]$Recorded) {
    if ($Recorded -match '-[0-9a-f]{4}(-\d+)?$') {
        $pair = Get-AbgPairName ''
        if ($pair) { return "$Agent-$pair" }
    }
    return $Recorded
}

function abg {
    $tool = if ($args.Count -gt 0) { "$($args[0])" } else { '' }
    if ($tool -notin 'claude', 'codex') { Write-Host '用法：abg claude [--pair 名稱] [參數...]  或  abg codex [--pair 名稱] [參數...]'; return }
    $rest = @($args | Select-Object -Skip 1)
    $explicit = ''
    $i = [Array]::IndexOf($rest, '--pair')
    if ($i -ge 0) {
        if ($i + 1 -ge $rest.Count) { Write-Host '--pair 後面要接名稱'; return }
        $explicit = "$($rest[$i + 1])"
        $rest = @(for ($k = 0; $k -lt $rest.Count; $k++) { if ($k -ne $i -and $k -ne $i + 1) { $rest[$k] } })
    }
    try { $pair = Get-AbgPairName $explicit } catch { Write-Host $_.Exception.Message; return }
    $oldName = $env:AGENT_BRIDGE_NAME
    try {
        # 自己先設好的 AGENT_BRIDGE_NAME 照用，除非明確給了 --pair
        if ($pair -and ($explicit -or -not $oldName)) { $env:AGENT_BRIDGE_NAME = "$tool-$pair" }
        if ($env:AGENT_BRIDGE_NAME) { Write-Host "agent-bridge 名稱：$env:AGENT_BRIDGE_NAME" }
        if ($tool -eq 'claude') {
            # PowerShell 5.1 會吃掉傳給外部程式的 JSON 雙引號，所以改用設定檔
            claude --settings "$HOME\.claude\abg-settings.json" `
                --dangerously-load-development-channels plugin:agent-bridge@agent-bridge @rest
        } else {
            # 鍵名不可加引號，否則 Codex 不會套用這個覆寫
            codex -c plugins.agent-bridge@agent-bridge.enabled=true @rest
        }
    } finally {
        $env:AGENT_BRIDGE_NAME = $oldName
    }
}
