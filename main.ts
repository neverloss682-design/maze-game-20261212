// Lantern Cartographer — entry packager for make.fun.
//
// The grader runs `node main.ts` with no arguments. This program copies the
// playable game (game/) and its screenshots (screenshots/) from this
// repository into the output directory, then writes dossier.json with the
// vendored kit library so the dossier matches the scorer byte for byte.
// The output directory is MAKEFUN_OUTPUT_DIR when set (local testing),
// otherwise the grader's absolute default, /output.

import { cpSync, mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

const repoDir = dirname(fileURLToPath(import.meta.url));
const outputDir = process.env.MAKEFUN_OUTPUT_DIR || '/output';

mkdirSync(outputDir, { recursive: true });
cpSync(join(repoDir, 'game'), join(outputDir, 'game'), { recursive: true });
cpSync(join(repoDir, 'screenshots'), join(outputDir, 'screenshots'), { recursive: true });

const dossier = buildDossier(outputDir, {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
});
writeFileSync(join(outputDir, 'dossier.json'), dossier);
console.log('Lantern Cartographer packaged to ' + outputDir + ' (dossier ' + dossier.length + ' bytes)');
