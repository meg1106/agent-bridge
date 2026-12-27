# Orca on Windows

PowerShell 5.1 wrappers that keep agent-bridge working across Orca hibernation, and pair the two panes of one Orca tab.

| File | Purpose |
|---|---|
| `abg.ps1` | `abg claude` / `abg codex`: start with agent-bridge, named `<agent>-<folder>-<first 4 of the Orca tab id>`. `--pair <name>` sets the shared part yourself. |
| `claude.ps1`, `codex.ps1` | Placed first on `PATH` inside Orca. When Orca restores a session that used agent-bridge, they add the same options and name again. An automatic name is derived from the tab again, so both panes always match; a `--pair` name is kept. Other sessions start unchanged. |
| `lookup.cjs` | Reads the last bridge name of a session from `~/.agent-bridge/bridge.db` (read-only). |
| `auto-enter.cjs` | Answers Claude Code's development-channel confirmation once, during such a restore only. |

**`auto-enter.cjs` skips a safety prompt of Claude Code.** It acts only when agent-bridge is the only listed channel, in its own pane, within 30 seconds. Leave the file out if you want to confirm yourself.

## Setup

1. Copy this folder to `~\.claude\abg-shim`.
2. Create `~\.claude\abg-settings.json`: `{"enabledPlugins":{"agent-bridge@agent-bridge":true}}`
3. Add to the PowerShell profile:

   ```powershell
   . "$HOME\.claude\abg-shim\abg.ps1"
   if ($env:ORCA_TERMINAL_HANDLE -and $env:PATH -notlike "*\.claude\abg-shim;*") {
       $env:PATH = "$HOME\.claude\abg-shim;$env:PATH"
   }
   ```
4. Set `"pairOnly": true` in `~\.agent-bridge\config.json`.

Orca learns a Codex session id only after its first message, so say something to a new Codex before hibernating it.
