import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { handleAdvance, loadGameFromUrl, setScenePresentationPaused, setSkipReadActive, submitChoiceOption } from './engine';
import { parseBaseYaml, parseChapterYaml, parseConfigYaml, resolveChapterGame } from './parser';
import { compileScreenplay } from './screenplay';
import { useVNStore } from './store';

// A meter is a numeric state variable the player is allowed to watch. The engine announces each
// change once, with the new value, and says nothing for numbers the game did not declare.
const documents: Record<string, string> = {
  'config.yaml': 'title: Meter\nversion: "1"\ntextSpeed: 30\nautoSave: false\nclickToInstant: true\nendings:\n  done:\n    title: 끝\nmeters:\n  trust:\n    name: 믿음\n    char: a\n    max: 3\n',
  'base.yaml': 'assets:\n  backgrounds: {}\n  characters:\n    a:\n      base: a.png\n      name: 에이\nstate:\n  trust: 1\n  hidden: 0\n',
  '0.yaml': `script: [{scene: start}]
scenes:
  start:
    actions:
      - say: { text: "처음." }
      - add: { hidden: 5 }
      - say: { text: "숨은 숫자." }
      - choice:
          key: pick
          prompt: "어떻게 할까"
          options:
            - text: "믿는다"
              add: { trust: 1 }
              goto: after
            - text: "의심한다"
              add: { trust: -1 }
              goto: after
  after:
    actions:
      - say: { text: "그 뒤." }
      - set: { trust: 3 }
      - say: { text: "끝까지." }
      - ending: done
`,
};

describe('meters', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    const values = new Map<string, string>();
    vi.stubGlobal('localStorage', { getItem: (k: string) => values.get(k) ?? null, setItem: (k: string, v: string) => values.set(k, v), removeItem: (k: string) => values.delete(k) });
    vi.stubGlobal('window', globalThis);
    vi.stubGlobal('location', { origin: 'http://test', href: 'http://test/' });
    vi.stubGlobal('document', { querySelectorAll: () => [], visibilityState: 'visible' });
    vi.stubGlobal('navigator', { hardwareConcurrency: 2, connection: { saveData: true } });
    vi.stubGlobal('requestAnimationFrame', (callback: FrameRequestCallback) => setTimeout(() => callback(performance.now()), 16));
    vi.stubGlobal('cancelAnimationFrame', (timer: number) => clearTimeout(timer));
    vi.stubGlobal('Audio', class { volume = 0; play() { return Promise.resolve(); } pause() {} addEventListener() {} });
    vi.stubGlobal('fetch', vi.fn(async (url: string) => {
      const path = new URL(url).pathname.split('/').pop()!;
      if (path.endsWith('.png')) return new Response(new Uint8Array([137, 80, 78, 71]), { status: 200 });
      return new Response(documents[path] ?? '', { status: documents[path] ? 200 : 404 });
    }));
    setScenePresentationPaused(false);
  });
  afterEach(() => { setSkipReadActive(false); vi.clearAllTimers(); vi.useRealTimers(); vi.unstubAllGlobals(); });

  const next = async () => { handleAdvance(true); await vi.advanceTimersByTimeAsync(800); };

  it('announces a declared meter when a choice or an action moves it, and nothing else', async () => {
    void loadGameFromUrl('http://test/meter/', { resumeFromSave: false });
    await vi.advanceTimersByTimeAsync(3000);
    expect(useVNStore.getState().game?.meters?.trust).toMatchObject({ name: '믿음', max: 3 });
    await next();
    expect(useVNStore.getState().dialog.fullText).toBe('숨은 숫자.');
    expect(useVNStore.getState().meterChange).toBeUndefined();

    await next();
    submitChoiceOption(1, true);
    await vi.advanceTimersByTimeAsync(800);
    expect(useVNStore.getState().meterChange).toMatchObject({ id: 'trust', delta: -1, value: 0 });
    const first = useVNStore.getState().meterChange!.revision;

    await next();
    expect(useVNStore.getState().dialog.fullText).toBe('끝까지.');
    expect(useVNStore.getState().meterChange).toMatchObject({ id: 'trust', delta: 3, value: 3 });
    expect(useVNStore.getState().meterChange!.revision).toBeGreaterThan(first);
  });

  it('announces a change made by the very first action of a chapter', async () => {
    const original = documents['0.yaml'];
    documents['0.yaml'] = original.replace('      - say: { text: "처음." }\n', '      - add: { trust: 1 }\n      - say: { text: "처음." }\n');
    try {
      void loadGameFromUrl('http://test/meter-first/');
      await vi.advanceTimersByTimeAsync(3000);
      expect(useVNStore.getState().dialog.fullText).toBe('처음.');
      expect(useVNStore.getState().meterChange).toMatchObject({ id: 'trust', delta: 1, value: 2 });
    } finally {
      documents['0.yaml'] = original;
    }
  });

  it('rejects a meter without a numeric variable or with an unknown character', () => {
    const resolve = (config: string) => {
      const parsedConfig = parseConfigYaml(config, 'config.yaml');
      if (parsedConfig.error) return parsedConfig.error.message;
      const base = parseBaseYaml(documents['base.yaml'], 'base.yaml').data!;
      const chapter = parseChapterYaml(documents['0.yaml'], '0.yaml').data!;
      return resolveChapterGame({ config: parsedConfig.data!, bases: [base], chapter }).error?.message;
    };
    expect(resolve(documents['config.yaml'])).toBeUndefined();
    expect(resolve(documents['config.yaml'].replace('trust:\n    name', 'nothing:\n    name'))).toContain("meter 'nothing' needs a numeric state variable");
    expect(resolve(documents['config.yaml'].replace('char: a', 'char: ghost'))).toContain("missing character 'ghost'");
    expect(resolve(documents['config.yaml'].replace('max: 3', 'max: 0'))).toContain('max');
  });

  it('is declared from a screenplay header', () => {
    const compiled = compileScreenplay('관계 믿음: 도원, 최대 3, 시작 1, 설명 쌓인다\n# 장\n민지: 안녕.\n점수: 믿음 +1\n');
    expect(compiled.warnings).toEqual([]);
    expect(compiled.documents['config.yaml']).toMatch(/meters:\n  믿음:\n    name: 믿음\n    char: 도원\n    max: 3\n    note: 쌓인다/);
    expect(compiled.documents['base.yaml']).toMatch(/믿음: 1/);
    expect(compiled.documents['base.yaml']).toContain('도원:');
  });
});
