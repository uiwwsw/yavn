import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { load } from 'js-yaml';
import { describe, expect, it } from 'vitest';
import { parseBaseYaml, parseChapterYaml, parseConfigYaml, resolveChapterGame } from './parser';

type UnknownRecord = Record<string, unknown>;

const gameRoot = fileURLToPath(new URL('../public/game-list/makcha/', import.meta.url));
const chapterPaths = Array.from({ length: 5 }, (_, index) => `${index}.yaml`).filter((path) => existsSync(`${gameRoot}${path}`));

const asRecord = (value: unknown): UnknownRecord =>
  value !== null && typeof value === 'object' && !Array.isArray(value) ? (value as UnknownRecord) : {};
const readSource = (path: string): string => readFileSync(`${gameRoot}${path}`, 'utf8');
const readYaml = (path: string): UnknownRecord => load(readSource(path)) as UnknownRecord;

const collectKey = (value: unknown, key: string, result: unknown[] = []): unknown[] => {
  if (Array.isArray(value)) {
    value.forEach((entry) => collectKey(entry, key, result));
    return result;
  }
  const record = asRecord(value);
  if (Object.prototype.hasOwnProperty.call(record, key)) result.push(record[key]);
  Object.values(record).forEach((entry) => collectKey(entry, key, result));
  return result;
};

const config = parseConfigYaml(readSource('config.yaml'), 'makcha/config.yaml');
const base = parseBaseYaml(readSource('base.yaml'), 'makcha/base.yaml');

describe('막차', () => {
  it('gives the question about her mother to Jio', () => {
    const lines = collectKey(readYaml('2.yaml'), 'say').map(asRecord);
    expect(lines.filter(line => line.text === '우리 엄마는요?').map(line => line.speakerName))
      .toEqual(['승무원 한지오']);
  });

  it('resolves every chapter through the production schema', () => {
    expect(config.error).toBeUndefined();
    expect(base.error).toBeUndefined();
    expect(chapterPaths).toHaveLength(5);
    chapterPaths.forEach((path) => {
      const chapter = parseChapterYaml(readSource(path), `makcha/${path}`);
      expect(chapter.error, path).toBeUndefined();
      const resolved = resolveChapterGame({ config: config.data!, bases: [base.data!], chapter: chapter.data! });
      expect(resolved.error, path).toBeUndefined();
    });
  });

  it('keeps the opening and each speaker legible without a character sprite', () => {
    expect(config.data?.data).toMatchObject({ sceneLabels: 'intro', textUnit: 'word' });
    const names = new Set<string>();
    for (const chapter of chapterPaths) {
      for (const line of collectKey(readYaml(chapter), 'say')) {
        const say = asRecord(line);
        expect([...String(say.text)].length, String(say.text)).toBeLessThanOrEqual(46);
        if (!say.speakerName) continue;
        expect(say.channel).toBe('dialogue');
        names.add(String(say.speakerName));
      }
    }
    for (const speaker of ['승무원 한지오', '열네 살 지오 · 2009', '4호차 신고자', '엄마 윤경희 · 2009',
      '윤경희 · 사고 녹음', '전 기관사 백성호', '기관사 백성호 · 2009']) expect(names.has(speaker)).toBe(true);
  });

  it('ships every referenced asset as an original file in the game folder', () => {
    const baseYaml = readYaml('base.yaml');
    const declared = [
      ...Object.values(asRecord(asRecord(baseYaml.assets).backgrounds)),
      ...Object.values(asRecord(asRecord(baseYaml.assets).music)),
      ...Object.values(asRecord(asRecord(baseYaml.assets).sfx)),
      ...collectKey(baseYaml, 'base'),
      ...collectKey(asRecord(asRecord(baseYaml.assets).characters), 'emotions').flatMap((entry) => Object.values(asRecord(entry))),
      ...collectKey(baseYaml.inventory, 'image'),
    ].map(String);
    declared.forEach((path) => {
      expect(path.startsWith('assets/'), path).toBe(true);
      expect(existsSync(`${gameRoot}${path}`), path).toBe(true);
    });
  });

  it('gets only notebook entries that the base declares', () => {
    const inventory = Object.keys(asRecord(readYaml('base.yaml').inventory));
    const gets = chapterPaths.flatMap((path) => collectKey(readYaml(path), 'get')).map(String);
    gets.forEach((id) => expect(inventory, id).toContain(id));
    inventory.forEach((id) => expect(gets, id).toContain(id));
  });

  describe('choice evidence', () => {
    const source = readSource('0.yaml');
    const clues = 'evidence: [k_name, k_date]';
    const parse = (value: string) => {
      expect(source).toContain(clues);
      return parseChapterYaml(source.replace(clues, 'evidence: ' + value), 'makcha/0.yaml');
    };

    it.each(['k_date', '[k_name, k_date]'])('accepts %s', (value) => {
      const chapter = parse(value);
      expect(chapter.error).toBeUndefined();
      expect(resolveChapterGame({ config: config.data!, bases: [base.data!], chapter: chapter.data! }).error).toBeUndefined();
    });

    it.each(['[]', '["", "k_date"]'])('rejects %s', (value) => {
      const chapter = parse(value);
      const error = chapter.error ?? resolveChapterGame({ config: config.data!, bases: [base.data!], chapter: chapter.data! }).error;
      expect(error).toBeDefined();
    });

    it('checks references beyond the first entry', () => {
      const chapter = parse('[k_name, missing_clue]');
      expect(chapter.error).toBeUndefined();
      const result = resolveChapterGame({ config: config.data!, bases: [base.data!], chapter: chapter.data! });
      expect(result.error?.message).toContain('missing_clue');
    });
  });
});
