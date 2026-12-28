import { readFileSync } from 'node:fs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  handleAdvance, loadChoiceRecovery, loadGameFromUrl, loadSaveSlot, quickSave,
  setPlayerExperienceSettings, setScenePresentationPaused, submitChoiceOption, submitInputAnswer,
} from './engine';
import { getFoleyAsset, introSound } from './foley';
import { useVNStore } from './store';
import type { Action, GameData } from './types';
import { captionContext } from './sceneLabels';
import './parser';

const state = useVNStore.getState;
const played: string[] = [];
const root = 'http://test/game-list/signal/';

beforeEach(() => {
  vi.useFakeTimers();
  played.length = 0;
  const storage = new Map<string, string>();
  vi.stubGlobal('localStorage', {
    getItem: (k: string) => storage.get(k) ?? null,
    setItem: (k: string, v: string) => storage.set(k, v),
    removeItem: (k: string) => storage.delete(k),
  });
  vi.stubGlobal('window', globalThis);
  vi.stubGlobal('location', { origin: 'http://test', href: root });
  vi.stubGlobal('document', { querySelectorAll: () => [], visibilityState: 'visible' });
  vi.stubGlobal('navigator', { hardwareConcurrency: 2, connection: { saveData: true } });
  vi.stubGlobal('requestAnimationFrame', (cb: FrameRequestCallback) => setTimeout(() => cb(performance.now()), 16));
  vi.stubGlobal('cancelAnimationFrame', clearTimeout);
  vi.stubGlobal('Audio', class {
    volume = 0;
    constructor(public src: string) {}
    play() { played.push(this.src); return Promise.resolve(); }
    pause() {}
    addEventListener() {}
  });
  vi.stubGlobal('fetch', async (url: string) => {
    const path = new URL(url).pathname;
    if (!path.startsWith('/game-list/signal/')) return new Response('', { status: 404 });
    try {
      return new Response(new Uint8Array(readFileSync('public' + path)));
    } catch {
      return new Response('', { status: 404 });
    }
  });
  state().resetPresentation();
  setPlayerExperienceSettings({ sfxVolume: .6 });
  setScenePresentationPaused(false);
});

