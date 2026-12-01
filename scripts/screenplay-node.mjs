/**
 * 대본 모드 for build scripts.
 *
 * The compiler lives in src/screenplay.ts so the app and the build read a screenplay the same
 * way. Build scripts are plain Node, so the TypeScript source is stripped once with the bundler
 * that is already installed and imported from a cache file.
 */
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { load as parseYaml } from 'js-yaml';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
let compilerPromise;

function loadCompiler() {
  compilerPromise ??= (async () => {
    const sourcePath = path.join(root, 'src/screenplay.ts');
    const { transformWithEsbuild } = await import('vite');
    const { code } = await transformWithEsbuild(readFileSync(sourcePath, 'utf8'), sourcePath, { loader: 'ts', format: 'esm', target: 'node22', sourcemap: false });
    // Written beside this file so the compiled module resolves js-yaml like any other script.
    const cacheDir = path.join(root, 'scripts/.cache');
    mkdirSync(cacheDir, { recursive: true });
    const cachePath = path.join(cacheDir, 'screenplay.mjs');
    writeFileSync(cachePath, code);
    return import(`${pathToFileURL(cachePath).href}?t=${Date.now()}`);
  })();
  return compilerPromise;
}

function listFiles(directory, prefix = '') {
  const files = [];
  for (const entry of readdirSync(directory, { withFileTypes: true })) {
    if (entry.name.startsWith('.')) continue;
    const relative = prefix ? `${prefix}/${entry.name}` : entry.name;
    if (entry.isDirectory()) files.push(...listFiles(path.join(directory, entry.name), relative));
    else files.push(relative);
  }
  return files;
}

/** The screenplay file in a game folder, when the folder has no config.yaml of its own. */
export async function findScreenplayFile(gameDir) {
  if (existsSync(path.join(gameDir, 'config.yaml'))) return undefined;
  const { SCREENPLAY_FILE_NAMES } = await loadCompiler();
  return SCREENPLAY_FILE_NAMES.find((name) => existsSync(path.join(gameDir, name)));
}

/**
 * Compile a screenplay folder the way the app will, and hand back the parsed documents.
 * Returns undefined for a folder that is not a screenplay game.
 */
export async function compileScreenplayFolder(gameDir) {
  const file = await findScreenplayFile(gameDir);
  if (!file) return undefined;
  const { compileScreenplay } = await loadCompiler();
  const compiled = compileScreenplay(readFileSync(path.join(gameDir, file), 'utf8'), { assets: listFiles(gameDir) });
  const parsed = Object.fromEntries(Object.entries(compiled.documents).map(([name, text]) => [name, parseYaml(text)]));
  return {
    file,
    warnings: compiled.warnings,
    config: parsed['config.yaml'],
    launcher: compiled.launcher,
    chapterCount: Object.keys(parsed).filter((name) => /^\d+\.yaml$/.test(name)).length,
  };
}
