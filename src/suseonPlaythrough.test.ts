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
  c4_try: '뒷방에 가서 입어 본다',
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
      if (['c1_env', 'c2_hub', 'c2_env', 'c2_env_e', 'c4_mend', 'c4_try'].includes(key)) expect(state.choiceGate.desk?.kind).toBe('laundry');
      if (key === 'c1_look') expect(state.choiceGate.investigation).toEqual({ image: 'shop_inside', width: 760, height: 504 });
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
  it('gets the whole deposit back when the owners come on Sunday', async () => {
    await start();
    const { state, picked, seen } = await play(best);
    expect(state.gameOver, picked.join('\n')).toBeUndefined();
    expect(state.resolvedEndingId, picked.join('\n')).toBe('claimed');
    expect(state.routeVars).toMatchObject({ player_name: '연우', money: 500, a_ok: true, b_ok: true, c_ok: true, e_proper: true });
    expect(seen.some((text) => text.includes('연우세탁'))).toBe(true);
    expect(seen.some((text) => text.includes('연우 — 감색 정장'))).toBe(true);
    expect(seen.some((text) => text.includes('삼백오십아홉 줄이에요. 제가 다 셌어요.'))).toBe(true);
    expect(seen.some((text) => text.includes('제가 했는데요.'))).toBe(true);
    expect(seen.join(' ')).toContain('새벽 한 시에 나 깨운 것도 넣고요');
    expect(seen.join(' ')).toContain('몇 시든 받아');
    expect(seen.join(' ')).toContain('오늘 것도 재고');
    expect(seen.join(' ')).toContain('이번엔 바로 답할게요.');
    expect(seen.join(' ')).toContain('제가 맨날 학교 갔다 와서 닫았어요.');
    expect(seen.join(' ')).not.toContain('그걸 월세에서 빼기로 했다는 게');
    // Chapter 1 walks the rail in one pass: the tags are read without a second menu or a 'done' button.
    expect(picked.some((line) => line.startsWith('c1_tags='))).toBe(false);
    expect(picked.filter((line) => line.startsWith('c1_look=')).length).toBe(4);
    expect(seen.some((text) => text.includes('방앗간 영감 — 낙타 코트'))).toBe(true);
  }, 60000);

  it('sends everything to the scrap truck on the first night', async () => {
    await start();
    const { state } = await play({ c1_env: '그대로 둔다', c1_scrap: '오늘 밤에 오라고 한다' });
    expect(state.resolvedEndingId).toBe('scrapped');
  }, 60000);

  it('can recover the rent without opening the coat or waking Manbok', async () => {
    await start();
    const { state, seen } = await play({
      ...best,
      c2_hub: [HUB_B, HUB_A, '오늘은 그만 다닌다'],
      c3_son: '아버님 안주머니에 든 봉투 얘기를 한다',
    });
    expect(state.resolvedEndingId).toBe('claimed');
    expect(state.routeVars).toMatchObject({ asked_son: true, e_proper: false, env_e: false, rent_ok: true, money: 500 });
    expect(seen.join(' ')).toContain('초록색이요?');
    expect(seen.join(' ')).toMatch(/발목이 이만큼.*청바지 입고.*단을 한 번 내렸네요/);
    expect(seen.join(' ')).toContain('아버지가 먼저 꺼내');
    expect(seen.join(' ')).toContain('제가 병원 가서');
    expect(seen.join(' ')).not.toContain('그걸 월세에서 빼기로');
  }, 60000);

  it('recognizes earlier deliveries and keeps collected cash out of the transfer', async () => {
    await start();
    const { state, seen } = await play({
      ...best, c1_env: '봉투를 뜯는다', c2_hub: [HUB_A, HUB_ENV, HUB_C, HUB_B], c2_env: [ENV_C],
    });
    const words = seen.join(' ');
    expect(state.routeVars).toMatchObject({ cash: 7, money: 137 });
    expect(words).toContain('외상값 7만 원까지 합쳐 137만 원');
    expect(words).toContain('아까 운동장에서');
    expect(words).toContain('그때 그 치마 받아');
    expect(words).not.toContain('오늘 달못초 가 봐');
    expect(words).toContain('화요일에 문자해도 돼요?');
    expect(words).not.toContain('운동화 벗어!');
  }, 60000);

  it('loses the rent line when the skirt envelope was opened, and the savings club covers it', async () => {
    await start();
    const { state, picked, seen } = await play({ ...best, c2_hub: [HUB_ENV, HUB_B, HUB_C, HUB_A], c2_env: [ENV_C] });
    expect(state.resolvedEndingId, picked.join('\n')).toBe('tab');
    expect(seen.join(' ')).toContain('서유나 씨도 이 동네 살았어요?');
    expect(seen.join(' ')).not.toContain('이 학생은 혹시 아세요?');
    expect(seen.join(' ')).toContain('그걸 월세에서 빼기로 했다는 게');
    const promise = seen.findIndex((line) => line.includes('다음 달이 순임이'));
    expect(promise).toBeGreaterThanOrEqual(0);
    expect(seen.findIndex((line) => line.includes('다음 달에 주신다면서요'))).toBeGreaterThan(promise);
    expect(seen.some((text) => text.includes('350만 원에 삼백을 얹는다. 카드값이 된다.'))).toBe(true);
    expect(seen.join(' ')).toContain('이번엔 바로 답할게요.');
    expect(seen.join(' ')).toContain('오늘 것도 재고');
    expect(state.routeVars).toMatchObject({ money: 350, a_ok: true, b_ok: true, c_ok: false, e_proper: false });
  }, 60000);

  it('covers the card with the savings club even on the thinnest route, and gives the binned suit its weight', async () => {
    await start();
    const { state, picked, seen } = await play({ ...best, c2_hub: [HUB_B, '오늘은 그만 다닌다'], c4_mend: '헌옷 수거함에 넣자고 한다' });
    expect(state.resolvedEndingId, picked.join('\n')).toBe('tab');
    expect(state.routeVars).toMatchObject({ money: 80, b_ok: true, g_d: false });
    expect(seen.some((text) => text.includes('달아 둘 옷이 없다'))).toBe(true);
    expect(seen.some((text) => text.includes('면접은 점퍼 입고 갈게요'))).toBe(true);
    expect(seen.some((text) => text.includes('80만 원에 삼백을 얹는다. 카드값이 된다.'))).toBe(true);
  }, 60000);

  it('lets Hyeonsu verify the rent privately after an opened envelope', async () => {
    await start();
    const { state, seen } = await play({
      ...best,
      c1_object: '맨 밑에 적힌 0원을 짚는다',
      c2_call: '치맛단에 걸린 실을 떼어 드린다',
      c2_third: '그때 기찬 씨도 오길 기다렸다고 말한다',
      c2_env_e: '봉투를 뜯어 수첩을 꺼낸다',
      c5_private: '현수에게 첫 장만 혼자 확인해 달라고 한다',
      c5_sign: '우리 집까지 부쳐 줄 수 있냐고 묻는다',
    });
    expect(state.resolvedEndingId).toBe('claimed');
    expect(state.routeVars).toMatchObject({ money: 500, e_proper: false });
    const words = seen.join(' ');
    expect(words).toContain('아드님한테 전해 주라고요');
    expect(words).toContain('반을 받기로 하신 건 맞아요');
    expect(words).toContain('주소에 동만');
    expect(words).not.toContain('몇 시든 받아');
    expect(words).not.toContain('오늘 것도 재고');
  }, 60000);

  it('gets only the debt when the jacket owner is asked for money first', async () => {
    await start();
    const { state, picked } = await play({
      ...best,
      c2_a: '외상 7만 원부터 정리하자고 한다',
      c2_env_e: '봉투를 뜯어 수첩을 꺼낸다',
      c4_mend: '기찬에게 줄여 입으라고 건넨다',
    });
    expect(state.resolvedEndingId, picked.join('\n')).toBe('tab');
    expect(state.routeVars).toMatchObject({ money: 137, a_ok: false, b_ok: true, e_proper: false, g_a: false });
  }, 60000);

  it('ends with an empty rack when envelopes are opened and debts are called in', async () => {
    await start();
    const { state, picked } = await play({
      c1_env: '봉투를 뜯는다',
      c1_scrap: '일요일까지 미룬다고 답한다',
      c2_hub: [HUB_A, HUB_B, '오늘은 그만 다닌다'],
      c2_b: '외상 12만 원 얘기를 꺼낸다',
      c2_env_e: '봉투를 뜯어 수첩을 꺼낸다',
      c3_son: '목례만 하고 지나간다',
      c4_mend: '헌옷 수거함에 넣자고 한다',
      c4_try: '입지 않고 커버째 들고 간다',
    });
    expect(state.resolvedEndingId, picked.join('\n')).toBe('empty');
    expect(state.routeVars).toMatchObject({ money: 79, cash: 19, a_ok: false, b_ok: false, c_ok: false, g_d: false });
  }, 60000);
});
