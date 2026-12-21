// Builds the student UI that the Electron app bundles, into .next-desktop.
// The normal web build (.next) is not touched.
import { spawnSync } from "node:child_process";
import { cpSync, readdirSync, rmSync } from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import { buildSync } from "esbuild";

const root = path.join(import.meta.dirname, "..");
const output = path.join(root, ".next-desktop");
const standalone = path.join(output, "standalone");

// Files in public/ that no student page shows. Left out to keep the installer
// small; the website still has them.
const NOT_IN_STUDENT_APP = new Set([
  // not used by any page
  "ai_coach.png",
  "ai_female_coach.png",
  "ai_male_coach.png",
  // home page and institute landing page only
  "image.jpg",
  "image1.jpg",
  "image2.png",
  "mit",
]);

rmSync(output, { recursive: true, force: true });

const nextCli = createRequire(import.meta.url).resolve("next/dist/bin/next");
const build = spawnSync(process.execPath, [nextCli, "build"], {
  cwd: root,
  stdio: "inherit",
  env: {
    ...process.env,
    NODE_ENV: "production",
    DESKTOP_BUILD: "true",
    NEXT_PUBLIC_DESKTOP_APP: "true",
    // electron/gateway.cjs forwards /api to the college server chosen on each PC.
    NEXT_PUBLIC_API_URL: "/api",
    // Master is only used by institute setup, which the student app doesn't have.
    NEXT_PUBLIC_MASTER_API_URL: "/master-api-not-available",
  },
});
if (build.status !== 0) process.exit(build.status ?? 1);

// One file, so the installer doesn't need a node_modules folder for the updater.
buildSync({
  entryPoints: [createRequire(import.meta.url).resolve("electron-updater")],
  outfile: path.join(root, "electron", "vendor", "electron-updater.cjs"),
  bundle: true,
  platform: "node",
  external: ["electron"],
  logLevel: "error",
});

// Next leaves these two out of the standalone folder on purpose.
cpSync(path.join(root, "public"), path.join(standalone, "public"), {
  recursive: true,
  filter: (file) => !NOT_IN_STUDENT_APP.has(path.relative(path.join(root, "public"), file)),
});
cpSync(path.join(output, "static"), path.join(standalone, ".next-desktop", "static"), { recursive: true });

// Next copies .env files in; the installer must not carry this machine's.
for (const name of readdirSync(standalone)) {
  if (name.startsWith(".env")) rmSync(path.join(standalone, name));
}

// sharp's binaries are for the machine doing the build, not for Windows. The
// desktop build never optimizes images (see next.config.mjs), so drop it.
for (const name of ["sharp", "@img"]) {
  rmSync(path.join(standalone, "node_modules", name), { recursive: true, force: true });
}
