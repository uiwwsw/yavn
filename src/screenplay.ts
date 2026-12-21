/**
 * 대본 모드: a plain-text screenplay compiled into the YAML V3 documents the engine already runs.
 *
 * The author writes prose and dialogue; this module supplies everything else — character and
 * background registration, who stands on stage for each line, scene wiring, state defaults and
 * stand-in art for any picture that does not exist yet. The output is ordinary YAML text for
 * `config.yaml`, `base.yaml` and one file per chapter, so validation, saves, the story map and
 * every renderer are the same code paths a hand-written game uses.
 *
 * The compiler is deterministic and has no side effects. The loader tells it which asset files
 * exist; anything missing becomes an inline SVG placeholder.
 */
import { dump, load } from 'js-yaml';

/** Carries a jump into a scene of another chapter across the chapter load. */
const ARRIVAL_VARIABLE = '__도착';
/** The typed name: "{이름}" in the screenplay, {{playerName}} in the compiled YAML. */
const PLAYER_NAME_TOKEN = '{이름}';
const PLAYER_NAME_VARIABLE = 'playerName';
export const SCREENPLAY_FILE_NAMES = ['story.txt', 'story.md', '대본.txt'] as const;

export type ScreenplayResult = {
  documents: Record<string, string>;
  warnings: string[];
  /** Asset paths the screenplay would use if they existed, for the loader to probe. */
  wanted: string[];
  /** What the library card shows: the same fields a hand-written launcher.yaml carries. */
  launcher: { summary?: string; thumbnail: string; tags: string[]; languages: string[] };
};

export type ScreenplayOptions = {
  /** Asset paths (relative to the game root) that exist. Missing ones get placeholders. */
  assets?: Iterable<string>;
};

type Action = Record<string, unknown>;
type Condition = Record<string, unknown>;

const IMAGE_EXT = ['svg', 'png', 'webp', 'jpg'];
const AUDIO_EXT = ['flac', 'mp3', 'ogg', 'wav', 'm4a'];
const TEMPLATES: Record<string, string> = {
  noir: 'cinematic-noir', 어둠: 'cinematic-noir', 영화: 'cinematic-noir', 'cinematic-noir': 'cinematic-noir',
  paper: 'paper-stage', 종이: 'paper-stage', 'paper-stage': 'paper-stage',
  neon: 'neon-grid', 네온: 'neon-grid', 'neon-grid': 'neon-grid',
};

/* ------------------------------------------------------------------ placeholder art */

function hashHue(text: string): number {
  let hash = 7;
  for (const char of text) hash = (hash * 31 + (char.codePointAt(0) ?? 0)) % 360;
  return hash;
}

const xml = (text: string): string =>
  text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

const dataUri = (svg: string): string => `data:image/svg+xml,${encodeURIComponent(svg)}`;
const FONT = `font-family="'Noto Sans KR','Apple SD Gothic Neo',sans-serif"`;

export function placeholderBackground(name: string, labelled = true): string {
  const hue = hashHue(name);
  return dataUri(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1600 900" width="1600" height="900">`
    + `<defs><linearGradient id="g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="hsl(${hue} 28% 20%)"/><stop offset="1" stop-color="hsl(${(hue + 30) % 360} 24% 9%)"/></linearGradient></defs>`
    + `<rect width="1600" height="900" fill="url(#g)"/>`
    + `<path d="M0 640 L1600 560 L1600 900 L0 900 Z" fill="hsl(${hue} 20% 7%)" opacity=".7"/>`
    + (labelled ? `<text x="80" y="140" ${FONT} font-size="54" font-weight="700" fill="hsl(${hue} 30% 78%)" opacity=".5">${xml(name)}</text>` : '')
    + `</svg>`,
  );
}

export function placeholderCharacter(name: string, emotion?: string): string {
  const hue = hashHue(name);
  const body = `hsl(${hue} 32% 42%)`;
  const edge = `hsl(${hue} 30% 22%)`;
  return dataUri(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 1000" width="800" height="1000">`
    + `<path d="M100 1000 Q100 640 300 610 L500 610 Q700 640 700 1000 Z" fill="${body}" stroke="${edge}" stroke-width="6"/>`
    + `<rect x="352" y="520" width="96" height="110" fill="hsl(${hue} 30% 58%)" stroke="${edge}" stroke-width="5"/>`
    + `<ellipse cx="400" cy="360" rx="150" ry="180" fill="hsl(${hue} 30% 66%)" stroke="${edge}" stroke-width="6"/>`
    + `<text x="400" y="400" text-anchor="middle" ${FONT} font-size="130" font-weight="800" fill="${edge}">${xml([...name][0] ?? '?')}</text>`
    + `<text x="400" y="820" text-anchor="middle" ${FONT} font-size="54" font-weight="700" fill="hsl(${hue} 30% 90%)">${xml(name)}</text>`
    + (emotion ? `<text x="400" y="890" text-anchor="middle" ${FONT} font-size="40" font-weight="600" fill="hsl(${hue} 30% 82%)">${xml(emotion)}</text>` : '')
    + `</svg>`,
  );
}

