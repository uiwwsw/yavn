import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { handleAdvance, loadGameFromUrl, setScenePresentationPaused, setSkipReadActive, submitChoiceOption } from './engine';
import { useVNStore } from './store';
// The engine imports the YAML parser lazily. Load it up front so the first game load
// does not wait on real module transformation while fake timers are advanced.
import './parser';

// Plays 무원 from the first line to an ending through the real engine, choosing options by
// choice key. Background transitions are served in their non-waiting short form because
// there is no renderer here to report that a dissolve finished; everything else is the
// shipped YAML.
const publicRoot = fileURLToPath(new URL('../public/', import.meta.url));
const serve = (path: string): string | undefined => {
  try {
    const source = readFileSync(`${publicRoot}${path.replace(/^\//, '')}`, 'utf8');
    return path.endsWith('.yaml') ? source.replace(/- bg: \{ id: ([a-z_]+)[^}]*\}/g, '- bg: $1') : source;
  } catch {
    return undefined;
  }
};

type Route = Record<string, string | string[]>;

const best: Route = {
  c1_cause: '목이 졸린 뒤 우물에 던져졌다',
  c1_accuse: '오라비의 손을 확인한다',
  c2_yeogeum: '감청 실을 보여 준다',
  c2_rescue: '막쇠를 끌어낸다',
  c2_poison: '닭에게 밥을 먹여 독을 확인한다',
  c3_deal: '거래를 거절하고 판관에게 간다',
  c3_r1: '상처 탁본',
  c3_r2: '닭 실험 기록',
  c3_r3: '덕구의 손',
  c4_match: '주머니 주문서',
  c4_time: '오늘 낮, 오차를 함께 적는다',
  c4_ambush: '얼음 더미를 밀어 넘어뜨린다',
  c4_servant: '곤장은 안 된다고 한다',
  t2: '주머니 주문서',
  t2_retry: '주머니 주문서',
  t3_doorway: '약재실 문간의 의관',
  t4_time: '윤길의 시장',
  t5_margin: '언해 맨 뒷장',
  margin_desk: ['언해 첫 장', '언해 맨 뒷장'],
};

// `firstTry` names an answer to give the first time a choice comes up; after that the route's answer is used.
async function play(route: Route, firstTry: Record<string, string> = {}, maxSteps = 5000) {
  const tried = new Set<string>();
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
      if (['c1_cause', 'c2_poison', 'c3_r1', 'c3_r2', 'c3_r3', 'c4_match', 'c4_time', 't2', 't2_retry', 't3_doorway', 't4_time', 't5_margin'].includes(key)) expect(state.choiceGate.desk?.kind).toBe('verdict');
      if (key === 'c4_storeroom') expect(state.choiceGate.investigation).toEqual({ image: 'storage_detail', width: 1024, height: 760 });
      if (key === 'margin_desk') expect(state.choiceGate.investigation).toEqual({ image: 'margin_detail', width: 1024, height: 760 });
      const options = state.choiceGate.options;
      const plan = firstTry[key] !== undefined && !tried.has(key) ? firstTry[key] : route[key];
      tried.add(key);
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
  vi.stubGlobal('location', { origin: 'http://test', href: 'http://test/game-list/muwon/' });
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
  void loadGameFromUrl('http://test/game-list/muwon/');
  await vi.advanceTimersByTimeAsync(3000);
}

