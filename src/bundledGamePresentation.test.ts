import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { load } from 'js-yaml';
import { describe, expect, it } from 'vitest';

const root = resolve('public/game-list');
const source = (game: string, file: string) => readFileSync(resolve(root, game, file), 'utf8');
const record = (value: unknown): Record<string, any> => value as Record<string, any>;

describe('bundled game presentation', () => {
  it.each(['muwon', 'samdocheon', 'suseon'])('loads matching cover and transparent portrait files for %s', (game) => {
    const config = record(load(source(game, 'config.yaml')));
    const assets = record(load(source(game, 'base.yaml'))).assets;
    expect(record(load(source(game, 'launcher.yaml'))).thumbnail).toBe(assets.backgrounds.title);
    expect(config.startScreen.image).toBe(assets.backgrounds.title);
    expect(config.seo.image).toBe(assets.backgrounds.title);
    for (const character of Object.values(assets.characters).map(record)) {
      for (const path of [character.base, ...Object.values(character.emotions ?? {})]) {
        const file = readFileSync(resolve(root, game, path));
        expect(file.toString('ascii', 8, 16), path).toBe('WEBPVP8X');
        expect(file[20] & 0x10, path).toBe(0x10);
      }
    }
    for (const image of Object.values(assets.backgrounds) as string[]) {
      expect(existsSync(resolve(root, game, image)), image).toBe(true);
    }
  });

  it.each(['muwon', 'samdocheon', 'suseon'])('keeps %s short and tappable through every chapter', (game) => {
    const config = record(load(source(game, 'config.yaml')));
    expect(config).toMatchObject({ sceneLabels: 'intro', textUnit: 'word', clickToInstant: true });
    for (let i = 0; i < config.chapters; i++) {
      const chapter = record(load(source(game, i + '.yaml')));
      for (const scene of Object.values(chapter.scenes).map(record)) {
        for (const { say } of scene.actions) {
          if (!say) continue;
          const text = say.text.replace(/\{\{[^}]+\}\}/g, '한솔');
          expect(text.length, text).toBeLessThanOrEqual(46);
          expect(say.continueLabel ?? say.wait ?? say.unskippable, text).toBeUndefined();
        }
      }
    }
  });

  it('establishes the case, the inspection rules and the laundry deadline before the first decision', () => {
    const opening = (game: string) => source(game, '0.yaml').split('- choice:')[0];
    const well = opening('muwon');
    expect(well).toContain('의녀님, 분이를 우물에서');
    expect(well).toContain('익사');
    expect(well).toContain('남빛 실');
    const day = record(load(source('samdocheon', '0.yaml')));
    const choices = Object.values(day.scenes).flatMap((scene) => record(scene).actions)
      .map(({ choice }) => choice).filter(Boolean);
    const desks = choices.filter(choice => choice.desk?.kind === 'registry');
    expect(desks).toHaveLength(6);
    expect(choices.filter(choice => !choice.desk).map(choice => choice.key)).toEqual(['ticket']);
    for (const choice of desks) {
      expect(choice.promptHeight).toBeGreaterThanOrEqual(400);
      expect(choice.desk.notes).toHaveLength(4);
    }
    const desk = opening('samdocheon');
    expect(desk).toContain('꼭 본인 입으로');
    expect(desk).toContain('아직 안 죽었으면 반려');
    expect(desk).toContain('이름표랑 사망확인서');
    expect(desk).toContain('세 번 틀리면');
    const shop = opening('suseon');
    expect(shop).toContain('일요일 저녁 여섯 시');
    expect(shop).toContain('알바하는 주기찬');
    expect(shop).toContain('남은 여섯 벌');
  });

  it('gives the main game complete ending presentations and playable local scores', () => {
    for (const game of ['muwon']) {
      const config = record(load(source(game, 'config.yaml')));
      const assets = record(load(source(game, 'base.yaml'))).assets;
      for (const ending of Object.values(config.endings).map(record)) {
        expect(ending.epilogue.length).toBeGreaterThan(10);
        expect(assets.backgrounds[ending.background]).toBeTruthy();
        const path = assets.music[ending.music] as string;
        expect(path).toBeTruthy();
        const local = path.startsWith('root:/') ? resolve('public', path.slice(6))
          : resolve(root, game, path.replace(/^\//, ''));
        expect(existsSync(local), local).toBe(true);
      }
    }
    const music = record(load(source('muwon', 'base.yaml'))).assets.music;
    for (let chapter = 0; chapter < 5; chapter += 1) {
      const data = record(load(source('muwon', `${chapter}.yaml`)));
      const actions = Object.values(data.scenes).flatMap((scene) => record(scene).actions);
      const cues = actions.filter((action) => action.music).map((action) => action.music);
      expect(cues.length, `chapter ${chapter + 1}`).toBeGreaterThan(0);
      cues.forEach((cue) => expect(music[cue], cue).toBeTruthy());
    }
  });
});
