import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { PairPresence, pairTarget, partnerName } from "../src/mcp/pair.js";

beforeEach(() => { vi.useFakeTimers(); });
afterEach(() => { vi.useRealTimers(); });

it("pairs claude-X with codex-X only", () => {
  expect(partnerName("claude", "claude-project-8e6d")).toBe("codex-project-8e6d");
  expect(partnerName("codex", "codex-project-8e6d")).toBe("claude-project-8e6d");
  expect(partnerName("claude", "reviewer")).toBeNull();
  expect(partnerName("claude", "claude-")).toBeNull();
  expect(partnerName("opencode", "opencode-x")).toBeNull();
});

it("resolves the kind to the other half and refuses every other session", () => {
  const send = (to: string) => pairTarget("claude", "claude-a", "claude-a", to);
  expect(send("codex")).toBe("codex-a");
  expect(send("codex-a")).toBe("codex-a");
  for (const to of ["codex-b", "claude", "claude-b", "*", "project:x", "host/codex-a"]) expect(() => send(to)).toThrow(/only talks to its own other half/);
  expect(() => pairTarget("claude", "reviewer", null, "codex")).toThrow(/only talks/);
});

it("tells a second session with the same name that it is not paired", () => {
  expect(() => pairTarget("codex", "codex-a-2", "codex-a", "claude")).toThrow(/already uses the name codex-a/);
});

const setup = () => {
  const seen: string[] = [];
  return { seen, p: new PairPresence(() => "codex-a", (online) => seen.push(online ? "on" : "off"), 5_000) };
};

it("reports real changes once and ignores other sessions", () => {
  const { seen, p } = setup();
  p.joined("codex-b"); p.left("codex-a"); p.sync([]);
  vi.advanceTimersByTime(10_000);
  expect(seen).toEqual([]);
  p.sync(["codex-a"]); p.joined("codex-a");
  p.left("codex-a"); p.left("codex-a");
  vi.advanceTimersByTime(4_999);
  expect(seen).toEqual(["on"]);
  vi.advanceTimersByTime(1);
  expect(seen).toEqual(["on", "off"]);
  p.joined("codex-a");
  expect(seen).toEqual(["on", "off", "on"]);
});

it("stays silent about a short reconnect", () => {
  const { seen, p } = setup();
  p.joined("codex-a"); p.left("codex-a");
  vi.advanceTimersByTime(3_000);
  p.joined("codex-a");
  vi.advanceTimersByTime(10_000);
  expect(seen).toEqual(["on"]);
});
