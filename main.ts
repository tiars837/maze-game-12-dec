// Emberwick hand-in: copy game/ and screenshots/ to the output directory and
// write dossier.json with the kit's buildDossier, byte for byte as the gate
// rebuilds it. The output directory itself is never removed — the grader
// mounts it — only its contents are cleared.
import { cpSync, existsSync, mkdirSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { buildDossier } from "./vendor/makefun-game.ts";

const repoRoot = dirname(fileURLToPath(import.meta.url));
const outDir = process.env.MAKEFUN_OUTPUT_DIR || "/output";

mkdirSync(outDir, { recursive: true });
for (const entry of readdirSync(outDir)) {
  rmSync(join(outDir, entry), { recursive: true, force: true });
}

for (const part of ["game", "screenshots"]) {
  const from = join(repoRoot, part);
  if (!existsSync(from)) throw new Error("missing " + part + "/ beside main.ts");
  cpSync(from, join(outDir, part), { recursive: true });
}

const dossier = buildDossier(outDir, {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
});
writeFileSync(join(outDir, "dossier.json"), dossier);
console.log("Emberwick handed in: game/, screenshots/ and dossier.json written to " + outDir);