export function placeholderItem(name: string): string {
  const hue = hashHue(name);
  const size = name.length > 8 ? 34 : 46;
  return dataUri(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 400" width="400" height="400">`
    + `<rect x="50" y="70" width="300" height="260" rx="10" fill="hsl(${hue} 30% 90%)" stroke="hsl(${hue} 30% 24%)" stroke-width="6"/>`
    + `<text x="200" y="215" text-anchor="middle" ${FONT} font-size="${size}" font-weight="800" fill="hsl(${hue} 30% 20%)">${xml(name)}</text>`
    + `</svg>`,
  );
}

/* ------------------------------------------------------------------ source model */

type OptionNode = {
  text: string;
  /** Spot on the picture, in percent, for a 둘러보기 question. */
  at?: { x: number; y: number };
  target?: string;
  when?: string;
  requires?: string;
  lockedText?: string;
  notYet: boolean;
  body: Line[];
  line: number;
};

type Line = { text: string; indent: number; line: number };

type SceneSource = { name: string; lines: Line[] };
type ChapterSource = { title: string; scenes: SceneSource[] };

const stem = (name: string): string => name.trim().replace(/[\\/:*?"<>|]/g, '').replace(/\s+/g, '_');

function parseHeaderAndChapters(source: string, warnings: string[]) {
  const header = new Map<string, string>();
  const files = new Map<string, string>();
  const names = new Map<string, string>();
  const endings = new Map<string, string>();
  const counters = new Map<string, number>();
  const meters = new Map<string, { char?: string; max: number; note?: string }>();
  const chapters: ChapterSource[] = [];
  let chapter: ChapterSource | undefined;
  let scene: SceneSource | undefined;
  let fence: Line[] | undefined;

  source.replace(/\r\n?/g, '\n').split('\n').forEach((raw, index) => {
    const line = index + 1;
    const indent = raw.length - raw.trimStart().length;
    const text = raw.trim();
    if (fence) {
      // Keep fenced YAML verbatim, indentation included.
      fence.push({ text: raw, indent, line });
      if (text.startsWith('```')) fence = undefined;
      return;
    }
    if (text.startsWith('//')) return;
    const chapterMatch = /^#\s+(.+)$/.exec(text);
    if (chapterMatch) {
      chapter = { title: chapterMatch[1].trim(), scenes: [] };
      chapters.push(chapter);
      scene = undefined;
      return;
    }
    const sceneMatch = /^##\s+(.+)$/.exec(text);
    if (sceneMatch) {
      if (!chapter) { chapter = { title: '1장', scenes: [] }; chapters.push(chapter); }
      scene = { name: sceneMatch[1].trim(), lines: [] };
      chapter.scenes.push(scene);
      return;
    }
    if (!chapter) {
      if (!text) return;
      const pair = /^([^:：]+)[:：]\s*(.*)$/.exec(text);
      if (!pair) { warnings.push(`${line}행: 첫 장(# 제목) 앞에는 "이름: 값" 설정만 쓸 수 있습니다.`); return; }
      const key = pair[1].trim();
      const value = pair[2].trim();
      const scoped = /^(파일|인물|결말|점수|관계)\s+(.+)$/.exec(key);
      if (scoped?.[1] === '파일') files.set(scoped[2], value);
      else if (scoped?.[1] === '인물') names.set(scoped[2], value);
      else if (scoped?.[1] === '결말') endings.set(scoped[2], value);
      else if (scoped?.[1] === '점수') counters.set(scoped[2], Number(value) || 0);
      else if (scoped?.[1] === '관계') {
        // "관계 믿음: 도원, 최대 3, 시작 1" — a counter the player can watch, beside a portrait.
        const meter: { char?: string; max: number; note?: string } = { max: 5 };
        let start = 0;
        for (const part of value.split(/[,、|]/).map((entry) => entry.trim()).filter(Boolean)) {
          const max = /^최대\s*(\d+)$/.exec(part);
          const begin = /^시작\s*(-?\d+)$/.exec(part);
          const note = /^설명\s+(.+)$/.exec(part);
          if (max) meter.max = Number(max[1]);
          else if (begin) start = Number(begin[1]);
          else if (note) meter.note = note[1];
          else meter.char = part;
        }
        counters.set(scoped[2], start);
        meters.set(scoped[2], meter);
      }
      else header.set(key, value);
      return;
    }
    if (!scene) {
      if (!text) return;
      scene = { name: '시작', lines: [] };
      chapter.scenes.push(scene);
    }
    const entry = { text, indent, line };
    scene.lines.push(entry);
    if (text.startsWith('```')) { entry.text = raw; fence = scene.lines; }
  });
  return { header, files, names, endings, counters, meters, chapters };
}

/* ------------------------------------------------------------------ compiler */

export function compileScreenplay(source: string, options: ScreenplayOptions = {}): ScreenplayResult {
  const warnings: string[] = [];
  const available = new Set<string>();
  for (const path of options.assets ?? []) available.add(path.replace(/^\.?\//, '').normalize('NFC'));
  const wanted = new Set<string>();
  // "{이름}" anywhere stands for the name the reader typed at "이름 입력:".
  const normalized = source.normalize('NFC');
  let usesPlayerName = normalized.includes(PLAYER_NAME_TOKEN);
  let playerNameDefault: string | undefined;
  const { header, files, names, endings, counters, meters, chapters } = parseHeaderAndChapters(normalized.split(PLAYER_NAME_TOKEN).join(`{{${PLAYER_NAME_VARIABLE}}}`), warnings);

  if (chapters.length === 0) {
    chapters.push({ title: header.get('제목') ?? '이야기', scenes: [{ name: '시작', lines: [{ text: '아직 쓴 장면이 없습니다.', indent: 0, line: 1 }] }] });
    warnings.push('장(# 제목)이 하나도 없습니다.');
  }

  const fileStem = (name: string): string => files.get(name) ?? stem(name);
  const findAsset = (folder: string, base: string, extensions: string[]): string | undefined => {
    for (const extension of extensions) {
      const path = `assets/${folder}/${base}.${extension}`;
      wanted.add(path);
      if (available.has(path)) return path;
    }
    return undefined;
  };

  const backgrounds = new Map<string, string>();
  const backgroundId = (name: string): string => {
    if (!backgrounds.has(name)) backgrounds.set(name, findAsset('bg', fileStem(name), IMAGE_EXT) ?? placeholderBackground(name));
    return name;
  };
  const stickers = new Map<string, string>();
  const itemImage = (name: string): string => findAsset('items', fileStem(name), IMAGE_EXT) ?? placeholderItem(name);
  const stickerId = (name: string): string => {
    const id = `그림:${name}`;
    if (!stickers.has(id)) stickers.set(id, itemImage(name));
    return id;
  };

  type Character = { base: string; emotions: Map<string, string> };
  const characters = new Map<string, Character>();
  const character = (name: string): Character => {
    let found = characters.get(name);
    if (!found) {
      found = { base: findAsset('char', fileStem(name), IMAGE_EXT) ?? placeholderCharacter(name), emotions: new Map() };
      characters.set(name, found);
    }
    return found;
  };
  const characterRef = (name: string, emotion?: string): string => {
    const found = character(name);
    if (!emotion) return name;
    if (!found.emotions.has(emotion)) {
      const drawn = findAsset('char', `${fileStem(name)}-${fileStem(emotion)}`, IMAGE_EXT);
      // A missing expression falls back to the base portrait when there is one, so a half-drawn
      // cast still looks like itself; a fully undrawn character gets the expression written on it.
      found.emotions.set(emotion, drawn ?? (found.base.startsWith('data:') ? placeholderCharacter(name, emotion) : found.base));
    }
    return `${name}.${emotion}`;
  };

  const music = new Map<string, string>();
  const sounds = new Map<string, string>();
  const flags = new Set<string>();
  const inventory = new Map<string, { name: string; description: string; image: string }>();
  const usedEndings = new Set<string>();
  const protagonist = header.get('주인공');

  /* ---- conditions: "A, !B, 신뢰>=2"; a name that is a scene in this chapter means "visited". */
  const seenFlag = (chapterIndex: number, sceneName: string) => `본:${chapterIndex + 1}:${sceneName}`;
  const watchedScenes = new Set<string>();
  const compileCondition = (text: string, chapterIndex: number, sceneNames: Set<string>): Condition | undefined => {
    const parts = text.split(/[,、]/).map((part) => part.trim()).filter(Boolean);
    const leaves = parts.map((part): Condition => {
      const compare = /^(.+?)\s*(>=|<=|>|<|=)\s*(-?\d+)$/.exec(part);
      if (compare) {
        const op = { '>=': 'gte', '<=': 'lte', '>': 'gt', '<': 'lt', '=': 'eq' }[compare[2]]!;
        if (!counters.has(compare[1])) counters.set(compare[1], 0);
        return { var: compare[1], op, value: Number(compare[3]) };
      }
      const negated = part.startsWith('!');
      const name = negated ? part.slice(1).trim() : part;
      let variable = name;
      if (sceneNames.has(name)) { variable = seenFlag(chapterIndex, name); watchedScenes.add(variable); flags.add(variable); }
      else if (!inventory.has(name)) flags.add(name);
      return { var: variable, op: 'eq', value: !negated };
    });
    if (leaves.length === 0) return undefined;
    return leaves.length === 1 ? leaves[0] : { all: leaves };
  };

  const chapterFile = (index: number) => `${index}.yaml`;
  const chapterDocuments: Record<string, unknown> = {};
  // Chapters load as a whole, so a jump into a scene of another chapter carries the scene's
  // number in ARRIVAL_VARIABLE and that chapter's opening hands it on to the scene.
  const sceneChapters = new Map<string, number[]>();
  chapters.forEach((chapter, index) => chapter.scenes.forEach((scene) => sceneChapters.set(scene.name, [...(sceneChapters.get(scene.name) ?? []), index])));
  const arrivals: Array<{ chapter: number; scene: string }> = [];
  const arrivalNumber = (chapter: number, scene: string): number => {
    let index = arrivals.findIndex((entry) => entry.chapter === chapter && entry.scene === scene);
    if (index < 0) index = arrivals.push({ chapter, scene }) - 1;
    return index + 1;
  };

  chapters.forEach((chapter, chapterIndex) => {
    const sceneNames = new Set(chapter.scenes.map((scene) => scene.name));
    const scenes: Record<string, { title?: string; actions: Action[] }> = {};
    const chapterTargets = new Map<string, number>();
    chapters.forEach((other, otherIndex) => {
      chapterTargets.set(other.title, otherIndex);
      chapterTargets.set(`${otherIndex + 1}장`, otherIndex);
    });
    let generated = 0;

    const resolveTarget = (target: string, line: number): Action => {
      if (sceneNames.has(target) || scenes[target]) return { goto: target };
      const ending = /^끝(?:[:：]\s*(.+))?$/.exec(target);
      if (ending) return { ending: ending[1]?.trim() || '끝' };
      const chapterTarget = chapterTargets.get(target);
      if (chapterTarget !== undefined) return { goto: `/${chapterFile(chapterTarget)}` };
      // "2장 / 장면" names the chapter; a bare scene name works when only one other chapter has it.
      const qualified = /^(.+?)\s*\/\s*(.+)$/.exec(target);
      const crossChapter = qualified ? chapterTargets.get(qualified[1].trim()) : undefined;
      const crossScene = qualified ? qualified[2].trim() : target;
      const homes = (sceneChapters.get(crossScene) ?? []).filter((index) => index !== chapterIndex);
      const home = crossChapter ?? (homes.length === 1 ? homes[0] : undefined);
      if (home !== undefined && chapters[home].scenes.some((scene) => scene.name === crossScene)) {
        if (home === chapterIndex) return { goto: crossScene };
        const number = arrivalNumber(home, crossScene);
        const bridge = `__출발_${number}`;
        scenes[bridge] ??= { actions: [{ set: { [ARRIVAL_VARIABLE]: number } }, { goto: `/${chapterFile(home)}` }] };
        return { goto: bridge };
      }
      if (homes.length > 1) warnings.push(`${line}행: "${target}" 장면이 여러 장에 있습니다. "2장 / ${target}"처럼 장을 함께 적어 주세요.`);
      else warnings.push(`${line}행: "${target}"(이)라는 장면이 이 장에 없습니다.`);
      return { goto: target };
    };

    const afterScene = (sceneIndex: number): Action => {
      const next = chapter.scenes[sceneIndex + 1];
      if (next) return { goto: next.name };
      if (chapterIndex + 1 < chapters.length) return { goto: `/${chapterFile(chapterIndex + 1)}` };
      return { ending: '끝' };
    };

    /** Compile a run of lines into one scene; choices split the rest into continuation scenes. */
    const compileBlock = (id: string, title: string | undefined, lines: Line[], fallthrough: Action, markSeen?: string) => {
      const actions: Action[] = [];
      scenes[id] = title ? { title, actions } : { actions };
      if (markSeen) actions.push({ set: { [markSeen]: true } });

      // Stage bookkeeping restarts in every scene, because a goto can arrive from anywhere.
      const slots: Record<'left' | 'center' | 'right', string | undefined> = { left: undefined, center: undefined, right: undefined };
      let cast: string[] = [];
      let thread: string | undefined;
      let openSticker: string | undefined;
      let lastSay: Record<string, unknown> | undefined;
      let ended = false;

      const closeSticker = () => {
        if (openSticker) { actions.push({ clearSticker: { id: openSticker, leave: 'fadeOut' } }); openSticker = undefined; }
      };
      const stage = (name: string, emotion?: string) => {
        const ref = characterRef(name, emotion);
        const where = (Object.keys(slots) as Array<keyof typeof slots>).find((position) => slots[position] === name);
        if (!where) {
          const order: Array<keyof typeof slots> = name === protagonist ? ['left', 'center', 'right'] : ['right', 'left', 'center'];
          const position = order.find((candidate) => !slots[candidate])
            ?? order.find((candidate) => !cast.includes(slots[candidate]!))
            ?? order[0];
          slots[position] = name;
          actions.push({ char: { id: name, position } });
        }
        cast = [name, ...cast.filter((other) => other !== name)].slice(0, 2);
        return ref;
      };
      let pendingVoice: string | undefined;
      const say = (fields: Record<string, unknown>) => {
        if (pendingVoice) { fields.voice = pendingVoice; pendingVoice = undefined; }
        lastSay = fields;
        actions.push({ say: fields });
      };

      for (let index = 0; index < lines.length; index += 1) {
        const { text, line } = lines[index];
        if (!text) { closeSticker(); continue; }

        // Fenced YAML: actions passed through untouched for anything the plain format lacks.
        if (text.trimStart().startsWith('```')) {
          const body: string[] = [];
          index += 1;
          while (index < lines.length && !lines[index].text.trimStart().startsWith('```')) { body.push(lines[index].text); index += 1; }
          const margin = Math.min(...body.filter((entry) => entry.trim()).map((entry) => entry.length - entry.trimStart().length));
          try {
            const parsed = load(body.map((entry) => entry.slice(Number.isFinite(margin) ? margin : 0)).join('\n'));
            if (Array.isArray(parsed)) actions.push(...(parsed as Action[]));
            else warnings.push(`${line}행: yaml 블록은 "- 액션" 목록이어야 합니다.`);
          } catch (error) {
            warnings.push(`${line}행: yaml 블록을 읽지 못했습니다. ${(error as Error).message.split('\n')[0]}`);
          }
          continue;
        }

        const background = /^\[(.+)\]$/.exec(text);
        if (background) {
          closeSticker();
          const [place, ...caption] = background[1].split('·').map((part) => part.trim());
          const bg: Record<string, unknown> = { id: backgroundId(place), transition: 'dissolve', duration: 500 };
          if (caption.length > 0) bg.place = `${caption.join(' · ')} · ${place}`;
          actions.push({ bg });
          cast = [];
          thread = undefined;
          continue;
        }

        const card = /^==\s*(.+?)\s*==$/.exec(text);
        if (card) { closeSticker(); say({ channel: 'card', with: [], text: card[1].replace(/\s*\/\s*/g, '\n') }); continue; }

        const button = /^>>\s*(.+)$/.exec(text);
        if (button) {
          if (lastSay) lastSay.continueLabel = button[1];
          else warnings.push(`${line}행: ">> ${button[1]}" 앞에 붙일 문장이 없습니다.`);
          continue;
        }

        const record = /^>\s*(.+)$/.exec(text);
        if (record) { say({ channel: 'record', with: [], text: record[1] }); continue; }

        const directive = /^(음악|소리|음성|그림|기억|표시|지움|점수|잠깐)[:：]\s*(.*)$/.exec(text);
        if (directive) {
          const [, kind, value] = directive;
          if (kind === '음악') {
            if (!value || value === '끔' || value === '없음') actions.push({ music: null });
            else {
              const path = findAsset('music', fileStem(value), AUDIO_EXT);
              if (path) { music.set(value, path); actions.push({ music: value }); }
            }
          } else if (kind === '음성') {
            // The clip is spoken with the next line and cut off when the reader moves on.
            const path = findAsset('voice', fileStem(value), AUDIO_EXT);
            if (path) { sounds.set(`음성:${value}`, path); pendingVoice = `음성:${value}`; }
          } else if (kind === '소리') {
            const path = findAsset('sfx', fileStem(value), AUDIO_EXT);
            if (path) { sounds.set(value, path); actions.push({ sound: value }); }
          } else if (kind === '그림') {
            closeSticker();
            openSticker = `s${line}`;
            actions.push({ sticker: { id: openSticker, image: stickerId(value), x: 50, y: 34, width: 'clamp(160px, 26%, 340px)', enter: 'fadeIn' } });
          } else if (kind === '기억') {
            const [name, ...description] = value.split('|').map((part) => part.trim());
            // A memory rarely has its own picture: use the shared "기억" image when there is one.
            const image = findAsset('items', fileStem(name), IMAGE_EXT) ?? findAsset('items', fileStem('기억'), IMAGE_EXT) ?? placeholderItem(name);
            if (!inventory.has(name)) inventory.set(name, { name, description: description.join(' | ') || name, image });
            flags.delete(name);
            actions.push({ get: name });
          } else if (kind === '표시' || kind === '지움') {
            const update: Record<string, boolean> = {};
            for (const name of value.split(/[,、]/).map((part) => part.trim()).filter(Boolean)) {
              const variable = sceneNames.has(name) ? seenFlag(chapterIndex, name) : name;
              flags.add(variable);
              if (sceneNames.has(name)) watchedScenes.add(variable);
              update[variable] = kind === '표시';
            }
            actions.push({ set: update });
          } else if (kind === '점수') {
            const change = /^(.+?)\s*([+-]\s*\d+)$/.exec(value);
            if (change) {
              if (!counters.has(change[1])) counters.set(change[1], 0);
              actions.push({ add: { [change[1]]: Number(change[2].replace(/\s/g, '')) } });
            } else warnings.push(`${line}행: 점수는 "점수: 이름 +1"처럼 씁니다.`);
          } else if (kind === '잠깐') {
            actions.push({ wait: Math.round((Number(value) || 0.5) * 1000) });
          }
          continue;
        }

        const nameInput = /^이름\s*입력[:：]\s*(.+)$/.exec(text);
        if (nameInput) {
          const [prompt, fallback] = nameInput[1].split('|').map((part) => part.trim());
          if (fallback) playerNameDefault = fallback.slice(0, 40);
          usesPlayerName = true;
          actions.push({ input: { prompt: prompt || '이름을 적어 주세요.', saveAs: PLAYER_NAME_VARIABLE, maxLength: 12, ...(fallback ? { defaultValue: fallback.slice(0, 40) } : {}) } });
          continue;
        }

        const jump = /^(?:→|->)\s*(.+)$/.exec(text);
        if (jump) { closeSticker(); actions.push(resolveTarget(jump[1].trim(), line)); ended = true; break; }
        const finish = /^끝(?:[:：]\s*(.+))?$/.exec(text);
        if (finish) { closeSticker(); actions.push({ ending: finish[1]?.trim() || '끝' }); ended = true; break; }

        const question = /^\?\s*(.+)$/.exec(text);
        if (question) {
          closeSticker();
          const explore = /^(.*?)\s*\(둘러보기\)$/.exec(question[1]);
          const timed = /^(.*?)\s*\((\d+)초\)$/.exec(explore ? explore[1] : question[1]);
          const prompt = timed ? timed[1] : explore ? explore[1] : question[1];
          const optionNodes: OptionNode[] = [];
          const questionIndent = lines[index].indent;
          index += 1;
          while (index < lines.length) {
            const candidate = lines[index];
            if (!candidate.text) {
              // A blank line ends the choice unless what follows still belongs to it.
              const next = lines.slice(index + 1).find((entry) => entry.text);
              if (!next || !(next.indent > questionIndent || (/^[-–]\s/.test(next.text) && next.indent <= questionIndent + 1))) break;
              if (optionNodes.length > 0 && next.indent > questionIndent) optionNodes[optionNodes.length - 1].body.push(candidate);
              index += 1;
              continue;
            }
            const option = /^[-–]\s+(.+)$/.exec(candidate.text);
            if (option && candidate.indent <= questionIndent + 1) {
              let label = option[1];
              let target: string | undefined;
              const arrow = /^(.*?)\s*(?:→|->)\s*(.+)$/.exec(label);
              if (arrow) { label = arrow[1]; target = arrow[2].trim(); }
              const spot = /^(.*?)\s*@\s*(\d{1,3})\s*,\s*(\d{1,3})$/.exec(label);
              let at: OptionNode['at'];
              if (spot) { label = spot[1]; at = { x: Math.min(100, Number(spot[2])), y: Math.min(100, Number(spot[3])) }; }
              const node: OptionNode = { text: label, target, notYet: false, body: [], line: candidate.line, ...(at ? { at } : {}) };
              const bracket = /^(.*?)\s*\[(.+)\]$/.exec(label);
              if (bracket) {
                node.text = bracket[1];
                for (const clause of bracket[2].split(';').map((part) => part.trim())) {
                  const keyed = /^(필요|조건|아직)(?:[:：]\s*(.*))?$/.exec(clause);
                  if (!keyed) { node.when = clause; continue; }
                  if (keyed[1] === '아직') { if (keyed[2]) node.when = keyed[2].split(',').map((part) => `!${part.trim()}`).join(', '); else node.notYet = true; }
                  else if (keyed[1] === '조건') node.when = keyed[2];
                  else { const [needs, locked] = (keyed[2] ?? '').split('|').map((part) => part.trim()); node.requires = needs; node.lockedText = locked; }
                }
              }
              optionNodes.push(node);
              index += 1;
              continue;
            }
            if (candidate.indent > questionIndent && optionNodes.length > 0) { optionNodes[optionNodes.length - 1].body.push(candidate); index += 1; continue; }
            break;
          }
          const rest = lines.slice(index);
          const hasRest = rest.some((entry) => entry.text);
          generated += 1;
          const continuationId = `${id}~${generated}`;
          const continuation: Action = hasRest ? { goto: continuationId } : fallthrough;
          const options = optionNodes.map((node) => {
            const option: Record<string, unknown> = { text: node.text, ...(explore && node.at ? { at: node.at } : {}) };
            const targetAction = node.target ? resolveTarget(node.target, node.line) : continuation;
            if (node.notYet && node.target && sceneNames.has(node.target)) {
              const variable = seenFlag(chapterIndex, node.target);
              watchedScenes.add(variable); flags.add(variable);
              option.when = { var: variable, op: 'eq', value: false };
            }
            if (node.when) option.when = compileCondition(node.when, chapterIndex, sceneNames);
            if (node.requires) {
              option.requires = compileCondition(node.requires, chapterIndex, sceneNames);
              option.lockedText = (node.lockedText || '아직 고를 수 없다.').slice(0, 60);
            }
            if (node.body.some((entry) => entry.text)) {
              generated += 1;
              const bodyId = `${id}~${generated}`;
              compileBlock(bodyId, undefined, node.body, targetAction);
              option.goto = bodyId;
            } else if ('goto' in targetAction) option.goto = targetAction.goto;
            else {
              // An option cannot carry an ending itself; give it a one-line scene that does.
              generated += 1;
              const endId = `${id}~${generated}`;
              scenes[endId] = { actions: [targetAction] };
              option.goto = endId;
            }
            return option;
          });
          if (options.length === 0) { warnings.push(`${line}행: 선택지에 고를 것("- ...")이 없습니다.`); index -= 1; continue; }
          const choice: Record<string, unknown> = { key: `${chapterIndex + 1}:${id}:${line}`, prompt, with: cast, options };
          if (explore) {
            choice.presentation = 'explore';
            // Spots the writer left out are spread along the middle of the picture.
            const unplaced = options.filter((option) => !option.at);
            unplaced.forEach((option, order) => { option.at = { x: Math.round(((order + 1) * 100) / (unplaced.length + 1)), y: 55 }; });
          }
          if (timed) { choice.timeoutMs = Math.min(60, Math.max(1, Number(timed[2]))) * 1000; choice.timeoutOptionIndex = 0; }
          actions.push({ choice });
          if (hasRest) compileBlock(continuationId, undefined, rest, fallthrough);
          ended = true;
          break;
        }

        // A leading backslash keeps a line as narration even when it looks like "이름: 대사".
        if (text.startsWith('\\')) { say({ channel: 'narration', with: cast, text: text.slice(1).trim() }); continue; }

        const thought = /^\((.+)\)$/.exec(text);
        if (thought) { say({ channel: 'thought', with: [], text: thought[1] }); continue; }

        const message = /^@\s*([^:：]+)[:：]\s*(.+)$/.exec(text);
        if (message) {
          const sender = message[1].trim();
          const mine = sender === '나' || sender === protagonist;
          if (!mine) thread = sender;
          say({ channel: 'message', thread: thread ?? sender, side: mine ? 'me' : 'them', speakerName: mine ? (protagonist ?? '나') : sender, text: message[2] });
          continue;
        }

        const dialogue = /^([^\s:：()（）][^:：()（）]{0,19}?)(?:\s*[(（]([^)）]+)[)）])?\s*[:：]\s*(.+)$/.exec(text);
        if (dialogue && !/[.!?,。…]/.test(dialogue[1]) && !/^\d/.test(dialogue[1]) && [...dialogue[1].trim()].length <= 12) {
          const name = dialogue[1].trim();
          const previous = cast.filter((other) => other !== name);
          const ref = stage(name, dialogue[2]?.trim());
          say({ char: ref, with: previous.slice(0, 1), text: dialogue[3] });
          continue;
        }

        say({ channel: 'narration', with: cast, text });
      }

      if (!ended) { closeSticker(); actions.push(fallthrough); }
    };

    chapter.scenes.forEach((scene, sceneIndex) => {
      compileBlock(scene.name, scene.name === '시작' ? undefined : scene.name, scene.lines, afterScene(sceneIndex), seenFlag(chapterIndex, scene.name));
    });
    chapterDocuments[chapterFile(chapterIndex)] = { chapterTitle: chapter.title, script: [{ scene: chapter.scenes[0].name }], scenes };
  });

  // Drop the "visited" marks nobody reads, so state holds only what the story uses.
  for (const document of Object.values(chapterDocuments) as Array<{ scenes: Record<string, { actions: Action[] }> }>) {
    for (const scene of Object.values(document.scenes)) {
      const first = scene.actions[0];
      const set = first && 'set' in first ? (first.set as Record<string, unknown>) : undefined;
      const key = set ? Object.keys(set)[0] : undefined;
      if (key?.startsWith('본:') && !watchedScenes.has(key)) scene.actions.shift();
    }
  }

  // Arrivals from other chapters: the chapter's opening scene first checks where the reader was headed.
  if (arrivals.length > 0) {
    counters.set(ARRIVAL_VARIABLE, 0);
    arrivals.forEach(({ chapter, scene }, index) => {
      const document = chapterDocuments[chapterFile(chapter)] as { script: Array<{ scene: string }>; scenes: Record<string, { actions: Action[] }> };
      document.scenes[`__도착_${index + 1}`] = { actions: [{ set: { [ARRIVAL_VARIABLE]: 0 } }, { goto: scene }] };
    });
    chapters.forEach((_, chapterIndex) => {
      const cases = arrivals.flatMap(({ chapter }, index) => (chapter === chapterIndex
        ? [{ when: { var: ARRIVAL_VARIABLE, op: 'eq', value: index + 1 }, goto: `__도착_${index + 1}` }]
        : []));
      if (cases.length === 0) return;
      const document = chapterDocuments[chapterFile(chapterIndex)] as { script: Array<{ scene: string }>; scenes: Record<string, { actions: Action[] }> };
      document.scenes[document.script[0].scene].actions.unshift({ branch: { cases } });
    });
  }

  // Endings are whatever the compiled scenes actually reach.
  for (const document of Object.values(chapterDocuments) as Array<{ scenes: Record<string, { actions: Action[] }> }>) {
    for (const scene of Object.values(document.scenes)) for (const action of scene.actions) if (typeof action.ending === 'string') usedEndings.add(action.ending);
  }

  // A meter's portrait must be a registered character, even one who never speaks on stage.
  for (const meter of meters.values()) if (meter.char) character(meter.char);

  /* ---- base.yaml */
  const characterEntries: Record<string, unknown> = {};
  for (const [name, entry] of characters) {
    characterEntries[name] = {
      name: names.get(name) ?? name,
      placement: 'prompt-top',
      base: entry.base,
      facing: 'front',
      defaultFraming: 'portrait',
      framings: { portrait: { scale: 1, cropBottom: 0.3 }, full: { scale: 1 } },
      ...(entry.emotions.size > 0 ? { emotions: Object.fromEntries(entry.emotions) } : {}),
    };
  }
  const state: Record<string, unknown> = {};
  for (const flag of flags) if (!inventory.has(flag)) state[flag] = false;
  for (const [name, start] of counters) state[name] = start;
  if (usesPlayerName) state[PLAYER_NAME_VARIABLE] = playerNameDefault ?? (header.get('주인공')?.includes('{{') ? undefined : header.get('주인공')) ?? '나';
  const title = header.get('제목') ?? chapters[0].title;
  const titleImage = findAsset('bg', files.get('표지') ?? 'title', IMAGE_EXT) ?? placeholderBackground(title, false);
  const base: Record<string, unknown> = {
    assets: {
      backgrounds: { ...Object.fromEntries(backgrounds), ...Object.fromEntries(stickers) },
      backgroundLabels: { ...Object.fromEntries([...backgrounds.keys()].map((name) => [name, name])), ...Object.fromEntries([...stickers.keys()].map((name) => [name, false])) },
      characters: characterEntries,
      ...(music.size > 0 ? { music: Object.fromEntries(music) } : {}),
      ...(sounds.size > 0 ? { sfx: Object.fromEntries(sounds) } : {}),
    },
    ...(Object.keys(state).length > 0 ? { state } : {}),
    ...(inventory.size > 0
      ? { inventory: Object.fromEntries([...inventory].map(([id, item], order) => [id, { ...item, category: header.get('수첩 이름') ?? '기억', order: (order + 1) * 10 }])) }
      : {}),
  };

  /* ---- config.yaml */
  const endingEntries: Record<string, unknown> = {};
  for (const id of new Set([...endings.keys(), ...usedEndings])) {
    endingEntries[id] = { title: id, message: endings.get(id) || (id === '끝' ? '이야기가 끝났습니다.' : id) };
  }
  if (Object.keys(endingEntries).length === 0) endingEntries['끝'] = { title: '끝', message: '이야기가 끝났습니다.' };
  const template = TEMPLATES[(header.get('분위기') ?? 'noir').toLowerCase()];
  if (!template) warnings.push(`분위기 "${header.get('분위기')}"는 noir, paper, neon 중 하나여야 합니다.`);
  const config: Record<string, unknown> = {
    title,
    ...(header.get('시점') ? { pov: header.get('시점') } : {}),
    ...(header.get('작가') ? { author: { name: header.get('작가') } } : {}),
    version: header.get('버전') ?? '1.0.0',
    textSpeed: 30,
    autoSave: true,
    clickToInstant: true,
    sceneLabels: 'intro',
    chapters: chapters.length,
    ui: { template: template ?? 'cinematic-noir' },
    ...(header.get('내용 안내') ? { legalNotices: [{ id: 'content-warning', title: '내용 안내', text: header.get('내용 안내') }] } : {}),
    startScreen: {
      enabled: true,
      image: titleImage,
      showTitle: true,
      startButtonText: header.get('시작 버튼') ?? '시작',
      buttonPosition: 'bottom-left',
      ...(header.get('소개') ? { subtitle: header.get('소개')!.slice(0, 300) } : {}),
      ...(header.get('머리말') ? { eyebrow: header.get('머리말')!.slice(0, 120) } : {}),
      ...(header.get('한 줄') ? { tagline: header.get('한 줄')!.slice(0, 60) } : {}),
      // 주인공 already names the lead character; 시점 is the line that says who the player is.
      ...(header.get('시점') && !header.get('시점')!.includes('{{') ? { lead: { label: header.get('시점')!.slice(0, 60) } } : {}),
    },
    endings: endingEntries,
    defaultEnding: Object.keys(endingEntries)[0],
    ...(meters.size > 0
      ? { meters: Object.fromEntries([...meters].map(([id, meter]) => [id, { name: id, ...(meter.char ? { char: meter.char } : {}), max: meter.max, ...(meter.note ? { note: meter.note } : {}) }])) }
      : {}),
  };

  const documents: Record<string, string> = {
    'config.yaml': dump(config, { lineWidth: -1, noRefs: true }),
    'base.yaml': dump(base, { lineWidth: -1, noRefs: true }),
  };
  for (const [path, document] of Object.entries(chapterDocuments)) documents[path] = dump(document, { lineWidth: -1, noRefs: true });
  const list = (value: string | undefined): string[] => (value ?? '').split(/[,、]/).map((part) => part.trim()).filter(Boolean);
  const launcher = {
    ...(header.get('요약') ?? header.get('소개') ? { summary: header.get('요약') ?? header.get('소개') } : {}),
    thumbnail: titleImage,
    tags: list(header.get('태그')),
    languages: list(header.get('언어')).length > 0 ? list(header.get('언어')) : ['ko'],
  };
  return { documents, warnings, wanted: [...wanted], launcher };
}

