import { test } from "vitest";
import assert from "node:assert/strict";
import { readFileSync, readdirSync, statSync, existsSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

// Keep in step with scripts/split-font.py.
const CSS = ["src/styles.css"];
const TEXT_DIRS = ["src", "public"];
const TEXT_FILES = ["index.html", "scripts/create-page.mjs", "scripts/startup-presentation.mjs", "scripts/generate-not-found.mjs", "scripts/generate-home-seo.mjs", "scripts/generate-game-seo-pages.mjs"];

const root = fileURLToPath(new URL("..", import.meta.url));
const block = (path) => readFileSync(join(root, path), "utf8").match(/\/\*\s*font:start\s*\*\/.*?\/\*\s*font:end\s*\*\//s)?.[0].replace(/\s+/g, "");
const parse = (range) =>
  range.split(",").map((part) => {
    const [from, to = from] = part.trim().slice(2).split("-");
    return [parseInt(from, 16), parseInt(to, 16)];
  });

test("every stylesheet declares the same split font", () => {
  const first = block(CSS[0]);
  assert.ok(first?.includes("-Core.woff2"));
  for (const path of CSS.slice(1)) assert.equal(block(path), first, path);
});

test("this site's own text never needs the rare-character font file", () => {
  const [, rest] = [...block(CSS[0]).matchAll(/unicode-range:([^}]*)/g)].map((m) => parse(m[1]));
  const files = TEXT_FILES.map((p) => join(root, p)).filter(existsSync);
  const visit = (dir) => {
    for (const name of readdirSync(dir)) {
      const path = join(dir, name);
      if (statSync(path).isDirectory()) visit(path);
      else if (/\.(js|jsx|mjs|ts|tsx|json|html|css|md)$/.test(name)) files.push(path);
    }
  };
  for (const dir of TEXT_DIRS) if (existsSync(join(root, dir))) visit(join(root, dir));
  const missing = new Set();
  for (const file of files)
    for (const char of readFileSync(file, "utf8")) {
      const code = char.codePointAt(0);
      if (rest.some(([from, to]) => code >= from && code <= to)) missing.add(char);
    }
  assert.deepEqual([...missing], [], "run python3 scripts/split-font.py to move these into the core font file");
});
