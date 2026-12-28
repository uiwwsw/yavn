import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { handleAdvance, setPlayerExperienceSettings, setScenePresentationPaused } from './engine';
import { useVNStore } from './store';
import type { GameData } from './types';

const state = useVNStore.getState;
const root = 'http://test/game-list/voice-auto/';
let voice: MockAudio;

class MockAudio {
  volume = 0;
  currentTime = 0;
  onended?: () => void;
  onerror?: () => void;
  pause = vi.fn();
  play() { voice = this; return Promise.resolve(); }
}

beforeEach(() => {
  vi.useFakeTimers();
  vi.stubGlobal('localStorage', { getItem: () => null, setItem: vi.fn(), removeItem: vi.fn() });
  vi.stubGlobal('window', globalThis);
  vi.stubGlobal('location', { origin: 'http://test', href: root });
  vi.stubGlobal('document', { querySelectorAll: () => [], visibilityState: 'visible' });
  vi.stubGlobal('requestAnimationFrame', (cb: FrameRequestCallback) => setTimeout(() => cb(performance.now()), 16));
  vi.stubGlobal('cancelAnimationFrame', clearTimeout);
  vi.stubGlobal('Audio', MockAudio);
  state().resetPresentation();
  setScenePresentationPaused(false);
  setPlayerExperienceSettings({ sfxVolume: 0.8, autoPlayEnabled: true, autoPlayDelayMs: 800 });
  const game: GameData = {
    meta: { title: 'Voice' }, settings: { textSpeed: 20, clickToInstant: true },
    assets: { backgrounds: {}, characters: {}, music: {}, sfx: { line: 'line.wav' } },
    script: [{ scene: 'test' }], scenes: { test: { actions: [
      { say: { text: 'First', voice: 'line' } }, { say: { text: 'Second' } },
    ] } },
  };
  state().setGame(game, root);
  handleAdvance();
});

afterEach(() => {
  setPlayerExperienceSettings({ autoPlayEnabled: false, sfxVolume: 0 });
  vi.clearAllTimers();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe('player auto advance with dialogue audio', () => {
  it.each(['onended', 'onerror'] as const)('waits for %s before advancing', async event => {
    await vi.advanceTimersByTimeAsync(4000);
    expect(state().dialog.fullText).toBe('First');
    expect(voice.pause).not.toHaveBeenCalled();
    voice[event]!();
    await vi.advanceTimersByTimeAsync(150);
    expect(state().dialog.fullText).toBe('Second');
  });

  it('never gets stuck on a stalled clip', async () => {
    await vi.advanceTimersByTimeAsync(7300);
    expect(voice.pause).toHaveBeenCalled();
    expect(state().dialog.fullText).toBe('Second');
  });

  it('lets a long clip continue while its playback position advances', async () => {
    for (let t = 1; t <= 10; t++) {
      await vi.advanceTimersByTimeAsync(1000);
      voice.currentTime = t;
    }
    expect(state().dialog.fullText).toBe('First');
    setPlayerExperienceSettings({ sfxVolume: 0 });
    expect(voice.pause).toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(150);
    expect(state().dialog.fullText).toBe('Second');
  });

  it('keeps the voice when revealing text and stops it on a manual advance', () => {
    handleAdvance();
    expect(voice.pause).not.toHaveBeenCalled();
    handleAdvance();
    expect(voice.pause).toHaveBeenCalled();
    expect(state().dialog.fullText).toBe('Second');
  });
});
