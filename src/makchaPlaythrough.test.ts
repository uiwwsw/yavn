import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { handleAdvance, loadGameFromUrl, setScenePresentationPaused, setSkipReadActive, submitChoiceOption } from './engine';
import { useVNStore } from './store';
import './parser';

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

const best: Route = {
  answer: '“엄마?”',
  verify: ['수화기 너머의 소리를 듣는다', '미란에게 4호차 확인을 부탁한다', '엄마한테 오늘 날짜를 묻는다'],
  platform: '가방을 돌려받는다',
  feel: '바닥에 뭐가 있는지 묻는다',
  dispatch: ['다인과 객차 사진을 찾는다', '백성호에게 배치도를 청한다', '기억나는 것만 가지고 돌아간다'],
  where: '3호차 식당 쪽 끝',
  compare: '사진 속 흰 줄이 식당차와 맞닿은 곳',
  before_cut: '미란에게 그날 내가 어디 있었는지 묻는다',
  tell: '“나 그날 엄마랑 싸우고 그냥 나왔잖아.”',
  little: '열네 살의 나한테 먼저 말을 건다',
  hub: ['전시함에서 녹음 원본을 찾는다', '미란에게 그날 일을 적어 달라고 한다', '수화기 옆에서 연결 시각을 기다린다'],
  response: '전원 하차 보고 뒤에 녹음된 목소리',
  direction: '3호차 식당에서 4호차로 들어간다',
  signal: '“우리 집 대문이라고 생각해.”',
  again: '다음 한 번을 기다려 달라고 한다',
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
      if (key === 'dispatch' || key === 'hub') expect(state.choiceGate.desk?.kind).toBe('rail');
      const options = state.choiceGate.options;
      const plan = route[key];
      if (key === 'dispatch' && !picked.some(entry => entry.startsWith('dispatch='))) {
        expect(state.choiceGate.lockedOptionIndexes).toEqual([3]);
      }
      if (key === 'dispatch' || key === 'hub') {
        const spent = picked.filter(entry => entry.startsWith(key + '=')).reduce((cost, entry) => {
          if (key === 'dispatch') return cost + (entry.includes('마정숙') ? 6 : 5);
          return cost + (/전시함|미란에게/.test(entry) ? 6 : 4);
        }, 0);
        expect(state.routeVars.minutes, picked.join(' / ')).toBe(12 - spent);
        if (spent >= 9) expect(state.choiceGate.lockedOptionIndexes).toHaveLength(options.length - 1);
      }
      const wanted = Array.isArray(plan) ? plan.find((text) => options.some((option) => option.text === text)) : plan;
      const index = wanted === undefined ? 0 : options.findIndex((option) => option.text === wanted);
      if (index < 0) throw new Error(`option "${wanted}" not offered at ${key}: ${options.map((o) => o.text).join(' | ')}`);
      expect(state.choiceGate.lockedOptionIndexes, key + ': ' + wanted).not.toContain(index);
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

  it('reaches terminus with truth 3, proof true, calls 0 on the best route', async () => {
    const intros: string[] = [];
    const unsubscribe = useVNStore.subscribe(({ placeCaption }, previous) => {
      if (placeCaption?.centered && placeCaption !== previous.placeCaption) intros.push(placeCaption.text);
    });
    const { state, picked, seen } = await start().then(() => play(best)).finally(unsubscribe);
    const origin = '2024년 11월 14일 23:52\n원주발 막차 승무원실';
    expect(intros[0]).toBe(origin);
    expect(intros.filter(text => text === origin)).toHaveLength(3);
    expect(intros.filter(text => text.includes('00:19'))).toEqual([
      '2024년 11월 15일 00:19\n솔재역 승강장', '2024년 11월 15일 00:19\n막차 승무원실',
    ]);
    expect(intros).toContain('2009년 11월 15일 00:15\n사고 열차 운전실');
    expect(intros.at(-1)).toBe('2024년 11월 15일 01:40\n강릉역 대합실');
    expect(intros.every((text, i) => text !== intros[i - 1] && !text.includes('미상'))).toBe(true);
    expect(seen.slice(0, 4)).toEqual(['승무원 한지오입니다.', '우리 애 하나만 좀 찾아 주세요!', '아이 이름이요?', '한지오요.']);
    expect(state.gameOver, picked.join('\n')).toBeUndefined();
    expect(state.resolvedEndingId, picked.join('\n')).toBe('terminus');
    expect(state.routeVars).toMatchObject({ truth: 3, proof: true, calls: 0 });
    const [call, rewind, key, reunion] = order(seen, '애 하나만 좀 찾아', '메모지엔 만두', '내가 열쇠로 표시해', '손등에다 써 줄까');
    expect(call).toBeGreaterThan(-1);
    expect(rewind).toBeGreaterThan(call);
    expect(key).toBeGreaterThan(rewind);
    expect(reunion).toBeGreaterThan(key);
    expect(seen).toContain('아저씨! 저거 나예요! 나 집에 오면 문 열어 달라고 저렇게 쳐요!');
    expect(seen).toContain('빠졌다! 자, 이제 제 손 잡으세요.');
    expect(seen.join(' ')).toContain('이번엔 내가 걸었다');
    expect(seen.join(' ')).toContain('너 아까 전화로');
  }, 60000);

  it('carries the handwritten note through the rewind and the statement', async () => {
    await start();
    const { state, seen } = await play({ ...best, convince: '만두 얘기를 받아 적은 수첩을 보여 준다' });
    expect(state.resolvedEndingId).toBe('terminus');
    const words = seen.join(' ');
    expect(words).toContain('나랑 그거 먹었잖아');
    expect(seen.join(' ')).toMatch(/태우야. 나 좀 봐.*자네 손으로 열어 봤나.*손잡이는 잡았어요/);
    const [read, answer] = order(seen, '언니가 열여덟 번째 줄', '그건 지우지 마');
    expect(read).toBeGreaterThan(-1);
    expect(answer).toBeGreaterThan(read);
    expect(words).not.toContain('그날 녹음이 남아 있었어?');
  }, 60000);

  it('keeps the recording out of the call when Miran speaks first', async () => {
    await start();
    const { state, seen } = await play({ ...best, response: '미란이 적은 진술' });
    expect(state.resolvedEndingId).toBe('saved_one');
    expect(seen.join(' ')).toContain('언니 목소리는 남았다');
    expect(seen.join(' ')).not.toContain('수화기에 대고 튼 차장');
  }, 60000);

  it('gets got_off when stepping off at platform', async () => {
    await start();
    const { state } = await play({ ...best, platform: '미란에게 전화를 맡기고 내린다' });
    expect(state.resolvedEndingId).toBe('got_off');
  }, 60000);

  it('reaches endless when choosing 5호차 direction', async () => {
    await start();
    const { state, picked } = await play({ ...best, direction: '5호차에서 4호차로 들어간다' });
    expect(state.resolvedEndingId, picked.join('\n')).toBe('endless');
  }, 60000);

  it('reaches saved_one when hub goes straight to send and response is direct', async () => {
    await start();
    const route: Route = {
      ...best,
      hub: ['수화기 옆에서 연결 시각을 기다린다'],
      response: '엄마가 직접 대답하도록 기다린다',
    };
    const { state, picked } = await play(route);
    expect(state.resolvedEndingId, picked.join('\n')).toBe('saved_one');
  }, 60000);

  it('reaches terminus with duty-first answer choice', async () => {
    await start();
    const { state } = await play({ ...best, answer: '아이부터 찾겠다고 한다' });
    expect(state.resolvedEndingId).toBe('terminus');
  }, 60000);

  it('reaches terminus with verify order changed (car -> line -> date)', async () => {
    await start();
    const route: Route = {
      ...best,
      verify: ['미란에게 4호차 확인을 부탁한다', '수화기 너머의 소리를 듣는다', '엄마한테 오늘 날짜를 묻는다'],
    };
    const { state } = await play(route);
    expect(state.resolvedEndingId).toBe('terminus');
  }, 60000);

  it('reaches terminus with listen_bell feel choice', async () => {
    await start();
    const { state } = await play({ ...best, feel: '밖에서 나는 소리를 들어 본다' });
    expect(state.resolvedEndingId).toBe('terminus');
  }, 60000);

  it('reaches terminus with dispatch order changed (plan -> photo -> return)', async () => {
    await start();
    const route: Route = {
      ...best,
      dispatch: ['백성호에게 배치도를 청한다', '다인과 객차 사진을 찾는다', '기억나는 것만 가지고 돌아간다'],
    };
    const { state } = await play(route);
    expect(state.resolvedEndingId).toBe('terminus');
  }, 60000);

  it('reaches terminus with where=far (5호차 쪽 끝)', async () => {
    await start();
    const { state } = await play({ ...best, where: '5호차 쪽 끝' });
    expect(state.resolvedEndingId).toBe('terminus');
  }, 60000);

  it('reaches terminus with where=blank (지금 정보로는 모른다)', async () => {
    await start();
    const { state, seen } = await play({ ...best, where: '지금 정보로는 모른다' });
    expect(seen.join(' ')).toContain('미란 언니를 어느 문으로 보내셨죠');
    expect(seen.join(' ')).not.toContain('3호차 쪽을 왜 빼셨는지');
    expect(seen.join(' ')).toContain('녹음부터 틀어 줘');
    expect(state.resolvedEndingId).toBe('terminus');
  }, 60000);

  it('reaches terminus with compare=wrong_end (배차표대로 세면장이 있는 쪽)', async () => {
    await start();
    const { state } = await play({ ...best, compare: '배차표대로 세면장이 있는 쪽' });
    expect(state.resolvedEndingId).toBe('terminus');
  }, 60000);

  it('reaches terminus with compare=wrong_room (식당차 주방 안쪽)', async () => {
    await start();
    const { state } = await play({ ...best, compare: '식당차 주방 안쪽' });
    expect(state.resolvedEndingId).toBe('terminus');
  }, 60000);

  it('reaches terminus with before_cut=route (백성호에게 통화가 닿은 시각을 묻는다)', async () => {
    await start();
    const { state } = await play({ ...best, before_cut: '백성호에게 통화가 닿은 시각을 묻는다' });
    expect(state.resolvedEndingId).toBe('terminus');
  }, 60000);

  it('reaches terminus with tell=absence (나 학교에서 그거 쓰는 날이 제일 싫었어.)', async () => {
    await start();
    const { state } = await play({ ...best, tell: '“나 학교에서 그거 쓰는 날이 제일 싫었어.”' });
    expect(state.resolvedEndingId).toBe('terminus');
  }, 60000);

  it('reaches terminus with little=older (미란에게 어린 나를 부탁한다)', async () => {
    await start();
    const { state } = await play({ ...best, little: '미란에게 어린 나를 부탁한다' });
    expect(state.resolvedEndingId).toBe('terminus');
  }, 60000);

  it('reaches saved_one with hub=log only and response=taped (no proof)', async () => {
    await start();
    const route: Route = {
      ...best,
      hub: ['전시함에서 녹음 원본을 찾는다', '수화기 옆에서 연결 시각을 기다린다'],
      response: '전원 하차 보고 뒤에 녹음된 목소리',
    };
    const { state } = await play(route);
    expect(state.resolvedEndingId).toBe('saved_one');
    expect(state.routeVars.proof).toBe(false);
  }, 60000);

  it('reaches saved_one with hub=voice only and response=spoken (proof=false)', async () => {
    await start();
    const route: Route = {
      ...best,
      hub: ['미란에게 그날 일을 적어 달라고 한다', '수화기 옆에서 연결 시각을 기다린다'],
      response: '미란이 적은 진술',
    };
    const { state } = await play(route);
    expect(state.resolvedEndingId).toBe('saved_one');
    expect(state.routeVars.proof).toBe(false);
  }, 60000);

  it('reaches terminus with signal=hold (전화 놓지 말고 내 목소리만 들어)', async () => {
    await start();
    const { state, seen } = await play({ ...best, signal: '“전화 놓지 말고 내 목소리만 들어.”' });
    expect(state.resolvedEndingId).toBe('terminus');
    const [pair, child, last] = order(seen, '똑, 똑. 금속', '우리 집은 한 번 더', '그 소리 사이로');
    expect(pair).toBeGreaterThan(-1);
    expect(child).toBeGreaterThan(pair);
    expect(last).toBeGreaterThan(child);
  }, 60000);

  it('reaches endless with again=miss (식당 쪽으로 다시 가 보라고 한다)', async () => {
    await start();
    const route: Route = {
      ...best,
      signal: '“전화 놓지 말고 내 목소리만 들어.”',
      little: '미란에게 어린 나를 부탁한다',
      again: '식당 쪽으로 다시 가 보라고 한다',
    };
    const { state, picked, seen } = await play(route);
    expect(state.resolvedEndingId, picked.join('\n')).toBe('endless');
    expect(seen.join(' ')).not.toContain('그 소리 사이로');
  }, 60000);

  it.each([
    ['다인과 객차 사진을 찾는다', '자, 거기 펜 좀'],
    ['백성호에게 배치도를 청한다', '원본은 상자에'],
  ])('fills in the missing exhibit after %s', async (stop, line) => {
    await start();
    const { state, seen } = await play({ ...best, dispatch: [stop, '기억나는 것만 가지고 돌아간다'] });
    expect(seen.join(' ')).toContain(line);
    expect(state.resolvedEndingId).toBe('terminus');
  }, 60000);

  it('reaches saved_one with hub=detail+brass+send', async () => {
    await start();
    const route: Route = {
      ...best,
      response: '엄마가 직접 대답하도록 기다린다',
      hub: ['다인과 사고 당일 사진을 다시 본다', '정숙 씨에게 종을 부탁한다', '수화기 옆에서 연결 시각을 기다린다'],
    };
    const { state, seen } = await play({
      ...route,
      relay: '엄마 목소리를 무전기에 들려준다',
      reply: '‘응. 짐 많아.’라고 보낸다',
    });
    expect(state.resolvedEndingId).toBe('saved_one');
    expect(seen.join(' ')).toContain('저기까지 이게 들리나');
    expect(seen.join(' ')).not.toContain('이 소리를 들었대요');
    expect(seen.join(' ')).toContain('그 많은 짐 혼자');
  }, 60000);

  it('reaches saved_one with feel=listen_bell, dispatch=bell, hub=brass', async () => {
    await start();
    const route: Route = {
      ...best,
      feel: '밖에서 나는 소리를 들어 본다',
      dispatch: ['마정숙에게 종소리를 묻는다', '다인과 객차 사진을 찾는다', '기억나는 것만 가지고 돌아간다'],
      hub: ['정숙 씨에게 종을 부탁한다', '전시함에서 녹음 원본을 찾는다', '수화기 옆에서 연결 시각을 기다린다'],
    };
    const { state, seen } = await play(route);
    expect(state.resolvedEndingId).toBe('saved_one');
    expect(seen.join(' ')).toContain('이 소리를 들었대요');
    expect(seen.join(' ')).not.toContain('저기까지 이게 들리나');
  }, 60000);

  it('reaches terminus with answer=duty, platform=stay, verify=car first', async () => {
    await start();
    const route: Route = {
      ...best,
      answer: '아이부터 찾겠다고 한다',
      verify: ['미란에게 4호차 확인을 부탁한다', '수화기 너머의 소리를 듣는다', '엄마한테 오늘 날짜를 묻는다'],
    };
    const { state } = await play(route);
    expect(state.resolvedEndingId).toBe('terminus');
  }, 60000);

  it('recognizes the last knock after asking Miran to accompany the younger Jio', async () => {
    await start();
    const { state, picked, seen } = await play({
      ...best, little: '미란에게 어린 나를 부탁한다', signal: '“전화 놓지 말고 내 목소리만 들어.”',
    });
    expect(picked.some(text => text.startsWith('again='))).toBe(true);
    expect(seen.join(' ')).toContain('두 번 하고, 좀 있다가 한 번');
    expect(seen.join(' ')).toContain('그 소리 사이로');
    expect(state.resolvedEndingId).toBe('terminus');
  }, 60000);
});
