const RELEASE = /^\d+\.\d+\.\d+(?:-[0-9A-Za-z-]+(?:\.[0-9A-Za-z-]+)*)?$/;

/** A publishable version: x.y.z, or x.y.z-fork.n for this fork's builds on the way to x.y.z. Safe as a folder name. */
export function isRelease(version: unknown): version is string {
  return typeof version === "string" && RELEASE.test(version);
}

/** Semver 2.0 pre-release precedence: numeric identifiers compare numerically and sort before alphanumeric ones. */
function comparePrerelease(a: string, b: string): number {
  const x = a.split("."), y = b.split(".");
  for (let i = 0; i < Math.min(x.length, y.length); i++) {
    const p = x[i]!, q = y[i]!;
    const pn = /^\d+$/.test(p), qn = /^\d+$/.test(q);
    if (pn && qn) { const d = Number(p) - Number(q); if (d) return Math.sign(d); continue; }
    if (pn !== qn) return pn ? -1 : 1;
    if (p !== q) return p < q ? -1 : 1;
  }
  return Math.sign(x.length - y.length);
}

/** Numeric dotted versions ("0.30.21"); a pre-release sorts before its release (semver order). Unparseable: null. */
export function compareVersions(a: string, b: string): number | null {
  const parse = (v: string) => {
    const m = /^v?(\d+(?:\.\d+)*)(?:-([0-9A-Za-z.-]+))?(?:\+.*)?$/.exec(v.trim());
    return m ? { nums: m[1]!.split(".").map(Number), pre: m[2] ?? null } : null;
  };
  const x = parse(a), y = parse(b);
  if (!x || !y) return null;
  for (let i = 0; i < Math.max(x.nums.length, y.nums.length); i++) {
    const d = (x.nums[i] ?? 0) - (y.nums[i] ?? 0);
    if (d) return Math.sign(d);
  }
  if (x.pre === y.pre) return 0;
  if (x.pre === null) return 1;
  if (y.pre === null) return -1;
  return comparePrerelease(x.pre, y.pre);
}

/** Order of two published releases. */
export function compareReleases(a: string, b: string): number {
  const order = isRelease(a) && isRelease(b) ? compareVersions(a, b) : null;
  if (order === null) throw new Error(`Cannot compare releases ${a} and ${b}`);
  return order;
}
