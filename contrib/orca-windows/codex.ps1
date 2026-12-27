# Orca 恢復 Codex 時，若這個 session 用過 agent-bridge，就沿用原本的名稱。說明見 README.md。
$real = (Get-Command codex -CommandType ExternalScript, Application -All -ErrorAction Stop |
    Where-Object { (Split-Path $_.Source) -ne $PSScriptRoot } | Select-Object -First 1).Source
$prefix = @()
$js = Join-Path (Split-Path $real) 'node_modules\@openai\codex\bin\codex.js'
if (Test-Path -LiteralPath $js) { $real = (Get-Command node -CommandType Application | Select-Object -First 1).Source; $prefix = @($js) }

$argv = @($args)
$uuid = '^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$'
$id = $null
$i = [Array]::IndexOf($argv, 'resume')
if ($i -ge 0 -and $i + 1 -lt $argv.Count -and "$($argv[$i + 1])" -match $uuid) { $id = "$($argv[$i + 1])" }
$name = if ($id) { & node "$PSScriptRoot\lookup.cjs" codex $id 2>$null | Select-Object -First 1 }

$oldName = $env:AGENT_BRIDGE_NAME
$oldThread = $env:AGENT_BRIDGE_CODEX_THREAD
$oldCwd = $env:AGENT_BRIDGE_CODEX_CWD
try {
    if ($name) {
        if (-not $oldName) { . "$PSScriptRoot\abg.ps1"; $env:AGENT_BRIDGE_NAME = Get-AbgRestoredName 'codex' $name }
        # 讓 agent-bridge 一啟動就上線（需要本 repo 的 AGENT_BRIDGE_CODEX_THREAD 支援）；否則要等 Codex 跑第一輪
        $env:AGENT_BRIDGE_CODEX_THREAD = $id
        $env:AGENT_BRIDGE_CODEX_CWD = (Get-Location -PSProvider FileSystem).ProviderPath
        $argv = @('-c', 'plugins.agent-bridge@agent-bridge.enabled=true') + $argv
    }
    if ($MyInvocation.ExpectingInput) { $input | & $real @prefix @argv } else { & $real @prefix @argv }
} finally {
    $env:AGENT_BRIDGE_NAME = $oldName
    $env:AGENT_BRIDGE_CODEX_THREAD = $oldThread
    $env:AGENT_BRIDGE_CODEX_CWD = $oldCwd
}
exit $LASTEXITCODE
