import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import yaml from 'js-yaml';
import { describe, expect, it } from 'vitest';

type StartScreen = { tagline?: string; lead?: { label?: string; image?: string } };

// Before the first line, the start screen has to say what kind of story this is and who the player is.
describe('start screen introduction', () => {
  it.each(['suseon', 'makcha', 'muwon', 'samdocheon'])('%s names its genre and its lead', (game) => {
    const dir = fileURLToPath(new URL(`../public/game-list/${game}/`, import.meta.url));
    const config = yaml.load(readFileSync(`${dir}config.yaml`, 'utf8')) as { startScreen: StartScreen };
    const { tagline, lead } = config.startScreen;
    expect(tagline).toMatch(/극$/);
    expect([...(tagline ?? '')].length).toBeLessThanOrEqual(60);
    expect(lead?.label).toBeTruthy();
    if (lead?.image) expect(() => readFileSync(`${dir}${lead.image}`)).not.toThrow();
  });
});
