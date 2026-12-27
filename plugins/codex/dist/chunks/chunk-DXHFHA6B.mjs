import { createRequire as __abCreateRequire } from 'node:module'; const require = __abCreateRequire(import.meta.url);
import {
  NATIVE_LIFECYCLE_ROUTE_LIMIT,
  nativeRouteDigest
} from "./chunk-QETSCJMA.mjs";
import {
  DEFAULT_SIBLING_MAX_HOPS,
  MAX_JOB_SEND_TARGETS,
  isJobSendTarget
} from "./chunk-ORHVXX2T.mjs";
import {
  BridgeError
} from "./chunk-IYJ5P7ML.mjs";

// src/core/native-children.ts
import { randomUUID } from "node:crypto";
var NATIVE_AGENT_ID = /^[A-Za-z0-9][A-Za-z0-9_-]{0,127}$/;
function isNativeChildAddress(address) {
  return typeof address === "string" && address.includes("/sub:");
}
var NativeChildren = class {
  constructor(store) {
    this.store = store;
  }
  store;
  children = /* @__PURE__ */ new Map();
  endedParents = /* @__PURE__ */ new Set();
  recovery = null;
  recoverySettled = false;
  lifecycleFrozen = false;
  lifecycleGeneration = 0;
  nativeWriteUnknown = false;
  pendingNative = /* @__PURE__ */ new Set();
  ownerInstance = randomUUID();
  parentKey(peer) {
    return JSON.stringify([peer.id, peer.sessionId, peer.name]);
  }
  recover() {
    return this.recovery ??= this.recoverOrphans().then(() => {
      this.recoverySettled = true;
    });
  }
  admitNative() {
    if (this.lifecycleFrozen) throw new BridgeError("bad_request", "Native subagent admission is draining; retry later.");
  }
  trackNative(operation) {
    this.lifecycleGeneration++;
    let resolve, reject;
    const pending = new Promise((yes, no) => {
      resolve = yes;
      reject = no;
    });
    this.pendingNative.add(pending);
    try {
      operation().then(resolve, reject);
    } catch (error) {
      reject(error);
    }
    void pending.finally(() => {
      this.pendingNative.delete(pending);
      this.lifecycleGeneration++;
    }).catch(() => {
    });
    return pending;
  }
  async writeNative(operation) {
    try {
      await this.store.retryWrite(operation);
    } catch (error) {
      this.nativeWriteUnknown = true;
      throw error;
    }
  }
  /** Only the native subguard. The coordinator must separately drain all dispatch/mail producers. */
  freezeLifecycleAdmission() {
    this.lifecycleFrozen = true;
  }
  resumeLifecycleAdmission() {
    this.lifecycleFrozen = false;
  }
  async settleLifecycleWrites(deadline) {
    if (!this.lifecycleFrozen || !Number.isFinite(deadline)) return this.observeNativeLifecycle(deadline, "native_state_unknown");
    if (performance.now() >= deadline) return this.observeNativeLifecycle(deadline, "native_state_unknown");
    if (this.pendingNative.size) {
      let timer;
      try {
        await Promise.race([Promise.allSettled([...this.pendingNative]), new Promise((resolve) => {
          timer = setTimeout(resolve, Math.max(0, deadline - performance.now()));
        })]);
      } finally {
        if (timer) clearTimeout(timer);
      }
    }
    return this.observeNativeLifecycle(deadline, performance.now() >= deadline ? "native_state_unknown" : void 0);
  }
  lifecycleOwnerManifest() {
    return {
      pendingWrites: this.pendingNative.size,
      pendingReaders: this.store.nativeLifecyclePendingReaders(),
      frozen: this.lifecycleFrozen,
      generation: this.lifecycleGeneration,
      unknown: this.nativeWriteUnknown || !this.recoverySettled
    };
  }
  async observeNativeLifecycle(deadline, forced) {
    const observation = {
      generation: this.lifecycleGeneration,
      memoryActive: [...this.children.values()].filter((child) => child.active).length,
      durableActive: -1,
      pending: this.pendingNative.size,
      blocker: forced ?? null
    };
    if (forced || !this.lifecycleFrozen || !this.recoverySettled || this.nativeWriteUnknown) {
      observation.blocker = forced ?? "native_state_unknown";
      return observation;
    }
    if (observation.pending) {
      observation.blocker = "native_writes_pending";
      return observation;
    }
    try {
      const memory = [...this.children.values()].filter((child) => child.active);
      if (memory.length > NATIVE_LIFECYCLE_ROUTE_LIMIT) throw new Error("native_state_unknown");
      const durable = await this.store.committedNativeChildRoutes(this.ownerInstance, observation.generation, deadline);
      observation.durableActive = durable.active;
      if (!this.lifecycleFrozen || observation.generation !== this.lifecycleGeneration || this.pendingNative.size || this.nativeWriteUnknown || performance.now() >= deadline || memory.length !== durable.active || nativeRouteDigest(memory) !== durable.digest) observation.blocker = "native_state_unknown";
      else if (durable.active) observation.blocker = "native_routes_active";
    } catch {
      observation.blocker = "native_state_unknown";
    }
    return observation;
  }
  async zeroLifecycleWitnessCurrent(observation, deadline) {
    if (observation.blocker || observation.generation !== this.lifecycleGeneration || !this.lifecycleFrozen) return false;
    const current = await this.observeNativeLifecycle(deadline);
    return !current.blocker && current.generation === observation.generation && current.memoryActive === 0 && current.durableActive === 0 && current.pending === 0;
  }
  async recoverOrphans() {
    for (const route of this.store.nativeChildRoutes()) await this.store.retryWrite(() => this.store.returnNativeChild(route.address, route.parent));
  }
  parent(peer) {
    if (peer.agent !== "claude" || peer.jobAgent || peer.subagent || !peer.sessionId) throw new BridgeError("unauthorized", "Native child addresses require a registered Claude parent session.");
    return peer.sessionId;
  }
  own(peer, agentId) {
    const session = this.parent(peer);
    if (this.endedParents.has(this.parentKey(peer))) throw new BridgeError("unauthorized", "Native child parent session has ended.");
    if (!NATIVE_AGENT_ID.test(agentId)) throw new BridgeError("bad_request", "Invalid native agent_id.");
    const child = this.children.get(`${peer.name}/sub:${agentId}`);
    if (!child?.active || child.owner !== peer.id || child.session !== session) throw new BridgeError("unauthorized", "No live native child belongs to this parent session.");
    return child;
  }
  list(peer) {
    return [...this.children.values()].filter((c) => c.active && c.owner === peer.id && c.session === peer.sessionId).map((c) => this.public(c));
  }
  public(child) {
    const { address, agentId, parent, sendTo, maxHops } = child;
    return { address, agentId, parent, sendTo: [...sendTo], maxHops };
  }
  target(address) {
    const child = this.children.get(address);
    if (!child?.active) throw new BridgeError("unauthorized", "Native child address is unavailable or unauthorized.");
    return child;
  }
  async start(peer, agentId, maxHops = DEFAULT_SIBLING_MAX_HOPS) {
    this.admitNative();
    return this.trackNative(() => this.startAccepted(peer, agentId, maxHops));
  }
  async startAccepted(peer, agentId, maxHops) {
    await this.recover();
    const session = this.parent(peer);
    if (this.endedParents.has(this.parentKey(peer))) throw new BridgeError("unauthorized", "Native child parent session has ended.");
    if (!NATIVE_AGENT_ID.test(agentId) || !Number.isInteger(maxHops) || maxHops < 0 || maxHops > DEFAULT_SIBLING_MAX_HOPS) throw new BridgeError("bad_request", "Invalid native child id or hop limit.");
    const address = `${peer.name}/sub:${agentId}`, previous = this.children.get(address);
    if (previous?.owner === peer.id && previous.session === session) return this.public(this.own(peer, agentId));
    if (previous?.active) throw new BridgeError("unauthorized", "Native child address belongs to another parent session.");
    const child = { address, agentId, parent: peer.name, owner: peer.id, session, active: true, sendTo: [], maxHops };
    await this.writeNative(() => this.store.retainNativeChild(address, peer.name));
    this.children.set(address, child);
    return this.public(child);
  }
  grant(peer, agentId, names) {
    this.admitNative();
    const child = this.own(peer, agentId);
    if (!Array.isArray(names) || names.length > MAX_JOB_SEND_TARGETS || !names.every(isJobSendTarget)) throw new BridgeError("bad_request", "send_to must contain exact local session or job names.");
    child.sendTo = [...new Set(names)];
    this.lifecycleGeneration++;
    return this.public(child);
  }
  async end(peer, agentId) {
    this.admitNative();
    return this.trackNative(() => this.endAccepted(peer, agentId));
  }
  async endAccepted(peer, agentId) {
    const child = this.own(peer, agentId);
    child.active = false;
    await this.writeNative(() => this.store.returnNativeChild(child.address, child.parent));
  }
  async endParent(peer, implicitDisconnect = false) {
    if (!implicitDisconnect) this.admitNative();
    return this.trackNative(() => this.endParentAccepted(peer));
  }
  async endParentAccepted(peer) {
    this.endedParents.add(this.parentKey(peer));
    const children = [...this.children.values()].filter((c) => c.owner === peer.id && c.active);
    children.forEach((c) => {
      c.active = false;
    });
    for (const child of children) await this.writeNative(() => this.store.returnNativeChild(child.address, child.parent));
  }
};

export {
  NATIVE_AGENT_ID,
  isNativeChildAddress,
  NativeChildren
};
