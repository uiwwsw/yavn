import { readdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { completeBackgroundTransition, handleAdvance, loadGameFromUrl, setScenePresentationPaused, setSkipReadActive, submitChoiceOption } from './engine';
import { parseBaseYaml, parseChapterYaml, parseConfigYaml, resolveChapterGame } from './parser';
import { compileScreenplay } from './screenplay';
import { useVNStore } from './store';

// 대본 모드: a plain-text screenplay must compile into YAML the production schema accepts, and
// the shipped example (막차 1장 as a screenplay) must play line for line like the hand-written
// YAML chapter it was transcribed from.
const root = fileURLToPath(new URL('../', import.meta.url));
const story = readFileSync(`${root}examples/screenplay/story.txt`, 'utf8');
const makcha = `${root}public/game-list/makcha/`;
const makchaAssets = ['bg', 'char', 'items', 'music', 'sfx'].flatMap((folder) => readdirSync(`${makcha}assets/${folder}`).map((name) => `assets/${folder}/${name}`));

const resolveAll = (documents: Record<string, string>) => {
  const config = parseConfigYaml(documents['config.yaml'], 'config.yaml');
  const base = parseBaseYaml(documents['base.yaml'], 'base.yaml');
  expect(config.error?.message).toBeUndefined();
  expect(base.error?.message).toBeUndefined();
  for (const [path, text] of Object.entries(documents)) {
    if (!/^\d+\.yaml$/.test(path)) continue;
    const chapter = parseChapterYaml(text, path);
    expect(chapter.error?.message, path).toBeUndefined();
    expect(resolveChapterGame({ config: config.data!, bases: [base.data!], chapter: chapter.data! }).error?.message, path).toBeUndefined();
  }
};

describe('screenplay compiler', () => {
  it('turns the example into documents the production schema accepts, with no warnings', () => {
    const compiled = compileScreenplay(story, { assets: makchaAssets });
    expect(compiled.warnings).toEqual([]);
    resolveAll(compiled.documents);
    expect(compiled.documents['base.yaml']).toContain('assets/char/jio.svg');
    expect(compiled.documents['base.yaml']).not.toContain('data:image');
  });

  it('draws stand-in art for everything when no asset exists', () => {
    const compiled = compileScreenplay(story);
    resolveAll(compiled.documents);
    expect(compiled.documents['base.yaml']).toContain('data:image/svg+xml');
    expect(compiled.documents['base.yaml']).not.toContain('assets/char/');
    // Music and sounds that do not exist are simply left out.
    expect(compiled.documents['0.yaml']).not.toContain('music: rail');
    expect(compiled.wanted).toContain('assets/char/jio.svg');
  });

  it('needs nothing but lines of dialogue', () => {
    const compiled = compileScreenplay('# 첫 장\n민지: 안녕.\n(누구지.)\n수호: 오랜만이야.\n? 뭐라고 할까\n- 반갑다고 한다\n  민지: 반가워.\n- 모른 척한다\n수호(웃음): 그래.\n');
    expect(compiled.warnings).toEqual([]);
    resolveAll(compiled.documents);
  });

  it('compiles every documented form: conditions, counters, cards, messages, pauses and raw YAML', () => {
    const compiled = compileScreenplay([
      '제목: 시험', '분위기: paper', '점수 신뢰: 2', '결말 헤어짐: 둘은 헤어졌다.',
      '# 1장', '## 방', '[방 · 밤]', '== 첫날 / 밤 ==', '민지: 왔어?', '\\민지: 이건 지문이다.', '> 문에 쪽지가 붙어 있다.',
      '@수호: 어디야', '@나: 집', '기억: 쪽지 | 문에 붙어 있던 것', '표시: 문을 봤다', '지움: 문을 봤다', '점수: 신뢰 -1', '잠깐: 1.5',
      '```yaml', '- wait: 300', '```', '그림: 쪽지', '민지(놀람): 뭐야.', '>> 쪽지를 뗀다', '',
      '? 어떻게 할까 (5초)', '- 읽는다 [조건: 쪽지, !문을 봤다]', '  민지: 읽어 볼게.', '- 나간다 [필요: 신뢰>=1 | 아직 믿지 못한다.] → 2장', '- 그만둔다', '  끝: 헤어짐',
      '# 2장', '수호: 왔구나.',
    ].join('\n'));
    expect(compiled.warnings).toEqual([]);
    resolveAll(compiled.documents);
    const chapter = compiled.documents['0.yaml'];
    for (const piece of ['channel: card', 'channel: record', 'channel: message', 'get: 쪽지', 'wait: 1500', 'wait: 300', 'continueLabel: 쪽지를 뗀다',
      'timeoutMs: 5000', 'lockedText: 아직 믿지 못한다.', 'goto: /1.yaml', 'ending: 헤어짐', 'text: \'민지: 이건 지문이다.\'']) expect(chapter, piece).toContain(piece);
    expect(compiled.documents['config.yaml']).toContain('template: paper-stage');
    expect(compiled.documents['base.yaml']).toMatch(/신뢰: 2/);
  });

  it('reports a jump to a scene that does not exist', () => {
    expect(compileScreenplay('# 장\n## 가\n민지: 가자.\n→ 없는곳\n').warnings.join()).toContain('없는곳');
  });
});

describe('screenplay syntax additions', () => {
  const two = [
    '제목: 두 장',
    '',
    '# 첫째 장',
    '## 시작',
    '이름 입력: 네 이름은? | 하루',
    '서연: {이름}, 어디로 갈래?',
    '? 어디부터 볼까 (둘러보기)',
    '- 창문 @ 20,40 → 창가',
    '- 문 → 2장 / 뒷문',
    '- 서랍 → 다락',
    '## 창가',
    '창밖이 어둡다.',
    '',
    '# 둘째 장',
    '## 정문',
    '정문이다.',
    '## 뒷문',
    '뒷문이다.',
    '## 다락',
    '다락이다.',
  ].join('\n');

  it('compiles explore spots, a name input and jumps into scenes of another chapter', () => {
    const compiled = compileScreenplay(two);
    expect(compiled.warnings).toEqual([]);
    resolveAll(compiled.documents);
    const first = compiled.documents['0.yaml'];
    expect(first).toContain('presentation: explore');
    expect(first).toMatch(/x: 20\s+'y': 40/);
    expect(first).toContain('saveAs: playerName');
    expect(first).toContain('{{playerName}}');
    expect(first).toContain('goto: /1.yaml');
    expect(compiled.documents['base.yaml']).toContain('playerName: 하루');
    const second = compiled.documents['1.yaml'];
    expect(second).toContain('branch:');
    expect(second).toContain('goto: 뒷문');
    expect(second).toContain('goto: 다락');
  });

  it('speaks a voice clip with the next line', () => {
    const compiled = compileScreenplay('# 장\n## 가\n음성: s01\n서연: 안녕.\n서연: 둘째 줄.\n', { assets: ['assets/voice/s01.mp3'] });
    expect(compiled.warnings).toEqual([]);
    resolveAll(compiled.documents);
    expect(compiled.documents['0.yaml'].match(/voice: 음성:s01/g)).toHaveLength(1);
    expect(compiled.documents['base.yaml']).toContain('assets/voice/s01.mp3');
  });

  it('asks for the chapter when a scene name is in more than one other chapter', () => {
    const compiled = compileScreenplay(['# 가', '## 하나', '→ 둘', '# 나', '## 둘', '끝', '# 다', '## 둘', '끝'].join('\n'));
    expect(compiled.warnings.join(' ')).toContain('여러 장');
  });
});

describe('screenplay playback', () => {
  let unsubscribe = () => {};
  const serve = (pathname: string): string | undefined => {
    try {
      if (pathname.startsWith('/script/')) {
        const rest = decodeURIComponent(pathname.slice('/script/'.length));
        if (rest === 'story.txt') return story;
        if (rest.startsWith('assets/')) return readFileSync(`${makcha}${rest}`, 'utf8');
        return undefined;
      }
      const source = readFileSync(`${root}public${pathname}`, 'utf8');
      return source;
    } catch {
      return undefined;
    }
  };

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
      const body = serve(new URL(url).pathname);
      return new Response(body ?? '', { status: body === undefined ? 404 : 200 });
    }));
    setScenePresentationPaused(false);
    // There is no renderer here, so stand in for it: report each background as painted.
    unsubscribe = useVNStore.subscribe((state, previous) => {
      const revision = state.backgroundPresentation.revision;
      if (revision !== previous.backgroundPresentation.revision) setTimeout(() => completeBackgroundTransition(revision), 0);
    });
  });

  afterEach(() => {
    unsubscribe();
    setSkipReadActive(false);
    vi.clearAllTimers();
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  // Picks by option text in order; stops at an ending, a game over or the chapter's last line.
  const LAST_LINE = '00시 47분까지 55분. 이번엔 검표 시간까지 기다리지 않는다.';
  async function play(url: string, picks: string[]) {
    void loadGameFromUrl(url);
    await vi.advanceTimersByTimeAsync(3000);
    const seen: string[] = [];
    const queue = [...picks];
    for (let step = 0; step < 1500; step += 1) {
      const state = useVNStore.getState();
      if (state.error) throw new Error(`engine error: ${state.error.message}`);
      if (state.isFinished || state.gameOver) break;
      if (state.dialog.fullText && seen[seen.length - 1] !== state.dialog.fullText) seen.push(state.dialog.fullText);
      if (state.dialog.fullText === LAST_LINE && !state.dialog.typing) { if (url.includes('/script/')) { handleAdvance(true); await vi.advanceTimersByTimeAsync(400); } break; }
      if (state.choiceGate.active && !state.busy) {
        const wanted = queue.shift();
        const index = state.choiceGate.options.findIndex((option) => option.text === wanted);
        if (index < 0) throw new Error(`"${wanted}" not offered: ${state.choiceGate.options.map((option) => option.text).join(' | ')}`);
        submitChoiceOption(index, true);
      } else handleAdvance(true);
      await vi.advanceTimersByTimeAsync(400);
    }
    return { seen, state: useVNStore.getState() };
  }

  const round = ['3호차 창가, 넥타이 맨 남자', '카페칸', '4호차 11석, 보따리 든 할머니', '4호차 13석, 휴대폰 든 아이', '강릉 가기 전에 다시 오겠다고 한다',
    '4호차 12석, 창가의 노인', '받는다', '승무원실로 돌아간다', '담요를 들고 간다'];

  it('plays 막차 1장 from the screenplay with the same lines as the YAML chapter', async () => {
    const picks = [...round, '문이 닫히기를 기다린다', '다른 손님이 산 두 잔 중 하나가 12석에 갔다'];
    const original = await play('http://test/game-list/makcha/', ['굴러온 종이컵 옆에 적힌 숫자', ...picks]);
    const scripted = await play('http://test/script/', picks);
    expect(scripted.seen.length).toBeGreaterThan(90);
    // Full-screen cards advance on their own in the YAML chapter and on a click in the screenplay,
    // so they are compared by presence only; every other line must match in order.
    const lines = (seen: string[]) => seen.filter((text) => !/^(00:47\n4호차|55분 전\n23:52 · 원주|손바닥 밑에서\n무언가 멈췄다\.)$/.test(text));
    expect(lines(scripted.seen)).toEqual(lines(original.seen));
    expect(scripted.state.resolvedEndingId).toBe('다음 밤으로');
    expect(scripted.state.routeVars).toMatchObject({ 형광등: 6, '사탕을 받았다': true });
  }, 60000);

  it('reaches the same early ending', async () => {
    const scripted = await play('http://test/script/', [...round, '내린다']);
    expect(scripted.state.resolvedEndingId).toBe('내린 사람');
  }, 60000);

  it('keeps the exit locked until the passenger and witness are checked', async () => {
    void loadGameFromUrl('http://test/script/');
    await vi.advanceTimersByTimeAsync(3000);
    for (let step = 0; step < 200 && !useVNStore.getState().choiceGate.active; step += 1) { handleAdvance(true); await vi.advanceTimersByTimeAsync(400); }
    const gate = useVNStore.getState().choiceGate;
    expect(useVNStore.getState().error?.message).toBeUndefined();
    expect(gate.options.map((option) => option.text)).toContain('승무원실로 돌아간다');
    expect(gate.lockedOptionIndexes).toEqual([5]);
  }, 60000);
});
