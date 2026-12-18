import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { handleAdvance, loadGameFromUrl, setScenePresentationPaused, setSkipReadActive, submitChoiceOption } from './engine';
import { useVNStore } from './store';
// The engine imports the YAML parser lazily. Load it up front so the first game load
// does not wait on real module transformation while fake timers are advanced.
import './parser';

// Plays 막차 from the first line to every ending through the real engine, choosing options by
// choice key. Background transitions are served in their non-waiting short form because
// there is no renderer here to report that a dissolve finished; everything else is the
// shipped YAML.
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

const loops: Route = {
  c1_round: ['3호차 창가, 넥타이 맨 남자', '카페칸', '4호차 11석, 보따리 든 할머니', '4호차 13석, 휴대폰 든 아이', '4호차 12석, 창가의 노인', '승무원실로 돌아간다'],
  c1_dain: '강릉 가기 전에 다시 오겠다고 한다',
  c1_candy: '받지 않는다',
  c1_call: '담요를 들고 간다',
  c1_solje: '문이 닫히기를 기다린다',
  c2_seat: ['탁자 위 약통', '자리를 뜬다'],
  c2_cafe: ['영수증 통을 본다', '4호차로 간다'],
  c2_cup: '수레에 걸린 척 컵을 친다',
  c2_solje: '문이 닫히기를 기다린다',
  c3_dain: '“표 없는 거 알아. 괜찮아.”',
  c3_jacket: '언니에게 눈짓한다',
  c3_baggage: '수하물칸에 먼저 가서 숨는다',
  c3_report: '00:50 녹색 신호를 지날 때의 속도',
  c3_knock: '일지를 사물함에 넣고 잠근다',
  c4_decide: '일지를 들고 강태우 앞에 선다',
};

const best: Route = {
  ...loops,
  c5_hub: ['기관실 무전 (3분)', '4호차 12석, 할아버지 (8분)', '4호차 13석, 다인 (2분)', '카페칸, 미란 언니 (4분)', '00시 10분을 기다린다'],
  c5_r1: '약통 — 서른 알 중 아홉 알',
  c5_r2: '뚜껑 덮은 종이컵',
  c5_r3: '다인의 영상 00:31',
  c5_r4: '일지의 점검표',
};

