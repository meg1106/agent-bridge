<p align="center">
  <img src="assets/logo.svg" width="96" alt="agent-bridge logo: a bridge arch with a coral and a mint pillar">
</p>

<h1 align="center"><a href="https://github.com/stablyai/orca">Orca</a> 專用 Agent-Bridge</h1>

> 這是 [rennerdo30/agent-bridge](https://github.com/rennerdo30/agent-bridge) 的 fork，讓它能在 Windows 上和 [Orca](https://github.com/stablyai/orca) 搭配使用。目前版本 `0.33.2-fork.1`，以原版 0.33.1 為基礎。

在同一個 Orca 分頁裡，左邊開 Claude、右邊開 Codex，兩邊會自動配對，可以直接互傳訊息：

<p align="center">
  <img src="docs/images/orca-demo.gif" alt="示範：在 Claude 輸入「請 Codex 審查 price.js」，右邊的 Codex 收到後開始審查，再把結果傳回左邊的 Claude">
</p>

## 和原版差在哪

| 功能 | 原版 | 這個 fork |
|---|---|---|
| Orca 休眠恢復後 | Claude 收不到即時推送，要自己重開 | 左右兩格自動重新連上 |
| 配對 | 自己指定要傳給哪個對話 | 同一個分頁自動配對，只和自己的另一半互傳 |
| 恢復的 Codex | 說第一句話後才上線 | 立刻上線 |
| Codex 上線、斷線 | 不會通知 Claude | 會通知 Claude |

其他功能和原版相同。

## 安裝

需要 Windows、PowerShell 5.1、Node.js 24 以上、Git，以及已安裝的 Orca、Claude Code 和 Codex。

**1. 安裝外掛**

```powershell
npx -y github:meg1106/agent-bridge#v0.33.2-fork.1 install claude codex
```

如果已經裝過原版 agent-bridge，要先移除原本的 marketplace，才會改從這個 fork 安裝：

```powershell
claude plugin marketplace remove agent-bridge
codex plugin marketplace remove agent-bridge
```

**2. 設定 Orca 用的腳本**

照 [contrib/orca-windows](contrib/orca-windows/README.md) 的步驟設定，完成後就有 `abg` 指令。

> ⚠️ 其中的 `auto-enter.cjs` 會在 Orca 恢復對話時，自動通過 Claude Code 的開發用 channel 確認畫面。想自己確認的話，不要放這個檔案。

**3. 只在使用 `abg` 時載入（選用）**

想讓一般的 `claude`、`codex` 不載入 agent-bridge，就把外掛預設關閉，`abg` 會自己開啟：

- Claude：執行 `claude plugin disable agent-bridge@agent-bridge`
- Codex：把 `~\.codex\config.toml` 裡 `[plugins."agent-bridge@agent-bridge"]` 的 `enabled` 改成 `false`

## 使用

1. 在 Orca 分頁輸入 `abg claude`，看到 channel 確認畫面時按 Enter。
2. 把分頁向右分割，在右邊輸入 `abg codex`。
3. Codex 第一次啟動時會要求審查 hooks，看過後選擇信任。接著先跟它說一句話，它才會連上。Claude 會收到「✅ Codex 已連上」。
4. 直接跟 Claude 說「請 Codex 幫忙審查這段程式」就可以了。

Orca 休眠恢復後不用重做這些步驟。

想自己取配對名稱時，左右兩邊要用同一個名稱：

```powershell
abg claude --pair review
abg codex --pair review
```

## 設定

寫在 `~\.agent-bridge\config.json`：

| 設定 | 預設 | 說明 |
|---|---|---|
| `pairOnly` | `false` | 設為 `true` 時，只和自己的另一半互傳。搭配 Orca 使用時建議開啟 |
| `pairNotices` | `true` | Codex 上線或斷線滿 5 秒時通知 Claude。要開啟 `pairOnly` 才有作用 |

> ⚠️ 開啟 `jobCloseCleanup` 或執行 `agent-bridge cleanup --yes` 前，請先看[原版的刪除說明](https://github.com/rennerdo30/agent-bridge#readme)。預設不會刪除任何檔案。

## 版號

`0.33.2-fork.1` 表示「原版 0.33.2 之前的第 1 個 fork 版」，新舊順序是 `0.33.1 < 0.33.2-fork.1 < 0.33.2`。
