// Tumbleworks: the hand-in program (Node 22, standard library only).
// It copies the game and its screenshots into the output directory and
// writes dossier.json there with make.fun's own buildDossier, so the judge
// reads exactly what the library writes from these files.
//
// Run it locally as:  mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
// The grader runs it with /output as the output directory.

import { closeSync, cpSync, existsSync, lstatSync, mkdirSync, openSync, readSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const repoRoot = fileURLToPath(new URL('.', import.meta.url));
const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The scorer's caps for this bounty: 4 screenshots at most 256 KiB each,
// game/ at most 993 files and 48 MiB, paths at most 1000 bytes, and the
// dossier's source text at most 160 KiB.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

mkdirSync(outDir, { recursive: true });
cpSync(join(repoRoot, 'game'), join(outDir, 'game'), { recursive: true });
mkdirSync(join(outDir, 'screenshots'), { recursive: true });
if (existsSync(join(repoRoot, 'screenshots'))) {
  cpSync(join(repoRoot, 'screenshots'), join(outDir, 'screenshots'), { recursive: true });
}

try {
  writeFileSync(join(outDir, 'dossier.json'), buildDossier(outDir, caps));
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  console.error(`main.ts: no dossier.json written: ${err.message}`);
  for (const line of listProblems(outDir)) console.error(`  ${line}`);
  process.exitCode = 1;
}

// Every problem buildDossier could be refusing on, in plain words, so a
// local run says what to fix instead of stopping at the first one.
function listProblems(dir: string): string[] {
  const problems: string[] = [];
  const gameDir = join(dir, 'game');
  const shotDir = join(dir, 'screenshots');
  const isDir = (p: string): boolean => {
    try { return lstatSync(p).isDirectory(); } catch { return false; }
  };
  if (!isDir(gameDir)) {
    problems.push('dossier: game/ is missing or not a directory');
  } else {
    const index = join(gameDir, 'index.html');
    if (!existsSync(index)) problems.push('dossier: game/index.html is missing');
    else if (lstatSync(index).size > 1024 * 1024) problems.push('dossier: game/index.html is over 1 MiB');
    let entries = 0;
    let bytes = 0;
    const walk = (d: string): void => {
      for (const e of readdirSync(d, { withFileTypes: true })) {
        entries += 1;
        const p = join(d, e.name);
        if (e.isDirectory()) walk(p);
        else if (e.isFile()) bytes += lstatSync(p).size;
      }
    };
    walk(gameDir);
    if (entries > 993) problems.push(`dossier cap: game/ has ${entries} files and directories (max 993)`);
    if (bytes > 48 * 1024 * 1024) problems.push(`dossier cap: game/ comes to ${bytes} bytes (max 48 MiB)`);
  }
  if (!isDir(shotDir)) {
    problems.push('dossier: screenshots/ is missing or not a directory');
  } else {
    const shots = readdirSync(shotDir, { withFileTypes: true })
      .filter((e) => e.isFile() && !e.name.startsWith('.'))
      .map((e) => e.name)
      .sort();
    if (shots.length === 0) problems.push('dossier: screenshots/ holds no image');
    if (shots.length > 4) problems.push(`dossier cap: screenshots/ has ${shots.length} files (max 4)`);
    const pngMagic = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
    for (const name of shots) {
      const path = join(shotDir, name);
      if (!/^[A-Za-z0-9_][A-Za-z0-9._-]{0,127}$/.test(name)) {
        problems.push(`dossier: screenshots/${name}: bad name (letters, digits and . _ -, 1 to 128 characters)`);
      }
      if (lstatSync(path).size > 262144) problems.push(`dossier cap: screenshots/${name} is over 256 KiB`);
      const head = Buffer.alloc(8);
      const fd = openSync(path, 'r');
      try { readSync(fd, head, 0, 8, 0); } finally { closeSync(fd); }
      if (!head.equals(pngMagic) && !(head[0] === 0xff && head[1] === 0xd8 && head[2] === 0xff)) {
        problems.push(`dossier: screenshots/${name} is neither a PNG nor a JPEG`);
      }
    }
  }
  return problems;
}