describe('무원 full playthrough', () => {
  const order = (seen: string[], ...needles: string[]) => needles.map((needle) => seen.findIndex((text) => text.includes(needle)));

  it('reaches the true ending when everyone is saved and every proof lands', async () => {
    await start();
    const { state, picked, seen } = await play(best);
    expect(state.gameOver, picked.join('\n')).toBeUndefined();
    // Her first body and the dark of the ice house are written out, not skipped.
    expect(seen.some((text) => text.includes('식은 손을 이렇게 오래 쥐어 본 적이 없다'))).toBe(true);
    expect(seen.some((text) => text.includes('등불을 낮추니 붉다'))).toBe(true);
    // Looking at the brother's hands before he was bound comes back two chapters later.
    expect(seen.some((text) => text.includes('제 손등부터 봐 준 사람은 의녀뿐이었다고'))).toBe(true);
    // The folded back page is asked about at the well, half-remembered at the fire, read on
    // the night of 9/29, and only then laid before the court, where the old record names him.
    const [folded, planted, margin, record] = order(seen, '뒷장은 왜 접어 뒀수', '어디서 본 말이다', '주머니는 남빛. 약 냄새 없음. 둘 다 그 밤을 넘기지 못함', '검험 전의감 의관 한명재');
    expect(folded).toBeGreaterThan(-1);
    expect(planted).toBeGreaterThan(folded);
    expect(margin).toBeGreaterThan(planted);
    expect(record).toBeGreaterThan(margin);
    // The doubled 冤 is asked about on the first night and answered at the last dawn.
    const [asked, answered] = order(seen, '저 글자는 왜 두 번 썼수', '그 두 번 쓴 글자는 이제 알았수');
    expect(asked).toBeGreaterThan(-1);
    expect(answered).toBeGreaterThan(asked);
    // Makssoe asks how his name looks, finds it in her first line, then on the accusation.
    const [slip, firstLine, accusation] = order(seen, '내 이름은 어떻게 생겼수', '이거하고 같네', '이거네. 이건 알아');
    expect(slip).toBeGreaterThan(-1);
    expect(firstLine).toBeGreaterThan(slip);
    expect(accusation).toBeGreaterThan(firstLine);
    // The child from the clinic bed is back on screen, and her pouch reaches the court.
    expect(seen.some((text) => text.includes('열이 내린다. 점순이 손을'))).toBe(true);
    expect(seen.some((text) => text.includes('이 주머니는 그 아이 어미 것입니다'))).toBe(true);
    expect(seen.some((text) => text.includes('본 사람 입으로 듣는 것이 옳소'))).toBe(true);
    const [claim, grip, confession] = order(seen, '왼손으로 낫을 들어 박가', '낫자루 하나 못', '제가 물었습니다. 왼손이냐');
    expect(claim).toBeGreaterThan(-1);
    expect(grip).toBeGreaterThan(claim);
    expect(confession).toBeGreaterThan(grip);
    expect(seen.join(' ')).toContain('길상이요.');
    expect(seen.join(' ')).toContain('지붕이 조금 기울었다');
    expect(seen.join(' ')).toContain('손톱 두 개요');
    expect(seen.join(' ')).not.toContain('목에 난 상처를 적은 종이 위로');
    expect(seen.join(' ')).toContain('박씨가 제 앞에서 세고');
    expect(seen.join(' ')).toContain('내가 분이 목을 졸랐습니다');
    expect(seen.join(' ')).not.toContain('시각은 비워 두고');
    expect(seen.join(' ')).toContain('길상의 정강이 상처');
    expect(seen.join(' ')).not.toContain('내가 묻지 않았음');
    expect(seen.some((text) => text.includes('의녀 송씨에게 씌운 죄는 지운다'))).toBe(true);
    const story = seen.join(' ');
    expect(story).toMatch(/세 땀 뜨고.*세 땀, 다시 뒤로.*열아흐레 삼백 환.*이백여든아홉.*장에 사흘을 나갔다/);
    expect(story).toMatch(/약고 뒤채를 열어야겠다.*어명이 내렸다.*제가 갈았어요.*박씨에게 독을 먹이고/);
    expect(story).not.toContain('장돌림한테서 여덟');
    // Writing the margin of error is attacked in court and upheld.
    expect(seen.some((text) => text.includes('틀릴 폭을 적은 기록은 쓴다'))).toBe(true);
    expect(state.isFinished).toBe(true);
    expect(state.routeVars).toMatchObject({
      order_proven: true, makssoe_alive: true, servant_beaten: false, ledger_whole: false, player_name: '서연',
    });
    expect(state.resolvedEndingId).toBe('muwon');
  }, 90000);

  it('reaches the late ending when Makssoe was hurt saving the ledger, and the ledger carries the trial', async () => {
    await start();
    const { state, seen } = await play({ ...best, c2_rescue: '장부 궤짝을 끌어낸다', c2_yeogeum: '어젯밤 어디 있었는지 다그친다' });
    // The chest path keeps a whole page that the Makssoe path never sees.
    expect(seen.some((text) => text.includes('구월 열아흐레 받음'))).toBe(true);
    // He is treated on the night of 9/24, then dies asking about the line with his name.
    expect(seen.some((text) => text.includes('그 궤짝은 무사하우'))).toBe(true);
    expect(seen.some((text) => text.includes('나 이번엔 혼자 한번'))).toBe(true);
    expect(seen.join(' ')).toMatch(/세 땀마다.*세 땀, 다시 뒤로.*등잔을 다시 밝혀.*눈이 부셔.*도원이 내민 붓/);
    expect(seen.join(' ')).toContain('막쇠를 찔러 죽인 죄');
    // Yeogeum shut her mouth, so the ledger has to stand in for her at the trial.
    expect(seen.some((text) => text.includes('셈은 하고 왔어요'))).toBe(false);
    expect(seen.some((text) => text.includes('약을 받아 간 사람은 박씨'))).toBe(true);
    expect(seen.some((text) => text.includes('문설주에 기대는 사람은 없다'))).toBe(true);
    // The judge no longer promises the coroner's name right before the verdict leaves it out.
    expect(seen.some((text) => text.includes('산 사람에 한한다'))).toBe(true);
    expect(seen.some((text) => text.includes('함께 적는다. 오작인도.'))).toBe(false);
    expect(state.routeVars).toMatchObject({ order_proven: true, makssoe_hurt: true, makssoe_alive: false, ledger_whole: true, trust_yeogeum: 0 });
    expect(state.resolvedEndingId).toBe('late_muwon');
  }, 90000);

  it('compares the rescued ledger, remembers the brush and lets Gilsang answer a different question', async () => {
    await start();
    const { state, seen } = await play({
      ...best,
      c2_rescue: '장부 궤짝을 끌어낸다',
      c4_match: '박씨 장부 한 장',
      c3_first: '곤장을 옥 밖으로 밀어 놓는다',
      c3_pouch: '아이 손에 묻은 흰 가루를 닦아 준다',
      c3_name: '다음에 혼자서도 알아볼 수 있게 써 준다',
      chisu_question: '감청이라는 말은 어디서 들었는지 묻는다',
      t5_seal: '“송 의녀가 무슨 약을 썼습니까?”',
      bun_question: '“분이 옷을 뒤졌습니까?”',
    });
    const words = seen.join(' ');
    expect(words).toContain('문도 좀');
    expect(words).toContain('지붕 얹은 데');
    expect(words).toContain('빙고에서 내게 보인 그 장부');
    expect(words).not.toContain('주문서는 그제야');
    expect(words).toContain('모르시면서');
    expect(words).toContain('주머니고 소매고 다 봤는데');
    expect(state.resolvedEndingId).toBe('late_muwon');
  }, 90000);

  it('loses the apothecary link when Makssoe is pulled out and Yeogeum was pressed', async () => {
    await start();
    const { state, seen } = await play({ ...best, c2_yeogeum: '어젯밤 어디 있었는지 다그친다' });
    // The moment she closes up is on screen in chapter 2, and her absence is on screen at the trial.
    expect(seen.some((text) => text.includes('여금이 문간에서 한 번 돌아본다'))).toBe(true);
    expect(seen.some((text) => text.includes('구월 열아흐레 받음'))).toBe(false);
    expect(seen.some((text) => text.includes('여금은 오지 않았다'))).toBe(true);
    // The verdict says in so many words which link was missing.
    expect(seen.some((text) => text.includes('약방 주인이 의관에게서 약을 받았다는 증좌가 없다'))).toBe(true);
    expect(seen.join(' ')).toContain('누이를 데려올 때까지만');
    expect(seen.join(' ')).not.toContain('어명이 내렸다');
    expect(seen.join(' ')).not.toContain('내가 분이 목을 졸랐습니다');
    expect(state.routeVars).toMatchObject({ order_proven: false, makssoe_alive: true, ledger_whole: false, trust_yeogeum: 0 });
    expect(state.resolvedEndingId).toBe('covered_ledger');
  }, 90000);

  it('has the judge vouch for her whatever was chosen, and lets the fixed hour be thrown back at her', async () => {
    await start();
    const { state, seen } = await play({ ...best, c1_accuse: '실의 출처를 조사한다', c4_time: '오늘 낮이라고 못 박는다' });
    expect(seen.some((text) => text.includes('본 사람 입으로 듣는 것이 옳소'))).toBe(true);
    expect(seen.some((text) => text.includes('얼음 속 송장을 시진까지 안다는 말은 쓰지 않는다'))).toBe(true);
    expect(seen.join(' ')).toContain('시각은 비워 두고');
    expect(state.routeVars).toMatchObject({ time_fixed: true, order_proven: true });
    expect(state.resolvedEndingId).toBe('muwon');
  }, 90000);

  it('lets the defense challenge both the date and the torn letter', async () => {
    await start();
    const { state, seen } = await play({
      ...best,
      c4_time: '오늘 낮이라고 못 박는다',
      verify_day: '윤길이 소매에 감춘 쪽지를 뒤집는다',
      match_letter: '강 포교가 내놓은 약봉을 편다',
    }, {
      verify_day: '얼음이 나간 시각을 짚는다',
      match_letter: '한명재의 답변서에 겹쳐 본다',
    });
    const [date, letter, name] = order(seen, '살아 있던 건 얼음', '글자 하나가 온전히', '내가 분이 목을');
    expect(date).toBeGreaterThan(-1);
    expect(letter).toBeGreaterThan(date);
    expect(name).toBeGreaterThan(letter);
    expect(state.resolvedEndingId).toBe('muwon');
  }, 90000);

  it('halves the verdict when the servant is handed to the rod', async () => {
    await start();
    const { state, seen } = await play({ ...best, c4_servant: '하인을 포도청에 넘긴다' });
    expect(seen.some((text) => text.includes('반 환씩 먹인 두 집 아이는 살았다'))).toBe(true);
    expect(seen.join(' ')).toMatch(/장돌림한테서 여덟.*채택되지 않았다.*박씨한테 내준 게.*한 장에 받은 자복/);
    expect(seen.join(' ')).not.toMatch(/장에 사흘을 나갔다|어명이 내렸다/);
    expect(seen.join(' ')).not.toContain('길상이요.');
    expect(seen.join(' ')).not.toContain('내가 분이 목을 졸랐습니다');
    expect(seen.join(' ')).toContain('내가 묻지 않았음');
    expect(seen.some((text) => text.includes('곤장 아래 받은 자복이라 채택되지 않았다'))).toBe(true);
    expect(seen.some((text) => text.includes('하인, 이름 모름. 왼손잡이. 곤장 열 대에 자복'))).toBe(true);
    expect(state.routeVars).toMatchObject({ servant_beaten: true, order_proven: true });
    expect(state.resolvedEndingId).toBe('half_verdict');
  }, 90000);

  it('shows the brother being released and only compares the stamps after both have been found', async () => {
    await start();
    const { state, picked, seen } = await play({
      ...best,
      c1_accuse: '실의 출처를 조사한다',
      c4_storeroom: ['짚 아래 상자', '출납부', '막쇠를 찾는다'],
    });
    expect(state.isFinished).toBe(true);
    expect(state.routeVars.c1_brother).toBe(false);
    expect(seen.some((text) => text.includes('제 손등부터 봐 준 사람은 의녀뿐이었다고'))).toBe(false);
    const release = seen.findIndex((text) => text.includes('그 사내를 놓아주시오'));
    expect(release).toBeGreaterThanOrEqual(0);
    expect(seen.findIndex((text) => text.includes('다시 데려가오'))).toBeGreaterThan(release);
    expect(picked.filter((choice) => choice.startsWith('c4_storeroom='))).toEqual([
      'c4_storeroom=짚 아래 상자',
      'c4_storeroom=출납부',
      'c4_storeroom=막쇠를 찾는다',
    ]);
    const chest = seen.findIndex((text) => text.includes('상자 뚜껑에 붉은 도장이 찍혀 있다'));
    const ledger = seen.findIndex((text) => text.includes('받은 사람 이름 대신 붉은 도장'));
    const comparison = seen.findIndex((text) => text.includes('출납부와 상자의 도장을'));
    expect(chest).toBeGreaterThanOrEqual(0);
    expect(ledger).toBeGreaterThan(chest);
    expect(comparison).toBeGreaterThan(ledger);
  }, 90000);

  it('answers a wrong exhibit with a retort and asks again, at the confrontation and at the trial', async () => {
    await start();
    const { state, picked, seen } = await play(best, {
      c3_r1: '닭 실험 기록', c3_r2: '분이의 시장', c3_r3: '닭 실험 기록',
      t2: '감청 실', t2_retry: '가짜 청심원', t3_doorway: '닭 실험 기록', t4_time: '얼음 출납부', t5_margin: '가짜 청심원',
    });
    expect(seen.some((text) => text.includes('지금은 낫 이야기요'))).toBe(true);
    expect(seen.some((text) => text.includes('누가 주문했는지는 모르지 않습니까'))).toBe(true);
    expect(picked.filter((choice) => choice.startsWith('c3_r1='))).toEqual(['c3_r1=닭 실험 기록', 'c3_r1=상처 탁본']);
    expect(picked.filter((choice) => choice.startsWith('t2_retry='))).toEqual(['t2_retry=가짜 청심원', 't2_retry=주머니 주문서']);
    expect(seen.some((text) => text.includes('덕구가 죽였다는 증좌는 부족하오'))).toBe(true);
    // Missing at the trial is noticed: the judge warns on the second miss and the clerk writes it down on the fourth.
    expect(state.routeVars.misses).toBe(5);
    expect(seen.join(' ')).toContain('시각은 비워 두고');
    expect(seen.some((text) => text.includes('지울 권한이 없다'))).toBe(true);
    expect(seen.some((text) => text.includes('의녀가 증좌를 거듭 잘못 냄'))).toBe(true);
    expect(state.resolvedEndingId).toBe('muwon');
  }, 90000);

  it('ends in silence when the officer’s deal is accepted, with the margin folded shut again', async () => {
    await start();
    const { state, seen } = await play({ ...best, c3_deal: '거래를 받아들인다' });
    expect(seen.some((text) => text.includes('주머니는 남빛. 약 냄새 없음'))).toBe(true);
    expect(seen.some((text) => text.includes('그 장을 다시 접는다'))).toBe(true);
    expect(state.routeVars).toMatchObject({ struck_deal: true });
    expect(state.resolvedEndingId).toBe('price_of_silence');
  }, 90000);

  it('fails with a recoverable game over when the brother is handed over', async () => {
    await start();
    const { state } = await play({ ...best, c1_accuse: '오라비를 포도청에 넘긴다' });
    expect(state.gameOver?.title).toBe('곤장 아래의 자백');
  }, 90000);
});
