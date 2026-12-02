import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { handleAdvance, loadGameFromUrl, setScenePresentationPaused, setSkipReadActive, submitChoiceOption, submitInputAnswer } from './engine';
import { useVNStore } from './store';
// The engine imports the YAML parser lazily. Load it up front so the first game load
// does not wait on real module transformation while fake timers are advanced.
import './parser';

// Plays 수선 from the first line to every ending through the real engine. A route names the
// option to take at each choice key: one text for a choice met once, a list for a choice met
// several times (taken in order). Background transitions are served in their non-waiting
// short form because there is no renderer here to report that a dissolve finished;
// everything else is the shipped YAML.
const publicRoot = fileURLToPath(new URL('../public/', import.meta.url));
const serve = (path: string): string | undefined => {
  try {
    const source = readFileSync(`${publicRoot}${path.replace(/^\//, '')}`, 'utf8');
    return path.endsWith('.yaml') ? source.replace(/- bg: \{ id: ([a-z0-9_]+)[^}]*\}/g, '- bg: $1') : source;
  } catch {
    return undefined;
  }
};

type Route = Record<string, string | string[]>;

const HUB_B = '목련빌라 3층 — 한복';
const HUB_A = '달못초 운동장 — 반짝이 재킷';
const HUB_C = '달못요양병원 — 교복 치마';
const HUB_ENV = '꼬리표의 봉투를 뜯어 본다';
const ENV_A = '재킷 봉투 — 사진 1, 쪽지 1';
const ENV_C = '치마 봉투 — 매점 빵 쿠폰 1, 쪽지 1';
const KEEP_LEFT = '기찬에게 맡긴다. 안 찾아가도 안 버린다';
const SCRAP_LEFT = '헌옷 업체를 불러 폐기 확인서를 받는다';

// Nobody's envelope is opened, three owners are met on Saturday, the old man is told the truth.
const best: Route = {
  c1_env: '그대로 둔다',
  c1_scrap: '일요일까지 미룬다고 답한다',
  c2_hub: [HUB_B, HUB_C, HUB_A],
  c2_b: '꼬리표를 문틈으로 내민다',
  c2_a: '왜 17년을 안 찾아갔는지 묻는다',
  c2_env_e: '내일 주인 앞에서 열기로 한다',
  c3_tell: '엄마가 돌아가셨다고 말한다',
  c3_son: '아버님이 ‘따숩다’고 하셨다고 전한다',
  c4_mend: '미싱 앞에 앉아 어깨를 직접 줄인다',
  c4_open: '꼬리표를 뒤집는다',
  c4_try: '뒷방에 가서 입어 본다',
  c5_l1: '근거를 카운터에 올려놓는다',
};

// Asks for every debt, opens every envelope, owns up to each one, and meets nobody halfway.
const alone: Route = {
  ...best,
  c2_hub: [HUB_B, HUB_ENV, HUB_A, HUB_ENV, HUB_C],
  c2_env: [ENV_A, ENV_C],
  c2_b: '외상 12만 원 얘기를 꺼낸다',
  c2_a_env: '뜯어 봤다고 먼저 말한다',
  c2_a: '외상 7만 원부터 정리하자고 한다',
  c3_fog_env: '봉투를 뜯어 수첩을 꺼낸다',
  c3_son: '목례만 하고 지나간다',
  c4_try: '입지 않고 커버째 들고 간다',
  c5_pried: '봉투를 내가 뜯었다고 말한다',
  c5_left: KEEP_LEFT,
};

