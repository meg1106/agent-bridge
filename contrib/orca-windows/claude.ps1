# Orca 恢復 Claude 時，若這個 session 用過 agent-bridge，就補上 abg 的參數。說明見 README.md。
$real = (Get-Command claude -CommandType Application -ErrorAction Stop | Select-Object -First 1).Source
$argv = @($args)
$channel = 'plugin:agent-bridge@agent-bridge'
$uuid = '^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$'
$id = $null
$skip = @($argv | Where-Object { $_ -in '-p', '--print', '--fork-session', '--dangerously-load-development-channels', '--channels' })
$i = [Array]::IndexOf($argv, '--resume')
if (-not $skip -and $i -ge 0 -and $i + 1 -lt $argv.Count -and "$($argv[$i + 1])" -match $uuid) { $id = "$($argv[$i + 1])" }
$name = if ($id) { & node "$PSScriptRoot\lookup.cjs" claude $id 2>$null | Select-Object -First 1 }

$oldName = $env:AGENT_BRIDGE_NAME
try {
    if ($name) {
        if (-not $oldName) { . "$PSScriptRoot\abg.ps1"; $env:AGENT_BRIDGE_NAME = Get-AbgRestoredName 'claude' $name }
        $argv = @('--settings', "$HOME\.claude\abg-settings.json", '--dangerously-load-development-channels', $channel) + $argv
        if ($env:ORCA_TERMINAL_HANDLE) {
            Start-Process node -WindowStyle Hidden -ArgumentList "`"$PSScriptRoot\auto-enter.cjs`"", $env:ORCA_TERMINAL_HANDLE
        }
    }
    if ($MyInvocation.ExpectingInput) { $input | & $real @argv } else { & $real @argv }
} finally {
    $env:AGENT_BRIDGE_NAME = $oldName
}
exit $LASTEXITCODE
