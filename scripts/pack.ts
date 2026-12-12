// Builds packages/info from a clean dist/ and packs it as a .tgz in the
// root dist/ folder. Consumers vendor that file, as with atproto-identity.
import { rmSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../", import.meta.url));

// Remove old output first, so files from another branch cannot end up in the archive.
rmSync(new URL("../packages/info/dist/", import.meta.url), {
  recursive: true,
  force: true,
});
execFileSync("tsc", ["-p", "packages/info"], { cwd: root, stdio: "inherit" });
execFileSync(
  "pnpm",
  ["--filter", "atproto-info", "pack", "--pack-destination", root + "dist"],
  { cwd: root, stdio: "inherit" },
);
