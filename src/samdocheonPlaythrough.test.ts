import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { handleAdvance, loadGameFromUrl, setScenePresentationPaused, setSkipReadActive, submitChoiceOption, submitInputAnswer } from './engine';
import { useVNStore } from './store';
import './parser';

// Play all six applications and the clerk’s ticket through the real engine.
const publicRoot = fileURLToPath(new URL('../public/', import.meta.url));
const serve = (path: string): string | undefined => {
  try {
    const source = readFileSync(`${publicRoot}${path.replace(/^\//, '')}`, 'utf8');
    return path.endsWith('.yaml') ? source.replace(/- bg: \{ id: ([a-z0-9_]+)[^}]*\}/g, '- bg: $1') : source;
  } catch {
    return undefined;
  }
};

const PASS = '통과 도장을 찍는다';
const DENY = '반려 도장을 찍는다';
const VERIFY = '이름표와 서류 대조';
// With no further inspection, the sixth application lacks evidence.
const correct: Record<string, string> = { a1: PASS, a2: DENY, a3: DENY, a4: PASS, a5: PASS, a6: DENY };
const flip = (stamp: string): string => (stamp === PASS ? DENY : PASS);

async function play(
  stamps: Record<string, string>,
  askFirst: boolean | 'reverse' | 'seat' | 'skipGrandma' = false,
  { verify = false, home = false } = {},
) {
  const seen: string[] = [];
  const asked = new Set<string>();
  for (let step = 0; step < 2000; step += 1) {
    const state = useVNStore.getState();
    if (state.error) throw new Error(`engine error: ${state.error.message}`);
    if (state.isFinished || state.gameOver) break;
    if (state.dialog.fullText && seen[seen.length - 1] !== state.dialog.fullText) seen.push(state.dialog.fullText);
    if (state.inputGate.active && !state.busy) {
      submitInputAnswer('하루');
    } else if (state.choiceGate.active && !state.busy) {
      const key = state.choiceGate.key ?? '';
      const options = state.choiceGate.options.map((option) => option.text);
      if (key === 'ticket') {
        expect(options).toEqual(['내일 출근 시간을 적는다', '내 번호표를 옆 창구에 낸다']);
        submitChoiceOption(home ? 1 : 0, true);
        await vi.advanceTimersByTimeAsync(400);
        continue;
      }
      expect(state.choiceGate.desk?.kind).toBe('registry');
      expect(state.choiceGate.desk?.notes).toHaveLength(4);
      expect(state.choiceGate.options.slice(-2).map(o => o.deskLabel)).toEqual(['통과', '반려']);
      if (key === 'a3') expect(state.choiceGate.desk?.notes).toMatchObject(['한도윤', '10월 3일', '한도훈입니다.', '어제요. 10월 3일.']);
      if (key === 'a2') expect(state.choiceGate.desk?.notes).toEqual(['차미경', '빈칸', '차미경이요.', '잠깐 졸았는데요.']);
      if (key === 'a6') {
        expect(state.choiceGate.desk?.notes).toEqual(['초코', '10월 4일', '{{dog_name}}', '{{dog_date}}']);
        expect(options.includes(VERIFY)).toBe(!state.routeVars.verified);
        expect(state.routeVars).toMatchObject(state.routeVars.verified
          ? { dog_name: '이름표 · 초코', dog_date: '사망확인서 · 10월 4일' }
          : { dog_name: '이름표 미확인', dog_date: '서류 미확인' });
      }
      const questions = options.slice(0, -2);
      if (askFirst === 'reverse') questions.reverse();
      const question = questions.find(text => {
        if (text === VERIFY) return verify;
        if (!askFirst || asked.has(`${key}:${text}`)) return false;
        if (key !== 'a4') return true;
        if (askFirst === 'skipGrandma') return false;
        return askFirst !== 'seat' || text === '자리 맡아 드릴까요?';
      });
      const wanted = question ?? stamps[key];
      if (question) asked.add(`${key}:${question}`);
      const index = options.indexOf(wanted);
      if (index < 0) throw new Error(`option "${wanted}" not offered at ${key}: ${options.join(' | ')}`);
      submitChoiceOption(index, true);
    } else {
      handleAdvance(true);
    }
    await vi.advanceTimersByTimeAsync(400);
  }
  return { state: useVNStore.getState(), seen };
}

