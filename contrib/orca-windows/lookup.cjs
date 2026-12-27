// 用法：node lookup.cjs <claude|codex> <session-id>；印出上次的 agent-bridge 名稱，查不到就不印。唯讀。
const { DatabaseSync } = require('node:sqlite');
const [agent, id] = process.argv.slice(2);
try {
  const db = new DatabaseSync(require('os').homedir() + '/.agent-bridge/bridge.db', { readOnly: true });
  const rows = db.prepare('select identity from session_bindings where session_id = ? order by learned_at desc').all(id);
  for (const row of rows) {
    const parts = JSON.parse(row.identity); // [agent, pid, 啟動時間, 資料夾, 名稱]
    if (parts[0] === agent && /^[A-Za-z0-9][A-Za-z0-9._-]{0,63}$/.test(parts[4])) { console.log(parts[4]); break; }
  }
} catch {}
