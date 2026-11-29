#!/usr/bin/env node
// Runs a pnpm command in every sub-repo, in dependency order (core first).
import { spawnSync } from "node:child_process";
import { existsSync } from "node:fs";

const dirs = [
  "packages/core",
  "packages/react",
  "packages/node",
  "packages/cli",
  "packages/vue",
  "packages/react-native",
  "packages/tanstack-start",
  "services/api",
  "apps/dashboard",
  "apps/web",
];
const cmd = process.argv[2];
if (!cmd) {
  console.error("usage: node scripts/each.mjs <install|build|test>");
  process.exit(1);
}
for (const dir of dirs) {
  if (!existsSync(`${dir}/package.json`)) {
    console.error(`skip ${dir} (submodule not checked out — run: git submodule update --init)`);
    continue;
  }
  console.log(`\n=== ${dir}: pnpm ${cmd} ===`);
  const args = cmd === "install" ? ["install"] : ["run", cmd];
  const r = spawnSync("pnpm", args, { cwd: dir, stdio: "inherit" });
  if (r.status !== 0) process.exit(r.status ?? 1);
}
