import { createRequire as __abCreateRequire } from 'node:module'; const require = __abCreateRequire(import.meta.url);
import {
  repairPermissions
} from "./chunk-4LTOJXL4.mjs";
import "./chunk-A5ITZ7TV.mjs";
import "./chunk-6KTEQAZ2.mjs";
import "./chunk-H2NBQJDA.mjs";
import "./chunk-TDIS73WK.mjs";
import "./chunk-ORHVXX2T.mjs";
import "./chunk-DNAUDSOJ.mjs";
import "./chunk-BPOBH7A2.mjs";
import "./chunk-Y3R7DNYE.mjs";
import "./chunk-KEE3XHEU.mjs";
import "./chunk-YW3ZEE55.mjs";
import "./chunk-SM4ELKAA.mjs";
import "./chunk-7BVAJXUR.mjs";
import "./chunk-ASTYETXU.mjs";
import "./chunk-O44WWWUM.mjs";
import "./chunk-PNI6LGYA.mjs";
import "./chunk-UEE6Z4PJ.mjs";
import "./chunk-HYOPFLLN.mjs";
import "./chunk-IYJ5P7ML.mjs";
import "./chunk-7M73KKCP.mjs";
import "./chunk-7NCHHXYD.mjs";
import "./chunk-QQXZWZSC.mjs";
import "./chunk-NE7ZXSQ2.mjs";
import "./chunk-AAH2UEC3.mjs";
import "./chunk-6RNADTH4.mjs";

// src/cli/permission-repair.ts
async function runPermissionRepair(args, home, log, out) {
  const paths = args.filter((arg) => !arg.startsWith("-"));
  if (paths.length !== 1 || args.some((arg) => arg.startsWith("-") && !["--yes", "--dry-run"].includes(arg))) throw new Error("Usage: agent-bridge repair-permissions <folder> [--yes | --dry-run]");
  const result = await repairPermissions({ path: paths[0], home, log, apply: args.includes("--yes") && !args.includes("--dry-run") });
  out(`Permission-only scope: ${result.plan.root}; ${result.plan.paths.length} entries; ${result.plan.skipped.length} links skipped. Nothing is deleted.`);
  if (!result.result) {
    out("Dry run. Use --yes to restore inheritance, owner and full control for the current user.");
    return 0;
  }
  out(`Original ACL backup: ${result.backup}`);
  for (const entry of result.result.entries) if (!entry.ok) out(`Kept unchanged: ${entry.path}: ${entry.error}`);
  const failed = result.result.entries.filter((entry) => !entry.ok).length;
  out(`Repaired ${result.result.entries.length - failed}; failed ${failed}. No elevation was requested.`);
  return failed ? 1 : 0;
}
export {
  runPermissionRepair
};
