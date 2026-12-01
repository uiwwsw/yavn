import { mkdtemp, mkdir, rm, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { collectOfflinePacks } from './pwa.mjs';
import { compileScreenplayFolder, findScreenplayFile } from './screenplay-node.mjs';

// A folder with only story.txt is a game to the build as well: the library card and the offline
// pack come from compiling it with the same compiler the app uses.
const temporary = [];
afterEach(async () => { await Promise.all(temporary.splice(0).map((dir) => rm(dir, { recursive: true, force: true }))); });

async function gameFolder(files) {
  const publicDir = await mkdtemp(path.join(os.tmpdir(), 'yavn-screenplay-'));
  temporary.push(publicDir);
  const gameDir = path.join(publicDir, 'game-list', 'script-game');
  for (const [name, text] of Object.entries(files)) {
    await mkdir(path.dirname(path.join(gameDir, name)), { recursive: true });
    await writeFile(path.join(gameDir, name), text);
  }
  return { publicDir, gameDir };
}

const STORY = '제목: 밤 기차\n작가: 누군가\n소개: 한 줄 소개.\n태그: 추리, 완결\n결말 내림: 내렸다.\n# 1장\n민지: 안녕.\n# 2장\n민지: 또 보네.\n끝: 내림\n';

describe('screenplay folders at build time', () => {
  it('reads the library card from the screenplay header', async () => {
    const { gameDir } = await gameFolder({ 'story.txt': STORY, 'assets/bg/title.svg': '<svg xmlns="http://www.w3.org/2000/svg"/>' });
    const compiled = await compileScreenplayFolder(gameDir);
    expect(compiled.warnings).toEqual([]);
    expect(compiled.config).toMatchObject({ title: '밤 기차', author: { name: '누군가' }, chapters: 2 });
    expect(Object.keys(compiled.config.endings)).toEqual(['내림']);
    expect(compiled.launcher).toEqual({ summary: '한 줄 소개.', thumbnail: 'assets/bg/title.svg', tags: ['추리', '완결'], languages: ['ko'] });
    expect(compiled.chapterCount).toBe(2);
  });

  it('leaves a YAML package alone', async () => {
    const { gameDir } = await gameFolder({ 'story.txt': STORY, 'config.yaml': 'title: 직접 쓴 게임\n' });
    expect(await findScreenplayFile(gameDir)).toBeUndefined();
    expect(await compileScreenplayFolder(gameDir)).toBeUndefined();
  });

  it('saves a screenplay game for offline play', async () => {
    const { publicDir } = await gameFolder({ 'story.txt': STORY });
    const packs = collectOfflinePacks(publicDir);
    expect(packs.map((pack) => pack.id)).toEqual(['script-game']);
    expect(packs[0].files.map((file) => file.path)).toEqual(['story.txt']);
  });
});
