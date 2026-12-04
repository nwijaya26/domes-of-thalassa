// DOMES OF THALASSA — entrypoint (Node 22, standard library only).
// Copies the playable game and its screenshots into the grader's output
// directory, then writes the dossier the judge reads, using the kit's
// buildDossier from vendor/makefun-game.ts.
//
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
//
// Outside the grader MAKEFUN_OUTPUT_DIR stands in for /output; with no
// variable set the output goes to /output, as the grader provides it.
import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  DossierError,
  buildDossier,
  type DossierCaps,
} from './vendor/makefun-game.ts';

const repoRoot = fileURLToPath(new URL('.', import.meta.url));
const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The game first: every static file the browser loads lives under game/.
mkdirSync(outDir, { recursive: true });
cpSync(join(repoRoot, 'game'), join(outDir, 'game'), { recursive: true });

// Then the screenshots, real renders of the game's own code.
mkdirSync(join(outDir, 'screenshots'), { recursive: true });
if (existsSync(join(repoRoot, 'screenshots'))) {
  cpSync(join(repoRoot, 'screenshots'), join(outDir, 'screenshots'), { recursive: true });
}

// The caps the sealed scorer enforces on the handed-in output. They match
// the gate's rows: dossier text, screenshot count (4) and size, game file
// count and bytes, path length, and the dossier's own 1.5 MiB ceiling.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};
const DOSSIER_LIMIT_BYTES = 1572864;

try {
  const dossier = buildDossier(outDir, caps);
  if (Buffer.byteLength(dossier, 'utf8') > DOSSIER_LIMIT_BYTES) {
    throw new Error(`dossier over ${DOSSIER_LIMIT_BYTES} bytes`);
  }
  writeFileSync(join(outDir, 'dossier.json'), dossier);
} catch (err) {
  if (err instanceof DossierError) {
    console.error(`dossier refused: ${err.message}`);
    process.exit(1);
  }
  throw err;
}
