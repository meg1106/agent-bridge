import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";
import { randomUUID } from "node:crypto";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, expect, it } from "vitest";
import { z } from "zod";

let home: string;
let clients: Client[];
const threads = new Map<Client, string>();
const call = async (client: Client, name: string, args = {}): Promise<string> =>
  ((await client.callTool({ name, arguments: args, _meta: { threadId: threads.get(client) } })) as any).content.map((c: any) => c.text).join("\n");
async function until(fn: () => boolean | Promise<boolean>): Promise<void> {
  const deadline = Date.now() + 15_000;
  while (!await fn()) {
    if (Date.now() >= deadline) throw new Error("condition not met");
    await new Promise((resolve) => setTimeout(resolve, 50));
  }
}
async function connect(agent: "claude" | "codex", name: string, pushed: string[] = [], resumed = false): Promise<Client> {
  const thread = randomUUID();
  // Codex sessions are admitted only with a rollout that proves they are a main thread.
  const day = join(home, "codex", "sessions", "2026", "12", "27");
  mkdirSync(day, { recursive: true });
  writeFileSync(join(day, `rollout-2026-12-27T00-00-00-${thread}.jsonl`), JSON.stringify({ type: "session_meta", payload: { id: thread, source: "cli" } }) + "\n");
  const server = join(import.meta.dirname, "..", "plugins", agent, "dist", "worker.mjs");
  const client = new Client({ name: "pair-test", version: "1" });
  client.setNotificationHandler(z.object({ method: z.literal("notifications/claude/channel"), params: z.any() }), (n) => { pushed.push(n.params.content); });
  clients.push(client);
  if (agent === "codex") threads.set(client, thread);
  await client.connect(new StdioClientTransport({ command: process.execPath, args: [server, `--agent=${agent}`], stderr: "ignore",
    env: { ...process.env, AGENT_BRIDGE_HOME: home, CODEX_HOME: join(home, "codex"), ...(resumed ? { AGENT_BRIDGE_CODEX_THREAD: thread, AGENT_BRIDGE_CODEX_CWD: home } : {}), AGENT_BRIDGE_NAME: name, AGENT_BRIDGE_DELIVERY: agent === "claude" ? "channel" : "hooks", AGENT_BRIDGE_DASHBOARD: "off", AGENT_BRIDGE_DELEGATE_DEPTH: "0" } as Record<string, string> }));
  if (!resumed) await call(client, "peers");
  return client;
}
beforeEach(() => {
  home = mkdtempSync(join(tmpdir(), "bridge-pair-"));
  writeFileSync(join(home, "config.json"), JSON.stringify({ pairOnly: true }));
  clients = [];
});
afterEach(async () => {
  await Promise.all(clients.map((client) => client.close()));
  rmSync(home, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 });
});

it("keeps two pairs apart and reports the partner's connection", async () => {
  const toA: string[] = [], toB: string[] = [];
  const claudeA = await connect("claude", "claude-a", toA);
  const codexB = await connect("codex", "codex-b");
  // Only codex-b is online: "codex" must still mean codex-a, and wait for it.
  expect(await call(claudeA, "send", { to: "codex", message: "for A" })).toContain("codex-a");
  expect(await call(codexB, "inbox", { mark_read: false })).not.toContain("for A");
  expect(await call(claudeA, "send", { to: "codex-b", message: "leak" })).toContain("Not sent");
  expect(await call(claudeA, "send", { to: "codex-b", message: "leak", mode: "queue" })).toContain("Not sent");
  expect(await call(claudeA, "send", { to: "*", message: "leak" })).toContain("Not sent");
  expect(await call(claudeA, "peers")).not.toContain("codex-b");
  expect(toA).toEqual([]);

  // A resumed Codex joins before anyone calls one of its tools.
  const codexA = await connect("codex", "codex-a", [], true);
  await until(() => toA.length === 1);
  expect(toA[0]).toContain("Codex 已連上（codex-a）");
  await until(async () => (await call(codexA, "inbox", { mark_read: false })).includes("for A"));
  await call(codexA, "send", { to: "claude", message: "answer A" });
  await until(() => toA.includes("answer A"));

  // Claude started after its Codex learns about it too.
  await connect("claude", "claude-b", toB);
  await until(() => toB.length === 1);
  expect(toB[0]).toContain("Codex 已連上（codex-b）");

  await codexA.close();
  await until(() => toA.some((m) => m.includes("Codex 已斷線（codex-a）")));
  expect(toB).toHaveLength(1);
}, 50_000);