afterEach(() => {
  vi.clearAllTimers();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe('engine effects', () => {
  function start(actions: Action[], sfx: Record<string, string> = {}) {
    const game: GameData = {
      meta: { title: 'Item cue' }, settings: { textSpeed: 20, clickToInstant: true },
      assets: { backgrounds: {}, characters: {}, music: {}, sfx },
      script: [{ scene: 'test' }], scenes: { test: { actions: [...actions, { say: { text: 'Stop' } }] } },
    };
    state().setGame(game, root);
    handleAdvance();
  }
  it('queues fresh items, grouping consecutive pickups under one custom cue', () => {
    start([{ get: 'a' }, { get: 'a' }, { get: 'b' }], { pickup: 'bell.wav' });
    expect(state().pickups).toEqual(['a', 'b']);
    expect(played).toEqual([root + 'bell.wav']);
    state().setGame(state().game!, root);
    expect(state().pickups).toEqual([]);
    handleAdvance();
    expect(played).toHaveLength(1);
    start([{ use: 'a' }, { get: 'a' }]);
    expect(state().pickups).toEqual(['a']);
    expect(played.at(-1)).toBe(getFoleyAsset('pickup'));
  });
  it('drops a spent item from the queue before it can be earned again', () => {
    start([{ get: 'key' }, { use: 'key' }, { get: 'key' }]);
    expect(state().pickups).toEqual(['key']);
    expect(state().inventory.key).toBe(true);
  });
  it('respects mute while still showing the acquired item', () => {
    setPlayerExperienceSettings({ sfxVolume: 0 });
    start([{ sound: 'confirm' }, { get: 'memo' }]);
    expect(state().pickups).toEqual(['memo']);
    expect(played).toEqual([]);
  });
  it('distinguishes a new day from a camera cut or the first location', () => {
    expect(getFoleyAsset('constructor')).toBeUndefined();
    expect(captionContext('Next day · Platform')).toEqual({ time: 'Next day', name: 'Platform' });
    expect(introSound(undefined, '밤\nA')).toBeUndefined();
    expect(introSound('밤\nA', '23:50\nA')).toBeUndefined();
    expect(introSound('밤\nA', '밤\nB')).toBe('move');
    expect(introSound('밤\nA', '다음 날 아침\nB')).toBe('nextDay');
    expect(introSound('이튿날\nA', '이튿날\nB')).toBe('move');
  });
});

async function play(...actions: string[]) {
  const lines = new Set<string>();
  for (let tick = 0; tick < 240; tick++) {
    const s = state();
    expect(s.error).toBeUndefined();
    lines.add(s.dialog.fullText);
    if (s.gameOver || s.isFinished) break;
    if (!s.busy && (s.choiceGate.active || s.inputGate.active)) {
      const next = actions.shift();
      if (!next) break;
      if (s.inputGate.active) submitInputAnswer(next);
      else {
        const index = s.choiceGate.options.findIndex(option => option.goto === next);
        expect(index, s.choiceGate.key + ' → ' + next).toBeGreaterThanOrEqual(0);
        submitChoiceOption(index);
      }
    } else handleAdvance(true);
    await vi.advanceTimersByTimeAsync(400);
  }
  expect(actions, JSON.stringify([state().game?.meta, state().currentSceneId, state().dialog.fullText, state().error])).toEqual([]);
  return [...lines].join(' ');
}

async function restore(pending: Promise<boolean>) {
  await vi.advanceTimersByTimeAsync(3000);
  expect(await pending).toBe(true);
}

describe('night train demo', () => {
  beforeEach(async () => {
    void loadGameFromUrl(root);
    await vi.advanceTimersByTimeAsync(3000);
  });

  it('remembers a broadcast, restores a clue silently and separates the car', async () => {
    const before = await play('mic', 'Signal 17', 'tag');
    expect(before).toContain('Signal 17');
    expect(state().inventory.memo).toBe(true);
    expect(played).toContain(getFoleyAsset('pickup'));
    expect(quickSave().exists).toBe(true);
    played.length = 0;
    await restore(loadSaveSlot('quick'));
    expect(played).not.toContain(getFoleyAsset('pickup'));
    expect(state().pickups).toEqual([]);
    const after = await play('front', 'rescue', 'transmit', '분리 동의');
    expect(after).toContain('Signal 17');
    expect(state().resolvedEndingId).toBe('cut');
    expect(played).toContain(getFoleyAsset('move'));
    expect(played).toContain(getFoleyAsset('nextDay'));
  });

  it('recovers at the panel after opening the wrong door', async () => {
    await play('tap', 'once', 'rear');
    expect(state().gameOver?.title).toBe('세 번째 손');
    await restore(loadChoiceRecovery());
    await play('front', 'rescue', 'pull', 'blackout');
    expect(state().inventory.key).toBe(true);
    expect(state().resolvedEndingId).toBe('dark');
  });

  it('uses the key to admit a third passenger', async () => {
    await play('tap', 'still', 'front', 'panel', 'front', 'rescue', 'pull', 'insert');
    expect(state().inventory.key).toBe(false);
    expect(state().resolvedEndingId).toBe('guest');
  });
  it('can open the door by speaking', async () => {
    await play('front', 'rescue', 'transmit', '문 열어');
    expect(state().resolvedEndingId).toBe('guest');
  });
  it('gives a second try before the lock fails', async () => {
    await play('front', 'rescue', 'transmit', 'wrong', 'manual', 'transmit', 'wrong again');
    expect(state().gameOver?.title).toBe('동의 없음');
    await restore(loadChoiceRecovery());
    expect(state().routeVars.retries).toBe(1);
    await play('transmit', '분리동의');
    expect(state().resolvedEndingId).toBe('cut');
  });
});
