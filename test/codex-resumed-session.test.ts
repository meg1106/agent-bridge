import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { expect, it } from "vitest";
import { claimResumedSession, resumedCodexSession } from "../src/mcp/codex-wake.js";

const threadId = "11111111-2222-7333-8444-555555555555";
const env = (thread?: string, cwd?: string) => ({ AGENT_BRIDGE_CODEX_THREAD: thread, AGENT_BRIDGE_CODEX_CWD: cwd });

it("uses the thread and folder a launcher passes in", () => {
  expect(resumedCodexSession(env(threadId, tmpdir()))).toEqual({ threadId, cwd: tmpdir() });
});

it("ignores missing, malformed or nonexistent values", () => {
  expect(resumedCodexSession({})).toBeNull();
  expect(resumedCodexSession(env(threadId))).toBeNull();
  expect(resumedCodexSession(env(undefined, tmpdir()))).toBeNull();
  expect(resumedCodexSession(env("--remote", tmpdir()))).toBeNull();
  expect(resumedCodexSession(env(threadId, "relative/dir"))).toBeNull();
  expect(resumedCodexSession(env(threadId, `${tmpdir()}/does-not-exist-abg`))).toBeNull();
});

it("lets only the first server of one Codex process join as the resumed session", () => {
  const home = mkdtempSync(join(tmpdir(), "bridge-resumed-"));
  try {
    expect(claimResumedSession(home, threadId, 100)).toBe(true);
    expect(claimResumedSession(home, threadId, 100)).toBe(false);
    expect(claimResumedSession(home, threadId, 200)).toBe(true);
  } finally { rmSync(home, { recursive: true, force: true }); }
});