beforeEach(() => {
  vi.useFakeTimers();
  const values = new Map<string, string>();
  vi.stubGlobal('localStorage', { getItem: (k: string) => values.get(k) ?? null, setItem: (k: string, v: string) => values.set(k, v), removeItem: (k: string) => values.delete(k) });
  vi.stubGlobal('window', globalThis);
  vi.stubGlobal('location', { origin: 'http://test', href: 'http://test/game-list/samdocheon/' });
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
  void loadGameFromUrl('http://test/game-list/samdocheon/');
  await vi.advanceTimersByTimeAsync(3000);
}

describe('삼도천 3번 창구 day 1', () => {
  it('clocks out with every chance left when all six stamps follow the rulebook', async () => {
    await start();
    const { state, seen } = await play(correct, true);
    expect(state.resolvedEndingId).toBe('clockout');
    expect(state.routeVars.chances).toBe(3);
    expect(state.routeVars.player_name).toBe('하루');
    expect(seen.join(' ')).toContain('김 대리! 일어났어요.');
    expect(seen.join(' ')).toContain('진동 울리더라');
    expect(seen.join(' ')).toContain('왼쪽 귀만');
    expect(seen.join(' ')).toContain('명함을 네 번');
    expect(seen).toContain('이 번호표, 누구 이름으로 뽑으셨어요?');
    expect(state.routeVars.paired).toBe(true);
    expect(seen.some((line) => line.includes('보호자 오복녀 동석'))).toBe(true);
    expect(seen.some((line) => line.includes('오늘은 제가 애 데리러 가요'))).toBe(true);
  });

  it('can ask for the leash even if the clerk skipped both questions at the fourth desk', async () => {
    await start();
    const { state, seen } = await play(correct, 'skipGrandma');
    expect(state.routeVars).toMatchObject({ a4_n: false, a4_d: false, a6_d: true, paired: true });
    expect(seen.join(' ')).toContain('조끼에 손을 넣는다');
    expect(seen.join(' ')).toContain('줄 있으시면 제가 채워');
  });

  it('can pair the dog after hearing just the request for two seats', async () => {
    await start();
    const { state, seen } = await play(correct, 'seat');
    expect(seen.join(' ')).toMatch(/빨간 산책 줄.*목걸이 고리에/);
    expect(state.routeVars).toMatchObject({ a4_n: true, a4_d: false, paired: true });
    expect(seen.join(' ')).toContain('보호자 오복녀 동석');
    expect(seen.join(' ')).toContain('한도윤. 시월 삼 일이요.');
  });

  it('remembers asking about the memo before the nap', async () => {
    await start();
    const { seen } = await play(correct, 'reverse');
    expect(seen.join(' ')).toMatch(/아까 그 전화요.*형 죽었다고.*진동 울리더라/);
    expect(seen.join(' ')).toMatch(/동그라미가 세 개.*아직 거기 누워/);
    expect(seen.join(' ')).toContain('보호자 오복녀 동석');
  });

  it.each([
    [DENY, DENY, '같이 데려와 주세요'],
    [PASS, PASS, '배 타는 쪽으로'],
    [DENY, PASS, '줄 서는 데도 붙이게'],
  ])('follows up on the leash after %s and %s', async (a4, a6, consequence) => {
    await start();
    const { state, seen } = await play({ ...correct, a4, a6 }, true);
    expect(state.routeVars.paired).toBe(true);
    expect(seen.join(' ')).toContain(consequence);
    expect(seen.join(' ').includes('명함을 네 번')).toBe(a4 === PASS);
    expect(seen.join(' ')).not.toContain('보호자 오복녀 동석');
  });

  it('keeps the same stamps but skips the personal outcomes without questions', async () => {
    await start();
    const { state, seen } = await play(correct);
    expect(state.resolvedEndingId).toBe('clockout');
    expect(state.routeVars.paired).toBe(false);
    expect(seen.some((line) => line.includes('보호자 오복녀 동석'))).toBe(false);
    expect(seen.some((line) => line.includes('오늘은 제가 애 데리러 가요'))).toBe(false);
    expect(seen.some((line) => line.includes('줄 서는 데도 붙이게'))).toBe(false);
    expect(seen.join(' ')).not.toContain('김 대리! 일어났어요.');
    expect(seen.join(' ')).not.toContain('진동 울리더라');
    expect(seen.join(' ')).not.toContain('왼쪽 귀만');
    expect(seen).not.toContain('이 번호표, 누구 이름으로 뽑으셨어요?');
    expect(seen).toContain('첫날에 오판이 없어. 재수 없게 잘하네.');
  });

  it.each([
    [true, PASS, 3],
    [true, DENY, 2],
    [false, PASS, 2],
    [false, DENY, 3],
  ] as const)('checks evidence independently of the leash (verified %s, %s)', async (verify, a6, chances) => {
    await start();
    const { state, seen } = await play({ ...correct, a6 }, 'reverse', { verify, home: true });
    expect(state.routeVars).toMatchObject({ chances, verified: verify, paired: true });
    expect(state.resolvedEndingId).toBe('home');
    const lines = seen.join(' ');
    expect(lines).toContain('하루입니다. 저 아직 안 죽었어요.');
    expect(lines.includes('동물병원 사망확인서')).toBe(verify);
    expect(lines.includes('보호자 오복녀 동석')).toBe(!verify && a6 === DENY);
    expect(lines.includes('세 걸음 걷고 돌아본다')).toBe(verify);
    expect(lines).toContain('다섯 시에 동그라미가 세 개. 그 사람도');
  });

  it('lets the dog board without needing a spoken answer or a prior conversation', async () => {
    await start();
    const { state, seen } = await play({ ...correct, a6: PASS }, false, { verify: true, home: true });
    expect(state.routeVars).toMatchObject({ chances: 3, paired: false, verified: true });
    expect(state.resolvedEndingId).toBe('home');
    expect(seen.join(' ')).toContain('배 타는 쪽으로');
    expect(seen.join(' ')).not.toContain('동그라미가 세 개');
    expect(seen.join(' ')).not.toContain('세 걸음 걷고 돌아본다');
  });

  it.each([true, false])('stops before the ticket on a third mistake at the last desk (verified %s)', async verify => {
    await start();
    const { state, seen } = await play({ ...correct, a1: DENY, a3: PASS, a6: verify ? DENY : PASS }, false, { verify });
    expect(state.routeVars.chances).toBe(0);
    expect(state.resolvedEndingId).toBe('fired');
    expect(seen.join(' ')).not.toContain('마감 종이');
  });

  it.each(Object.keys(correct))('costs exactly one chance when only %s is stamped wrong', async (key) => {
    await start();
    const { state } = await play({ ...correct, [key]: flip(correct[key]) });
    expect(state.resolvedEndingId).toBe('clockout');
    expect(state.routeVars.chances).toBe(2);
  });

  it('sends the clerk to the back of the line on the third wrong stamp', async () => {
    await start();
    const { state, seen } = await play({ ...correct, a1: DENY, a2: PASS, a3: PASS });
    expect(state.resolvedEndingId).toBe('fired');
    expect(state.routeVars.chances).toBe(0);
    expect(seen.some((text) => text.includes('번호표 4번'))).toBe(false);
  });

  it('remembers the two times the rulebook was bent out of kindness', async () => {
    await start();
    const { state, seen } = await play({ ...correct, a4: DENY, a6: PASS });
    expect(seen.some((line) => line.includes('줄 서는 데도 붙이게'))).toBe(true);
    expect(state.resolvedEndingId).toBe('clockout');
    expect(state.routeVars.mercy).toBe(2);
    expect(state.routeVars.chances).toBe(1);
  });
});
