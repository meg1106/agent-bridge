// 用法：node auto-enter.cjs <terminal-handle>
// 只在看到「development channels 確認畫面，且 channel 只有 agent-bridge」時送一次 Enter；30 秒沒看到就結束。
const { execFileSync } = require('node:child_process');
const CHANNEL = 'plugin:agent-bridge@agent-bridge';

function isAgentBridgePrompt(screen) {
  const lines = screen.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  const start = lines.lastIndexOf('WARNING: Loading development channels');
  if (start < 0) return false;
  const box = lines.slice(start);
  const channels = box.filter((l) => l.startsWith('Channels:'));
  return channels.length === 1 && channels[0] === `Channels: ${CHANNEL}`
    && box.includes('❯ 1. I am using this for local development')
    && /^enter to confirm/i.test(box[box.length - 1]);
}

function main(handle) {
  if (!/^term_[0-9a-f-]+$/.test(handle || '')) return;
  const orca = (...args) => execFileSync('orca', ['terminal', ...args, '--terminal', handle],
    { shell: true, windowsHide: true, encoding: 'utf8', timeout: 10000, stdio: ['ignore', 'pipe', 'ignore'] });
  const deadline = Date.now() + 30000;
  while (Date.now() < deadline) {
    try {
      if (isAgentBridgePrompt(orca('read', '--screen'))) { orca('send', '--enter'); return; }
    } catch {}
    Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 500);
  }
}

if (require.main === module) main(process.argv[2]);
module.exports = { isAgentBridgePrompt };
