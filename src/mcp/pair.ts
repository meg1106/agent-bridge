import { BridgeError, type AgentKind } from "../core/protocol.js";

/** A disconnect shorter than this (reload, broker handover) is not reported. */
export const PAIR_LEFT_GRACE_MS = 5_000;

const OTHER_HALF: Partial<Record<AgentKind, AgentKind>> = { claude: "codex", codex: "claude" };

/** `claude-X` pairs with `codex-X` and the other way round; anything else has no other half. */
export function partnerName(agent: AgentKind, name: string): string | null {
  const other = OTHER_HALF[agent];
  const prefix = `${agent}-`;
  return other && name.startsWith(prefix) && name.length > prefix.length ? `${other}-${name.slice(prefix.length)}` : null;
}

/**
 * The only session a paired agent may address. The partner's name and its agent kind both mean the other half,
 * so "send it to codex" can never reach some other session that happens to be online.
 */
export function pairTarget(agent: AgentKind, name: string, requestedName: string | null, to: string): string {
  if (requestedName && name !== requestedName) {
    throw new BridgeError("unauthorized", `Not paired: another ${agent} session already uses the name ${requestedName}, so this one joined as ${name}. Tell your user; close the other session or start this one with a different --pair name.`);
  }
  const partner = partnerName(agent, name);
  if (partner && (to === partner || to === OTHER_HALF[agent])) return partner;
  throw new BridgeError("unauthorized", `Not sent: this session only talks to its own other half${partner ? ` (${partner})` : ""}, not to "${to}". To reach another Claude session, Claude can use its built-in SendMessage tool.`);
}

/** Turns the partner's join/leave events into at most one report per real change. */
export class PairPresence {
  private reported = false;
  private timer: NodeJS.Timeout | null = null;

  constructor(
    private readonly partner: () => string | null,
    private readonly report: (online: boolean, partner: string) => void,
    private readonly graceMs = PAIR_LEFT_GRACE_MS,
  ) {}

  joined(name: string): void {
    if (name !== this.partner()) return;
    this.stop();
    if (this.reported) return;
    this.reported = true;
    this.report(true, name);
  }

  left(name: string): void {
    if (name !== this.partner() || !this.reported || this.timer) return;
    this.timer = setTimeout(() => {
      this.timer = null;
      this.reported = false;
      this.report(false, name);
    }, this.graceMs);
    this.timer.unref();
  }

  /** After (re)connecting to the broker, events may have been missed: compare with who is online now. */
  sync(online: readonly string[]): void {
    const partner = this.partner();
    if (!partner) return;
    if (online.includes(partner)) this.joined(partner);
    else this.left(partner);
  }

  stop(): void {
    if (this.timer) clearTimeout(this.timer);
    this.timer = null;
  }
}

export function pairNotice(online: boolean, partner: string): string {
  return (online
    ? `✅ Codex 已連上（${partner}），可以開始傳訊息。`
    : `⚠️ Codex 已斷線（${partner}）。傳給它的訊息會排隊，等它回來再送達。`) + "（系統通知，不需要回覆或採取行動）";
}
