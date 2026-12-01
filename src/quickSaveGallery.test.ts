import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { getSaveSlotSummaries, getSeenPictureIds, handleAdvance, loadGameFromUrl, loadSaveSlot, quickSave, setScenePresentationPaused, setSkipReadActive } from './engine';
import { useVNStore } from './store';
import './parser';

// Quick save is one more slot the player owns with a single key, and the gallery remembers
// which pictures were shown, apart from any save.
const documents: Record<string, string> = {
  'config.yaml': 'title: Quick\nversion: "1"\ntextSpeed: 30\nautoSave: true\nclickToInstant: true\nendings:\n  done:\n    title: 끝\n',
  'base.yaml': 'assets:\n  backgrounds:\n    room: room.png\n    hall: hall.png\n    letter: letter.png\n    never: never.png\n  characters: {}\n',
  '0.yaml': `script: [{scene: start}]
scenes:
  start:
    actions:
      - bg: room
      - say: { text: "첫 줄." }
      - sticker: { id: s, image: letter, x: 50, y: 30, width: "200px" }
      - say: { text: "둘째 줄." }
      - bg: hall
      - say: { text: "셋째 줄." }
      - ending: done
`,
};

describe('quick save and gallery', () => {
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

  it('saves to its own slot and returns there, and lists only pictures that were shown', async () => {
    void loadGameFromUrl('http://test/quick/', { resumeFromSave: false });
    await vi.advanceTimersByTimeAsync(3000);
    expect(useVNStore.getState().dialog.fullText).toBe('첫 줄.');
    expect(getSeenPictureIds()).toEqual(['room']);

    await next();
    expect(useVNStore.getState().dialog.fullText).toBe('둘째 줄.');
    expect(quickSave()).toMatchObject({ slot: 'quick', exists: true, line: '둘째 줄.' });
    expect(getSaveSlotSummaries().find((slot) => slot.slot === 'quick')?.exists).toBe(true);
    // The three manual slots are untouched.
    expect(getSaveSlotSummaries().filter((slot) => slot.slot.startsWith('manual')).every((slot) => !slot.exists)).toBe(true);

    await next();
    expect(useVNStore.getState().dialog.fullText).toBe('셋째 줄.');
    expect(getSeenPictureIds()).toEqual(['room', 'letter', 'hall']);

    const loading = loadSaveSlot('quick');
    await vi.advanceTimersByTimeAsync(3000);
    expect(await loading).toBe(true);
    expect(useVNStore.getState().dialog.fullText).toBe('둘째 줄.');
    // Going back does not forget what was seen, and the picture never shown stays out.
    expect(getSeenPictureIds()).toEqual(['room', 'letter', 'hall']);
  });
});