async function play(route: Route, name = '연우', maxSteps = 6000) {
  const picked: string[] = [];
  const seen = new Set<string>();
  const taken: Record<string, number> = {};
  for (let step = 0; step < maxSteps; step += 1) {
    const state = useVNStore.getState();
    if (state.error) throw new Error(`engine error: ${state.error.message}`);
    if (state.isFinished || state.gameOver) break;
    if (state.dialog.fullText) seen.add(state.dialog.fullText);
    if (state.inputGate.active && !state.busy) {
      submitInputAnswer(name);
    } else if (state.choiceGate.active && !state.busy) {
      const key = state.choiceGate.key ?? '';
      const options = state.choiceGate.options;
      const locked = state.choiceGate.lockedOptionIndexes;
      const plan = route[key];
      let index: number;
      if (plan === undefined) {
        // Investigation boards show what is still unexplored; take the first one that is open.
        index = options.findIndex((_, optionIndex) => !locked.includes(optionIndex));
      } else {
        const wanted = Array.isArray(plan) ? plan[taken[key] ?? 0] : plan;
        taken[key] = (taken[key] ?? 0) + 1;
        index = options.findIndex((option) => option.text === wanted);
        if (index < 0) throw new Error(`option "${wanted}" not offered at ${key}: ${options.map((o) => o.text).join(' | ')}\n${picked.join('\n')}`);
        if (locked.includes(index)) throw new Error(`option "${wanted}" is locked at ${key}\n${picked.join('\n')}`);
      }
      picked.push(`${key}=${options[index].text}`);
      submitChoiceOption(index, true);
    } else {
      handleAdvance(true);
    }
    await vi.advanceTimersByTimeAsync(400);
  }
  return { state: useVNStore.getState(), picked, seen: Array.from(seen) };
}

beforeEach(() => {
  vi.useFakeTimers();
  const values = new Map<string, string>();
  vi.stubGlobal('localStorage', { getItem: (k: string) => values.get(k) ?? null, setItem: (k: string, v: string) => values.set(k, v), removeItem: (k: string) => values.delete(k) });
  vi.stubGlobal('window', globalThis);
  vi.stubGlobal('location', { origin: 'http://test', href: 'http://test/game-list/suseon/' });
  vi.stubGlobal('document', { querySelectorAll: () => [], visibilityState: 'visible' });
  vi.stubGlobal('navigator', { hardwareConcurrency: 2, connection: { saveData: true } });
  vi.stubGlobal('requestAnimationFrame', (callback: FrameRequestCallback) => setTimeout(() => callback(performance.now()), 16));
  vi.stubGlobal('cancelAnimationFrame', (timer: number) => clearTimeout(timer));
  vi.stubGlobal('Audio', class { volume = 0; play() { return Promise.resolve(); } pause() {} addEventListener() {} });
  vi.stubGlobal('fetch', vi.fn(async (url: string) => {
    const body = serve(new URL(url).pathname);
    return new Response(body ?? '', { status: body === undefined ? 404 : 200 });
  }));
  setScenePresentationPaused(false);
});