async function play(route: Route, maxSteps = 5000) {
  const picked: string[] = [];
  const seen = new Set<string>();
  for (let step = 0; step < maxSteps; step += 1) {
    const state = useVNStore.getState();
    if (state.error) throw new Error(`engine error: ${state.error.message}`);
    if (state.isFinished || state.gameOver) break;
    expect(state.inputGate.active).toBe(false);
    if (state.dialog.fullText) seen.add(state.dialog.fullText);
    if (state.choiceGate.active && !state.busy) {
      const key = state.choiceGate.key ?? '';
      if (['c2_dispatch', 'c5_hub'].includes(key)) expect(state.choiceGate.desk?.kind).toBe('rail');
      const options = state.choiceGate.options;
      const plan = route[key];
      const wanted = Array.isArray(plan) ? plan.find((text) => options.some((option) => option.text === text)) : plan;
      // Investigation boards cycle through unexplored targets; take the first that is shown.
      const index = wanted === undefined ? 0 : options.findIndex((option) => option.text === wanted);
      if (index < 0) throw new Error(`option "${wanted}" not offered at ${key}: ${options.map((o) => o.text).join(' | ')}`);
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
  vi.stubGlobal('location', { origin: 'http://test', href: 'http://test/game-list/makcha/' });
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
  void loadGameFromUrl('http://test/game-list/makcha/');
  await vi.advanceTimersByTimeAsync(3000);
}

describe('막차 full playthrough', () => {
  const order = (seen: string[], ...needles: string[]) => needles.map((needle) => seen.findIndex((text) => text.includes(needle)));

  it.each([
    ['카페칸', 'miran', '카페칸을 거쳐 간다 (10분)', '두 잔을 미리 주문한 시각을 묻는다', '00:02', '사과할 일을 미리', '사탕 얘기는 안 했는데'],
    ['4호차 12석, 창가의 노인', 'baek', '4호차로 직행한다 (4분)', '12석에서 거절한 커피 얘기를 꺼낸다', '23:56', '사탕 얘기는 안 했는데', '사과할 일을 미리'],
  ])('remembers the first check at %s and follows the chosen patrol', async (first, memory, patrol, question, time, found, missed) => {
    await start();
    const { state, seen } = await play({
      ...best,
      c1_round: [first, ...(loops.c1_round as string[])],
      c2_dispatch: patrol,
      c2_cafe: [question, '4호차로 간다'],
    });
    expect(state.routeVars.first_check).toBe(memory);
    expect(seen.some(line => line.includes('승무 수첩 · 첫 검표'))).toBe(true);
    expect(seen.some(line => line.includes(time + ' · 4호차 도착'))).toBe(true);
    expect(seen.some(line => line.includes(found))).toBe(true);
    expect(seen.some(line => line.includes(missed))).toBe(false);
    expect(state.resolvedEndingId).toBe('terminus');
  }, 60000);

  it('breaks the loop at 00:53 with the driver alive and every rebuttal answered', async () => {
    await start();
    const { state, picked, seen } = await play(best);
    expect(state.gameOver, picked.join('\n')).toBeUndefined();
    expect(state.resolvedEndingId, picked.join('\n')).toBe('terminus');
    expect(state.routeVars).toMatchObject({ truth: 4, lights: 3, journal_safe: true });
    // The light count falls by one each night and the notebook survives every rewind.
    const [first, saved, read, rule] = order(seen, '손바닥 밑에서', '살렸다. 끝났다고', '언니였다.', '한 번도 일지가 할아버지 손에도');
    expect(first).toBeGreaterThan(-1);
    expect(saved).toBeGreaterThan(first);
    expect(read).toBeGreaterThan(saved);
    expect(rule).toBeGreaterThan(read);
    expect(seen.some((text) => text.includes('형광등 일곱 개가 다 켜져 있다'))).toBe(true);
    expect(seen.some((text) => text.includes('2번은 꼭'))).toBe(true);
    expect(seen.some((text) => text.includes('액정 깨진 줄'))).toBe(false);
  }, 60000);

  it.each([
    ['강릉 가기 전에 다시 오겠다고 한다', '다시 올 생각은 없었는데', '엄마 여섯 시에 일어나야 되는데'],
    ['지금 발권하자고 한다', '엄마 여섯 시에 일어나야 되는데', '다시 올 생각은 없었는데'],
  ])('recalls the first ticket check in chapter three (%s)', async (choice, expected, absent) => {
    await start();
    const { state, seen } = await play({ ...best, c1_dain: choice });
    expect(state.resolvedEndingId).toBe('terminus');
    expect(seen.join(' ')).toContain(expected);
    expect(seen.join(' ')).not.toContain(absent);
  }, 60000);

  it.each([
    ['받는다', '첫날엔 주머니에 넣었다', '첫날 등 뒤로'],
    ['받지 않는다', '첫날 등 뒤로', '첫날엔 주머니에 넣었다'],
  ])('remembers the first mint at the terminus (%s)', async (choice, expected, absent) => {
    await start();
    const { state, seen } = await play({ ...best, c1_candy: choice });
    expect(state.resolvedEndingId).toBe('terminus');
    expect(seen.join(' ')).toContain(expected);
    expect(seen.join(' ')).not.toContain(absent);
  }, 60000);

  it('lets her keep the journal in chapter 4 and save him without proof', async () => {
    await start();
    const { state, picked, seen } = await play({ ...loops, c4_decide: '일지를 품에 안고 터널을 기다린다' });
    expect(state.resolvedEndingId, picked.join('\n')).toBe('saved_one');
    // Miran nodded to speaking up; the quiet ending no longer drops that promise.
    expect(seen.some((text) => text.includes('그럼 기자 앞에서 할게'))).toBe(true);
  }, 60000);

  it('lets her step off at Solje on the first night', async () => {
    await start();
    const { state } = await play({ ...loops, c1_solje: '내린다' });
    expect(state.resolvedEndingId).toBe('got_off');
  }, 60000);

  it('still reaches the terminus without the seat visit', async () => {
    await start();
    const { state, picked } = await play({
      ...loops,
      c5_hub: ['기관실 무전 (3분)', '4호차 13석, 다인 (2분)', '4호차 11석, 할머니 (3분)', '00시 10분을 기다린다'],
      c5_jacket: '00시 21분 영수증을 기다린다',
      c5_shelf: '수하물칸에 먼저 가서 숨는다',
      c5_r1: '불이 노랗다',
      c5_r2: '00:21 영수증',
      c5_r3: '다인의 영상 00:31',
      c5_r4: '일지의 점검표',
    });
    expect(state.resolvedEndingId, picked.join('\n')).toBe('terminus');
    expect(state.routeVars).toMatchObject({ truth: 4, journal_safe: true });
  }, 60000);

  it('goes dark when the wrong name is called until every light is out', async () => {
    await start();
    const { state, picked } = await play({ ...loops, c2_cafe: '언니를 기관실에 신고한다' });
    expect(state.resolvedEndingId, picked.join('\n')).toBe('endless');
    expect(state.routeVars.lights).toBe(0);
    // A failed night goes straight back to the choice that failed instead of replaying the whole hour.
    expect(picked.filter((entry) => entry.startsWith('c2_seat=')).length).toBe(2);
    expect(picked.filter((entry) => entry === 'c2_cafe=언니를 기관실에 신고한다').length).toBe(6);
  }, 60000);

  it('rewinds the last night when the journal is left in the golf bag', async () => {
    await start();
    const route: Route = { ...best, c5_hub: '00시 10분을 기다린다', c5_shelf: '카페칸에서 기다린다', c5_jacket: '00시 21분 영수증을 기다린다', c5_r1: '할 말이 없다', c5_r2: '할 말이 없다', c5_r3: '할 말이 없다', c5_r4: '할 말이 없다' };
    const { state, picked, seen } = await play(route);
    // Every retry of the last night fails the same way until the lights run out.
    expect(state.resolvedEndingId, picked.join('\n')).toBe('endless');
    expect(picked.filter((entry) => entry.startsWith('c5_hub=')).length).toBe(3);
    expect(seen.join(' ')).toContain('이 밤을 기억하는 건 나뿐이다');
  }, 60000);

  it('reaches the terminus with a partial first check without visiting car three', async () => {
    await start();
    const { state, picked, seen } = await play({
      ...best,
      c2_seat: '선반의 종이봉투',
      c1_lead: '다인 손에 들린 휴대폰 화면',
      c1_infer: '미란 언니가 백성호에게 직접 커피를 줬다',
      c1_round: ['4호차 13석, 휴대폰 든 아이', '4호차 12석, 창가의 노인', '승무원실로 돌아간다'],
    });
    expect(state.resolvedEndingId).toBe('terminus');
    expect(picked.filter((p) => p.startsWith('c1_round=')).length).toBe(3);
    expect(picked.filter((p) => p.startsWith('c2_seat='))).toEqual(['c2_seat=선반의 종이봉투']);
    expect(seen.some((s) => s.includes('약국 이름표'))).toBe(false);
    expect(seen.some((s) => s.includes('3호차 넥타이 — 손해사정사'))).toBe(false);
    expect(seen.some((s) => s.includes('액정 깨진 줄'))).toBe(true);
    expect(seen.some((s) => s.includes('‘직접’에 줄을 긋는다'))).toBe(true);
    expect(seen.some((s) => s.includes('2번은 꼭'))).toBe(false);
  }, 60000);

  it('reaches saved_one after failing the fourth rebuttal on the final night', async () => {
    await start();
    const { state, picked } = await play({
      ...best,
      c5_r4: '다인의 영상 00:31',
    });
    expect(state.resolvedEndingId).toBe('saved_one');
    expect(state.routeVars.truth).toBe(3);
    expect(picked.filter((p) => p.startsWith('c5_r4=')).length).toBe(1);
  }, 60000);

  it('reaches saved_one with receipt at c5_r1 and one wrong answer', async () => {
    await start();
    const { state, picked } = await play({
      ...best,
      c5_r1: '00:21 영수증',
    });
    expect(state.resolvedEndingId).toBe('saved_one');
    expect(state.routeVars.truth).toBe(3);
    const wrongAttempts = picked.filter((p) => p.startsWith('c5_r1=') && p.includes('영수증')).length;
    expect(wrongAttempts).toBe(1);
  }, 60000);

  it.each([
    ['00:50 녹색 신호를 지날 때의 속도', '68. 제한속도보다 2킬로 낮다', '브레이크를 밟았다는 것만으론', '점검표엔 강태우가 서명했다'],
    ['00:52 적색 신호와 비상제동', '브레이크를 밟았다는 것만으론', '점검표엔 강태우가 서명했다'],
    ['사고 전날의 신호기 점검 기록', '점검표엔 강태우가 서명했다', '브레이크를 밟았다는 것만으론'],
  ])('chooses c3_report %s and reaches terminus with speed 68 confirmed', async (choice, expected, absent1, absent2 = "") => {
    await start();
    const { state, seen } = await play({ ...best, c3_report: choice });
    expect(state.resolvedEndingId).toBe('terminus');
    expect(state.routeVars.truth).toBe(4);
    expect(seen.join(' ')).toContain(expected);
    expect(seen.join(' ')).not.toContain(absent1);
    if (absent2) expect(seen.join(' ')).not.toContain(absent2);
    // All paths eventually reach c3_speed and confirm 68 km/h
    expect(seen.join(' ')).toContain('68. 제한속도보다 2킬로 낮다');
  }, 60000);

  it('picks c3_dain once and retains the shelf memory to reach terminus', async () => {
    await start();
    const { state, picked, seen } = await play({ ...best, c3_dain: '“승차권 확인하겠습니다.”', c3_baggage: '선반을 지킨다' });
    expect(picked.filter((p) => p.startsWith('c3_dain=')).length).toBe(1);
    const allSeen = seen.join(' ');
    expect(allSeen).toContain('검표기 껐어');
    expect(allSeen).toContain('봉투는 여전히 머리 위 선반에 있다');
    expect(allSeen).toContain('한 번도 일지가 할아버지 손에도');
    expect(state.resolvedEndingId).toBe('terminus');
  }, 60000);
});
