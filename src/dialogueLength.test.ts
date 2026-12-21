import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import yaml from 'js-yaml';
import { describe, expect, it } from 'vitest';

// A say line longer than this fills the dialogue box on a phone and reads as a wall of text.
const LIMIT = 80;

function sayTexts(game: string): string[] {
  const texts: string[] = [];
  for (const chapter of [0, 1, 2, 3, 4]) {
    const path = fileURLToPath(new URL(`../public/game-list/${game}/${chapter}.yaml`, import.meta.url));
    if (!existsSync(path)) continue;
    const doc = yaml.load(readFileSync(path, 'utf8')) as { scenes?: Record<string, { actions?: Array<Record<string, unknown>> }> };
    for (const scene of Object.values(doc.scenes ?? {})) {
      for (const action of scene.actions ?? []) {
        const say = action.say as { text?: string; channel?: string } | undefined;
        // An unquoted comma in a flow mapping splits a line into text and a null key.
        if (say) expect(Object.values(say), path + ' ' + say.text).not.toContain(null);
        if (say?.text && say.channel !== 'card') texts.push(say.text);
      }
    }
  }
  return texts;
}

describe('dialogue length', () => {
  // 삼도천 is one day so far; the others are five chapters.
  it.each([['suseon', 250], ['makcha', 250], ['muwon', 250], ['samdocheon', 100]] as const)('keeps every %s line within the dialogue box', (game, floor) => {
    const texts = sayTexts(game);
    expect(texts.length).toBeGreaterThan(floor);
    texts.forEach((text) => expect([...text].length, text).toBeLessThanOrEqual(LIMIT));
  });
});