afterEach(() => {
  setSkipReadActive(false);
  vi.clearAllTimers();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

async function start() {
  void loadGameFromUrl('http://test/game-list/suseon/');
  await vi.advanceTimersByTimeAsync(3000);
}

describe('수선 full playthrough', () => {
  it('gets the whole deposit back when every garment goes home and nobody is asked for money', async () => {
    await start();
    const { state, picked, seen } = await play(best);
    expect(state.gameOver, picked.join('\n')).toBeUndefined();
    expect(state.resolvedEndingId, picked.join('\n')).toBe('claimed');
    expect(state.routeVars).toMatchObject({ player_name: '연우', money: 500, allies: 3, gichan: 3, l1: 5, e_proper: true, scrapped_left: false });
    // The typed name is on the shop sign and on the last tag, and the part-timer read the ledger overnight.
    expect(seen.some((text) => text.includes('연우세탁'))).toBe(true);
    expect(seen.some((text) => text.includes('연우 — 감색 정장'))).toBe(true);
    expect(seen.some((text) => text.includes('삼백오십아홉 줄이에요. 제가 다 셌어요.'))).toBe(true);
    expect(seen.some((text) => text.includes('제가 했는데요.'))).toBe(true);
  }, 60000);

  it('sends everything to the scrap truck on the first night', async () => {
    await start();
    const { state } = await play({ c1_env: '그대로 둔다', c1_scrap: '오늘 밤에 오라고 한다' });
    expect(state.resolvedEndingId).toBe('scrapped');
  }, 60000);

  it('keeps the last garment unread when its tag is never turned over', async () => {
    await start();
    const { state, picked } = await play({ ...best, c4_open: '뒤집지 않고 기찬에게 맡긴다' });
    expect(state.resolvedEndingId, picked.join('\n')).toBe('kept');
    expect(state.routeVars).toMatchObject({ opened_mine: false, g_f: true, money: 500 });
  }, 60000);

  it('falls one short of the card bill when every debt is collected and nobody comes', async () => {
    await start();
    const { state, picked, seen } = await play(alone);
    expect(state.resolvedEndingId, picked.join('\n')).toBe('empty');
    expect(state.routeVars).toMatchObject({ money: 379, allies: 0, gichan: 3, l1: 3, g_a: false, scrapped_left: false });
    expect(seen.some((text) => text.includes('만 원이 모자란다.'))).toBe(true);
  }, 60000);

  it('closes the account alone by scrapping the jacket nobody was asked about', async () => {
    await start();
    const { state, picked } = await play({ ...alone, c5_left: SCRAP_LEFT });
    expect(state.resolvedEndingId, picked.join('\n')).toBe('settled');
    expect(state.routeVars).toMatchObject({ money: 399, allies: 0, scrapped_left: true });
  }, 60000);

  it('is covered by the neighbourhood savings club when the paperwork falls short', async () => {
    await start();
    const { state, picked } = await play({
      ...best,
      c2_a: '외상 7만 원부터 정리하자고 한다',
      c2_env_e: '봉투를 뜯어 수첩을 꺼낸다',
      c3_tell: '바빠서 못 왔다고 말한다',
      c3_son: '목례만 하고 지나간다',
      c4_mend: '기찬에게 줄여 입으라고 건넨다',
      c5_pried: '봉투를 내가 뜯었다고 말한다',
      c5_left: KEEP_LEFT,
    });
    expect(state.resolvedEndingId, picked.join('\n')).toBe('tab');
    expect(state.routeVars).toMatchObject({ money: 182, allies: 2, b_ok: true, told_truth: false, e_proper: false, l1: 2 });
  }, 60000);

  it('loses the rent line when the pried notebook is passed off as a gift', async () => {
    await start();
    const { state, picked } = await play({
      c1_env: '봉투를 뜯는다',
      c1_scrap: '일요일까지 미룬다고 답한다',
      c2_hub: [HUB_A, HUB_B, '오늘은 그만 다닌다'],
      c2_a_env: '아무 말 없이 건넨다',
      c2_b: '외상 12만 원 얘기를 꺼낸다',
      c2_env_e: '봉투를 뜯어 수첩을 꺼낸다',
      c3_son: '목례만 하고 지나간다',
      c4_mend: '헌옷 수거함에 넣자고 한다',
      c4_open: '꼬리표를 뒤집는다',
      c4_try: '입지 않고 커버째 들고 간다',
      c5_l1: '근거를 카운터에 올려놓는다',
      c5_pried: '아버님이 주셨다고 한다',
      c5_left: SCRAP_LEFT,
    });
    expect(state.resolvedEndingId, picked.join('\n')).toBe('empty');
    expect(state.routeVars).toMatchObject({ money: 119, gichan: 0, l1: 0, g_d: false, scrapped_left: true });
  }, 60000);

  it('lets one honest envelope and one friend close the account without the old man', async () => {
    await start();
    const { state, picked } = await play({
      ...alone,
      c2_a: '왜 17년을 안 찾아갔는지 묻는다',
      c2_env_e: '봉투를 뜯어 수첩을 꺼낸다',
      c3_son: '아버님이 ‘따숩다’고 하셨다고 전한다',
    });
    expect(state.resolvedEndingId, picked.join('\n')).toBe('settled');
    expect(state.routeVars).toMatchObject({ money: 512, allies: 1, a_ok: true, son_soft: true, l1: 2 });
  }, 60000);
});
