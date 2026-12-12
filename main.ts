// main.ts — hand-in program for Tideglass Labyrinth (make.fun maze bounty).
//
// Copies game/ and screenshots/ from this repository into the output
// directory (MAKEFUN_OUTPUT_DIR outside the grader, /output inside it) and
// writes dossier.json there with buildDossier from vendor/makefun-game.ts.
// Node 22 standard library only; nothing to install, no network.
//
// The output folder itself is never deleted or recreated — in the grader it
// is a mounted volume. Only stale entries inside it are cleared, then the
// fresh game, screenshots and dossier are written in their place.

import {
  cpSync,
  existsSync,
  mkdirSync,
  readdirSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { buildDossier } from "./vendor/makefun-game.ts";

const repoRoot = dirname(fileURLToPath(import.meta.url));
const outputDir = resolve(process.env.MAKEFUN_OUTPUT_DIR ?? "/output");

// Caps from the bounty rules: 160 KiB of dossier text, at most 4 screenshots
// of 256 KiB each, game/ at most 993 entries and 48 MiB, paths <= 1000 bytes.
const DOSSIER_CAPS = {
  text_max_bytes: 163_840,
  screenshots: { max: 4, max_bytes: 256 * 1024 },
  game_max_files: 993,
  game_max_bytes: 48 * 1024 * 1024,
  game_path_max_bytes: 1000,
};

function requireDirectory(path: string, label: string): void {
  if (!existsSync(path)) {
    throw new Error(`Tideglass Labyrinth hand-in: missing ${label} at ${path}`);
  }
}

function clearInside(dir: string): void {
  // Empty the folder without removing the folder itself.
  for (const entry of readdirSync(dir)) {
    rmSync(join(dir, entry), { recursive: true, force: true });
  }
}

function copyTree(from: string, to: string): void {
  cpSync(from, to, { recursive: true, dereference: false });
}

function main(): void {
  const gameDir = join(repoRoot, "game");
  const screenshotsDir = join(repoRoot, "screenshots");
  requireDirectory(gameDir, "game/");
  requireDirectory(screenshotsDir, "screenshots/");
  requireDirectory(join(gameDir, "src"), "game/src/");
  if (!existsSync(join(gameDir, "index.html"))) {
    throw new Error("Tideglass Labyrinth hand-in: game/index.html is missing");
  }
  const shotNames = readdirSync(screenshotsDir).filter(
    (name) => !name.startsWith(".")
  );
  if (shotNames.length < 3 || shotNames.length > 4) {
    throw new Error(
      `Tideglass Labyrinth hand-in: expected 3 or 4 screenshots, found ${shotNames.length}`
    );
  }

  mkdirSync(outputDir, { recursive: true });
  clearInside(outputDir);

  copyTree(gameDir, join(outputDir, "game"));
  copyTree(screenshotsDir, join(outputDir, "screenshots"));

  const dossier = buildDossier(outputDir, DOSSIER_CAPS);
  writeFileSync(join(outputDir, "dossier.json"), dossier);

  const shotCount = readdirSync(screenshotsDir).filter(
    (name) => !name.startsWith(".")
  ).length;
  console.log(
    `Tideglass Labyrinth: handed in game/ + ${shotCount} screenshots + ` +
      `dossier.json (${dossier.length} bytes) to ${outputDir}`
  );
}

main();
