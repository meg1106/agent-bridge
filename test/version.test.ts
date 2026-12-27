import { expect, it } from "vitest";
import { UI_PAGE } from "../src/cli/ui-page.js";
import { isNewerRelease } from "../src/core/constants.js";
import { compareReleases, isRelease } from "../src/core/version.js";

const ascending = ["0.33.1", "0.33.2-fork.1", "0.33.2-fork.2", "0.33.2-fork.10", "0.33.2", "0.34.0"];

it("orders fork builds between the release they build on and the next one, everywhere", () => {
  const source = /const cmpVersion = .*/.exec(UI_PAGE)![0];
  const dashboard = new Function(`${source} return cmpVersion;`)() as (a: string, b: string) => number;
  for (const [i, a] of ascending.entries()) for (const [j, b] of ascending.entries()) {
    expect(compareReleases(a, b), `${a} ${b}`).toBe(Math.sign(i - j));
    expect(Math.sign(dashboard(a, b)), `dashboard ${a} ${b}`).toBe(Math.sign(i - j));
    expect(isNewerRelease(a, b), `handover ${a} ${b}`).toBe(i > j);
  }
});

it("accepts only versions that are safe as a folder name", () => {
  for (const version of ascending) expect(isRelease(version)).toBe(true);
  for (const version of ["0.33", "v0.33.1", "0.33.2-", "0.33.2-fork..1", "0.33.2-../x", "0.33.2+fork.1", "local", undefined]) expect(isRelease(version)).toBe(false);
});
