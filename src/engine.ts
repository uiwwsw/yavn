import { parseGameRoute } from './gameRoute';
import { buildStoryChapter, isMapStop, storyNodeId, storyEdgeId, type StoryMapData, type StoryMapNode } from './storyMap';
import { PresentationClock } from './presentationClock';
import { collectStartSceneAssets, mapStartSceneAssets } from './startScene';
import { CINEMATIC_SOUNDS } from './cinematicAudio';
import { backgroundId, normalizeAttack, normalizeBackground } from './cinematic';
import { captionContext, followingPlace, resolveSceneLabel } from './sceneLabels';
import type JSZip from 'jszip';
import { beginStickerLeave } from './assetTransition';
import { resolveDeclaredChapterNumbers } from './chapterDiscovery';
import { normalizeCharacterEnter } from './characterEntrance';
import { resolveCharacterFraming } from './characterFraming';
import { CHARACTER_MOTIONS, clampMotionRepeat, resolveMotionDuration, type CharacterMotion } from './characterEmotes';
import { resolveAutoCharacterPosition, resolveDialogueVisibleCharacterIds } from './characterLayout';
import { choiceSaveValue, MAX_STORY_LOG_ENTRIES, selectRouteHistoryForChapter } from './history';
import { waitForVisibleStaticImages } from './imageReady';
import { imageResources } from './imageResources';
import { buildLive2DLoadKey, resetLive2DLoadTracker, waitForLive2DLoad } from './live2dLoadTracker';
import { resolveCharacterCalibration, resolveStageCameraState } from './stageCamera';
import { useVNStore } from './store';
import type { ParsedBaseYaml, ParsedChapterYaml, ParsedConfigYaml } from './parser';
import { phoneAvatarPath, phoneUnreadCount } from './phoneThread';
import { collectChapterAssetPaths, collectStartupAssetPaths } from './preload';
import { ReadHistory, readLineKey } from './readHistory';
import { interpolateText, resolvePlayerName } from './textVariables';
import {
  DEFAULT_RUNTIME_GAME_SETTINGS,
  migrateRuntimeGameSettings,
  type AutoPlayDelay,
  type InventorySortPreference,
  type InventoryViewPreference,
  type PlayerEffectLevel,
  type RuntimeGameSettings,
  type TextSpeedRate,
} from './runtimeSettings';
import { DEFAULT_UI_TEMPLATE } from './uiTemplates';
import {
  buildTypingPlan,
  parseInlineSpeed,
  resolveDialogueDelivery,
  type InlineSpeedSegment,
} from './typing';
import type {
  AttackDirective,
  CameraDirective,
  CharacterSlot,
  CharacterMoveDirective,
  CharacterMoveStyle,
  CharAction,
  CharacterEnterEffect,
  CharacterEnterOptions,
  ChoiceOption,
  ConditionNode,
  DialogueChannel,
  GameData,
  GameOverDefinition,
  InputRoute,
  Position,
  RouteHistoryEntry,
  RouteVarValue,
  PhoneMedia,
  PhoneMediaSource,
  StoryLogEntry,
  StateAddMap,
  StateSetMap,
  StickerEnterEffect,
  StickerEnterOptions,
  StickerLeaveEffect,
  StickerLeaveOptions,
  StickerLength,
  StickerSlot,
  UiTemplateId,
} from './types';

type YouTubePlayer = {
  playVideo?: () => void;
  pauseVideo?: () => void;
  stopVideo?: () => void;
  loadVideoById?: (videoId: string) => void;
  setVolume?: (volume: number) => void;
};

type YouTubeGlobal = {
  Player: new (element: string | HTMLElement, options: Record<string, unknown>) => YouTubePlayer;
  PlayerState?: {
    PLAYING: number;
  };
};

declare global {
  interface Window {
    YT?: YouTubeGlobal;
    onYouTubeIframeAPIReady?: (() => void) | undefined;
  }
}

const LEGACY_AUTOSAVE_KEY = 'vn-engine-autosave';
const GAME_AUTOSAVE_KEY_PREFIX = 'vn-engine-autosave:game:';
const PATH_AUTOSAVE_KEY_PREFIX = 'vn-engine-autosave:path:';
const ZIP_AUTOSAVE_KEY_PREFIX = 'vn-engine-autosave:zip:';
const GAME_SETTINGS_STORAGE_PREFIX = 'vn-engine-settings:';
const SAVE_PROGRESS_SCHEMA_VERSION = 2;
const SAVE_BACKUP_SCHEMA_VERSION = 2;
const MANUAL_SAVE_SUFFIX = ':manual';
const CHAPTER_SAVE_SUFFIX = ':chapter';
const QUICK_SAVE_SUFFIX = ':quick';
const GALLERY_SUFFIX = ':gallery';
const CHOICE_RECOVERY_SUFFIX = ':choice-recovery';
const CHOICE_RECOVERY_TRAIL_SUFFIX = ':choice-recovery-trail';
const MAX_CHAPTERS = 101;
const INITIAL_CHAPTER_MIN_LOADING_MS = 240;
const LIVE2D_READY_TIMEOUT_MS = 20000;
const STATIC_IMAGE_READY_TIMEOUT_MS = 12000;
const YOUTUBE_IFRAME_API_URL = 'https://www.youtube.com/iframe_api';
const YOUTUBE_PLAYER_HOST_ID = 'vn-youtube-player-host';
const DEFAULT_VIDEO_HOLD_TO_SKIP_MS = 800;
const EFFECT_DURATIONS: Record<string, number> = {
  shake: 280,
  rumble: 720,
  damage: 520,
  heal: 1100,
  flash: 350,
  zoom: 420,
  blur: 420,
  darken: 500,
  pulse: 500,
  tilt: 320,
  impact: 460,
  glitch: 520,
  speedlines: 680,
  alarm: 760,
  focus: 620,
  moonveil: 900,
  embers: 1100,
  crown: 1200,
  eclipse: 1400,
  starfall: 1200,
  fireworks: 1100,
  inkstamp: 720,
};
const DEFAULT_STICKER_ENTER_EFFECT: StickerEnterEffect = 'fadeIn';
const DEFAULT_STICKER_ENTER_DURATION = 280;
const DEFAULT_STICKER_ENTER_EASING = 'ease';
const DEFAULT_STICKER_ENTER_DELAY = 0;
const DEFAULT_STICKER_LEAVE_EFFECT: StickerLeaveEffect = 'none';
const DEFAULT_STICKER_LEAVE_DURATION = 220;
const DEFAULT_STICKER_LEAVE_EASING = 'ease';
const DEFAULT_STICKER_LEAVE_DELAY = 0;
const DEFAULT_CHOICE_FORGIVE_MESSAGE = '한 번은 넘어갈게. 다시 선택해 주세요.';

let live2DRuntimeWarmPromise: Promise<void> | undefined;

function warmLive2DRuntime(): Promise<void> {
  if (!live2DRuntimeWarmPromise) {
    live2DRuntimeWarmPromise = import('./Live2DCharacter')
      .then(({ prepareLive2DRuntime }) => prepareLive2DRuntime())
      .catch((error: unknown) => {
        live2DRuntimeWarmPromise = undefined;
        throw error;
      });
  }
  return live2DRuntimeWarmPromise;
}

export type {
  AutoPlayDelay,
  InventorySortPreference,
  InventoryViewPreference,
  PlayerEffectLevel,
  TextSpeedRate,
} from './runtimeSettings';
export type InventoryUiSettings = {
  view: InventoryViewPreference;
  sort: InventorySortPreference;
  category: string;
};

export type PlayerExperienceSettings = {
  textSpeedRate: TextSpeedRate;
  autoPlayEnabled: boolean;
  autoPlayDelayMs: AutoPlayDelay;
  effectLevel: PlayerEffectLevel;
  bgmVolume: number;
  sfxVolume: number;
};

type InventoryOwnedMap = Record<string, boolean>;

type ChoiceAttempt = {
  key: string;
  value: string;
  label?: string;
  optionIndex: number;
  ledToGameOver: boolean;
};

type SaveProgress = {
  schemaVersion?: number;
  savedAt?: string;
  gameTitle?: string;
  gameVersion?: string;
  chapterIndex: number;
  chapterPath?: string;
  /** Display-only; older saves lack it and the UI falls back to the chapter number. */
  chapterTitle?: string;
  sceneId: string;
  actionIndex: number;
  backgroundAssetId?: string;
  sceneTime?: string;
  routeVars: Record<string, RouteVarValue>;
  inventory: InventoryOwnedMap;
  routeHistory: RouteHistoryEntry[];
  storyLog: StoryLogEntry[];
  resolvedEndingId?: string;
  choiceAttempt?: ChoiceAttempt;
};

export type SaveSlotKind = 'auto' | 'manual' | 'manual2' | 'manual3' | 'chapter' | 'quick';
/** Player-owned save slots, in display order. 'manual' keeps its original storage key. */
export const MANUAL_SAVE_SLOTS = ['manual', 'manual2', 'manual3'] as const;
export type ManualSaveSlot = (typeof MANUAL_SAVE_SLOTS)[number];

export type SaveSlotSummary = {
  slot: SaveSlotKind;
  exists: boolean;
  savedAt?: string;
  chapterIndex?: number;
  chapterPath?: string;
  chapterTitle?: string;
  sceneId?: string;
  /** Last dialogue line at the saved point and who said it. */
  speaker?: string;
  line?: string;
  /** Authored game version recorded in the save. */
  savedVersion?: string;
  /** The save was written by a different authored version of this game. */
  versionMismatch?: boolean;
};

/** What 이어하기 would load right now, before the game starts. */
export type StoredProgressStatus = {
  status: 'none' | 'resume' | 'older-version';
  slot?: SaveSlotSummary;
  currentVersion?: string;
};

export type ChoiceRecoverySummary = Omit<SaveSlotSummary, 'slot'> & {
  actionIndex?: number;
  failedChoice?: Omit<ChoiceAttempt, 'ledToGameOver'>;
};

type ChoiceRecoveryCheckpoint = {
  key: string;
  progress: SaveProgress;
};

export type SaveBackup = {
  filename: string;
  content: string;
};

export type LoadGameOptions = {
  /** false starts from the beginning. Otherwise the newest save resumes, older versions included. */
  resumeFromSave?: boolean;
};

export type StartScreenPreview = {
  gameTitle: string;
  startScreen?: GameData['startScreen'];
  seo?: GameData['meta']['seo'];
  legalNotices: NonNullable<GameData['meta']['legalNotices']>;
  uiTemplate: UiTemplateId;
  hasLoadableSave: boolean;
  gameVersion?: string;
  saveStatus: StoredProgressStatus;
};

type PreparedChapter = {
  pathKey: string;
  name: string;
  baseUrl: string;
  assetOverrides: Record<string, string>;
  loadGame: () => Promise<GameData>;
  game?: GameData;
  gamePromise?: Promise<GameData>;
};

type RuntimeMode = 'url' | 'zip' | undefined;

const storyClock = new PresentationClock({
  now: () => performance.now(),
  set: (callback, duration) => window.setTimeout(callback, duration),
  clear: (timer) => window.clearTimeout(timer),
});
let presentationCovered = false;
function syncStoryClock() { storyClock.setPaused(presentationCovered || useVNStore.getState().chapterLoading); }
export function setScenePresentationPaused(paused: boolean) {
  presentationCovered = paused;
  syncStoryClock();
}
useVNStore.subscribe((state, previous) => {
  if (state.chapterLoading !== previous.chapterLoading) syncStoryClock();
});

let waitTimer: number | undefined;
let typeFrame: number | undefined;
let effectTimer: number | undefined;
let effectFrame: number | undefined;
let autoAdvanceTimer: number | undefined;
let playerAutoAdvanceTimer: number | undefined;
let currentDialogueHasAuthoredAutoAdvance = false;
let nextChapterWarmHandle: number | undefined;
let nextChapterWarmHandleKind: 'idle' | 'timeout' | undefined;
let choiceTimer: number | undefined;
let bgmAudio: HTMLAudioElement | undefined;
const bgmFadeTimers = new Map<HTMLAudioElement, number>();
const BGM_CROSSFADE_MS = 420;
let bgmNeedsUnlock = false;
let bgmCurrentKind: 'audio' | 'youtube' | undefined;
let bgmCurrentKey: string | undefined;
let youtubeApiPromise: Promise<YouTubeGlobal> | undefined;
let youtubePlayer: YouTubePlayer | undefined;
let preparedChapters: PreparedChapter[] = [];
let storyChapterCatalogue = new Map<string, PreparedChapter>();
let storyChapterNext = new Map<string, string>();
let activeChapterIndex = 0;
let objectUrls: string[] = [];
let preloadedAssetUrls = new Set<string>();
let stickerRenderKeySeed = 0;
const clearStickerTimers = new Map<string, number>();
const flinchTimers = new Map<string, number>();
/** Ends each character's body-language motion: one-shots clear, holds settle into their end pose. */
const motionTimers = new Map<string, { timer: number; finish: () => void }>();
let suppressResumedLineMotion = false;
// Set when the background moves to another place without `keepCast`. Whoever stood in the old
// place left with it, so from then on a line without `with` shows only who is on screen now, its
// speaker and anyone staged since the last line, instead of calling the whole staged cast back.
let castLeftWithPlace = false;
// Characters staged since the last line. They are entering the new place, not leaving the old one.
const pendingEntrances = new Set<string>();
function leavePlaceWithCast(): void {
  castLeftWithPlace = true;
  useVNStore.getState().setVisibleCharacters([...pendingEntrances]);
}
let runtimeMode: RuntimeMode;
let storySessionRevision = 0;
let urlGameRootBase = '';
let zipYamlByPathKey = new Map<string, JSZip.JSZipObject>();
let zipBlobAssetMap: Record<string, string> = {};
let zipAssetUrlByKey = new Map<string, string>();
let yamlTextCache = new Map<string, Promise<string | undefined>>();
// 대본 모드: YAML documents compiled from a plain-text screenplay, served in place of files.
let screenplayDocuments: Map<string, string> | undefined;
const screenplayByRoot = new Map<string, Promise<Map<string, string> | undefined>>();
let yamlExistenceCache = new Map<string, Promise<boolean>>();
let parsedConfigCache: ParsedConfigYaml | undefined;
let parsedConfigPromise: Promise<ParsedConfigYaml> | undefined;
let parsedBaseCache = new Map<string, Promise<ParsedBaseYaml | undefined>>();
let parsedChapterCache = new Map<string, Promise<ParsedChapterYaml>>();
let resolvedChapterGameCache = new Map<string, Promise<GameData>>();
let currentAutosaveKey = LEGACY_AUTOSAVE_KEY;
let runtimeGameSettings: RuntimeGameSettings = { ...DEFAULT_RUNTIME_GAME_SETTINGS };
let pendingChoiceRecovery: SaveProgress | undefined;
let choiceRecoveryTrail: ChoiceRecoveryCheckpoint[] = [];

// Exploration survives rewinds and new playthroughs; replay uses the state from that visit.
let storyJourney: { points: Record<string, SaveProgress>; seen: string[]; travelled: string[]; choices: Record<string, string[]>; current?: string } =
  { points: {}, seen: [], travelled: [], choices: {} };
// previousVersion marks a map recorded (at least partly) by an older authored version.
let storyJourneyIdentity: { title: string; version?: string; previousVersion?: string } | undefined;
let storyJourneyPersistent = true;
let previousStoryNode: string | undefined;
let storyJourneySaveTimer: ReturnType<typeof setTimeout> | undefined;
const storyEntryKeys = new WeakMap<object, string>();
function loadStoryJourney() {
  storyJourney = { points: {}, seen: [], travelled: [], choices: {} };
  previousStoryNode = undefined;
  storyJourneyIdentity = undefined;
  storyJourneyPersistent = true;
  try {
    const raw = JSON.parse(localStorage.getItem(`${currentAutosaveKey}:story-map`) ?? 'null');
    if (!raw || raw.schema !== 2) return;
    if (typeof raw.identity?.title !== 'string') return;
    storyJourneyIdentity = raw.identity;
    const strings = (value: unknown): string[] => Array.isArray(value) ? value.filter((v): v is string => typeof v === 'string') : [];
    storyJourney.seen = strings(raw.seen);
    storyJourney.travelled = strings(raw.travelled);
    if (raw.choices && typeof raw.choices === 'object') for (const [id, values] of Object.entries(raw.choices)) {
      storyJourney.choices[id] = strings(values);
    }
    if (raw.points && typeof raw.points === 'object') for (const [id, value] of Object.entries(raw.points)) {
      const record = value as SaveProgress & { logRefs?: number[]; routeRefs?: number[] };
      const progress = parseSaveProgress(JSON.stringify({ ...record,
        storyLog: Array.isArray(record.logRefs) ? record.logRefs.map(i => raw.logs?.[i]).filter(Boolean) : [],
        routeHistory: Array.isArray(record.routeRefs) ? record.routeRefs.map(i => raw.routes?.[i]).filter(Boolean) : [],
      }));
      if (progress) storyJourney.points[id] = progress;
    }
  } catch { storyJourneyPersistent = false; }
}
function validateStoryJourneyIdentity() {
  const game = useVNStore.getState().game;
  if (!game) return;
  if (storyJourneyIdentity && storyJourneyIdentity.title !== game.meta.title) {
    storyJourney = { points: {}, seen: [], travelled: [], choices: {} };
    previousStoryNode = undefined;
    storyJourneyIdentity = undefined;
  }
  // A new authored version keeps the exploration. Old checkpoints stay visible and are
  // replayable only where their cursor still exists in the current YAML.
  const previousVersion = storyJourneyIdentity && normalizeGameVersion(storyJourneyIdentity.version) !== normalizeGameVersion(game.meta.version)
    ? storyJourneyIdentity.version ?? storyJourneyIdentity.previousVersion
    : storyJourneyIdentity?.previousVersion;
  storyJourneyIdentity = { title: game.meta.title, version: game.meta.version,
    ...(previousVersion && previousVersion !== game.meta.version ? { previousVersion } : {}) };
}
function persistStoryJourney() {
  if (storyJourneySaveTimer !== undefined) {
    clearTimeout(storyJourneySaveTimer);
    storyJourneySaveTimer = undefined;
  }
  try {
    const logs: StoryLogEntry[] = [];
    const routes: RouteHistoryEntry[] = [];
    const logIds = new Map<string, number>();
    const routeIds = new Map<string, number>();
    const intern = <T extends object>(value: T, pool: T[], ids: Map<string, number>) => {
      let key = storyEntryKeys.get(value);
      if (key === undefined) {
        key = JSON.stringify(value);
        storyEntryKeys.set(value, key);
      }
      const existing = ids.get(key);
      if (existing !== undefined) return existing;
      const index = pool.push(value) - 1;
      ids.set(key, index);
      return index;
    };
    const points = Object.fromEntries(Object.entries(storyJourney.points).map(([id, point]) => {
      const { storyLog, routeHistory, ...progress } = point;
      return [id, { ...progress, logRefs: storyLog.map(log => intern(log, logs, logIds)),
        routeRefs: routeHistory.map(route => intern(route, routes, routeIds)) }];
    }));
    localStorage.setItem(`${currentAutosaveKey}:story-map`, JSON.stringify({ schema: 2, ...storyJourney,
      identity: storyJourneyIdentity, points, logs, routes }));
    storyJourneyPersistent = true;
  } catch { storyJourneyPersistent = false; }
}

function flushStoryJourney(): void {
  if (storyJourneySaveTimer !== undefined) persistStoryJourney();
}

function recordStoryMapStop(suffix?: string) {
  const state = useVNStore.getState();
  const path = getCurrentChapterPathKey();
  if (!path || !state.game) return;
  const action = state.game.scenes[state.currentSceneId]?.actions[state.actionIndex];
  if (!suffix && !isMapStop(action, state.actionIndex, state.game.scenes[state.currentSceneId]?.actions[state.actionIndex - 1])) return;
  validateStoryJourneyIdentity();
  const id = storyNodeId(path, state.currentSceneId, state.actionIndex) + (suffix ?? '');
  if (previousStoryNode) {
    const edge = storyEdgeId(previousStoryNode, id);
    if (!storyJourney.travelled.includes(edge)) storyJourney.travelled.push(edge);
  }
  if (!storyJourney.seen.includes(id)) storyJourney.seen.push(id);
  // A death is a place you saw, never a place to resume: replaying it only dies again.
  if (!suffix && !(action && 'gameOver' in action)) {
    const progress = createSaveProgress(state.currentSceneId, state.actionIndex);
    storyJourney.points[id] = { ...progress, resolvedEndingId: undefined };
  } else {
    delete storyJourney.points[id];
  }
  previousStoryNode = id;
  storyJourney.current = id;
  // A chapter or choice can pass several map stops before the next paint.
  if (storyJourneySaveTimer === undefined) {
    storyJourneySaveTimer = setTimeout(persistStoryJourney, 250);
  }
}

/** Rebuild old map checkpoints from an observed route, without running presentation or changing the live store. */
function reconstructStoryMapCheckpoints(reference: SaveProgress, chapters: PreparedChapter[], anchor?: SaveProgress, trace?: string[]): Record<string, SaveProgress> {
  const points: Record<string, SaveProgress> = {};
  const walked: string[] = [];
  const accept = () => { trace?.push(...walked); return points; };
  const byPath = new Map(chapters.map(chapter => [chapter.pathKey, chapter]));
  let path = anchor?.chapterPath ?? chapters[0]?.pathKey;
  let game = path ? byPath.get(path)?.game : undefined;
  if (!path || !game || !validateSaveForCurrentGame(reference)) return {};
  const history = reference.routeHistory;
  let historyIndex = anchor?.routeHistory.length ?? 0;
  if (anchor && JSON.stringify(history.slice(0, historyIndex)) !== JSON.stringify(anchor.routeHistory)) return {};
  let sceneId = anchor?.sceneId ?? game.script[0].scene;
  let actionIndex = anchor?.actionIndex ?? 0;
  let vars = mergeRouteVarsWithDefaults(game.state?.defaults, {}, anchor?.routeVars);
  let inventory = mergeInventoryWithDefaults(game.inventory?.defaults, {}, anchor?.inventory);
  let logs = [...(anchor?.storyLog ?? [])];
  let backgroundAssetId = anchor?.backgroundAssetId;
  const appendLog = (entry: StoryLogEntry) => { logs = [...logs, entry].slice(-MAX_STORY_LOG_ENTRIES); };
  const enterChapter = (nextPath: string): boolean => {
    const nextGame = byPath.get(nextPath)?.game;
    if (!nextGame) return false;
    path = nextPath; game = nextGame;
    vars = mergeRouteVarsWithDefaults(game.state?.defaults, vars);
    inventory = mergeInventoryWithDefaults(game.inventory?.defaults, inventory);
    sceneId = game.script[0].scene; actionIndex = 0; backgroundAssetId = undefined;
    return true;
  };
  const jump = (target: string): boolean => {
    const chapterPath = normalizeGotoChapterTarget(target);
    if (chapterPath) return enterChapter(chapterPath);
    sceneId = target; actionIndex = 0;
    return true;
  };
  const agreesWithReference = () => {
    const targetPath = reference.chapterPath ?? chapters[reference.chapterIndex]?.pathKey;
    const sameValues = (left: Record<string, RouteVarValue>, right: Record<string, RouteVarValue>) =>
      Object.keys({ ...left, ...right }).every(key => left[key] === right[key]);
    return path === targetPath && sceneId === reference.sceneId && actionIndex === reference.actionIndex
      && historyIndex === history.length && sameValues(vars, reference.routeVars) && sameValues(inventory, reference.inventory);
  };
  for (let guard = 0; guard < 20000; guard++) {
    const scene = game.scenes[sceneId];
    if (!scene) return {};
    const action = scene.actions[actionIndex];
    if (isMapStop(action, actionIndex, scene.actions[actionIndex - 1])) {
      const nodeId = storyNodeId(path, sceneId, actionIndex);
      walked.push(nodeId);
      points[nodeId] = {
        ...reference, chapterPath: path, chapterIndex: chapters.findIndex(c => c.pathKey === path), sceneId, actionIndex,
        routeVars: { ...vars }, inventory: { ...inventory }, routeHistory: history.slice(0, historyIndex),
        storyLog: [...logs], backgroundAssetId, resolvedEndingId: undefined, choiceAttempt: undefined,
      };
    }
    // Repeated visits to the same cursor are distinguished by the consumed choice history.
    if (agreesWithReference()) return accept();
    if (!action) {
      const order = game.script.map(entry => entry.scene);
      const nextScene = order[order.indexOf(sceneId) + 1];
      if (nextScene) { sceneId = nextScene; actionIndex = 0; continue; }
      const nextPath = storyChapterNext.get(path);
      if (!nextPath || !enterChapter(nextPath)) return {};
      continue;
    }
    if ('bg' in action) backgroundAssetId = backgroundId(action.bg);
    if ('set' in action) applySetToVars(vars, action.set);
    if ('add' in action) applyAddToVars(vars, action.add);
    if ('get' in action) applyInventoryGetToVars(inventory, action.get);
    if ('use' in action) applyInventoryUseToVars(inventory, action.use);
    if ('say' in action && (!action.say.when || evaluateCondition(action.say.when, vars, inventory))) {
      const speakerId = parseCharacterRef(action.say.char).id;
      const channel = resolveDialogueChannel(action.say.channel, speakerId);
      const speaker = resolveLineSpeakerName(game, sceneId, vars, action.say.speakerName, speakerId, channel);
      const avatar = channel === 'message' ? resolveMessageAvatar(game, useVNStore.getState().baseUrl, speakerId) : undefined;
      const unread = channel === 'message' ? phoneUnreadCount(action.say.unread) : undefined;
      appendLog({ kind: 'dialogue', chapterPath: path, sceneId, actionIndex,
        speaker, channel,
        ...(channel === 'message' ? { side: action.say.side ?? 'them', speakerId } : {}),
        ...(action.say.thread ? { thread: action.say.thread } : {}),
        ...(avatar ? { avatar } : {}),
        ...(unread ? { unread } : {}),
        text: parseInlineSpeed(interpolateText(action.say.text ?? '', vars)).text });
    }
    if ('choice' in action || 'input' in action) {
      const entry = history[historyIndex];
      const kind = 'choice' in action ? 'choice' : 'input';
      if (!entry || entry.kind !== kind || entry.sceneId !== sceneId || entry.actionIndex !== actionIndex
        || (entry.chapterPath && normalizeChapterPathKey(entry.chapterPath) !== path)) return {};
      let target: string | undefined;
      if ('choice' in action) {
        const option = action.choice.options.find(option => choiceSaveValue(option) === entry.value
          && (!option.when || evaluateCondition(option.when, vars, inventory)));
        if (!option) return {};
        applySetToVars(vars, option.set); applyAddToVars(vars, option.add);
        appendLog({ ...entry, kind: 'choice', value: option.text, prompt: action.choice.prompt });
        historyIndex++;
        if (option.gameOver) {
          walked.push(storyNodeId(path, sceneId, actionIndex) + `:death:${action.choice.options.indexOf(option)}`);
          return agreesWithReference() ? accept() : {};
        }
        target = option.goto;
      } else {
        const route = action.input.routes.find(route => normalizeInputAnswer(route.equals) === normalizeInputAnswer(entry.value));
        if (!route && action.input.correct !== undefined
          && normalizeInputAnswer(entry.value) !== normalizeInputAnswer(action.input.correct)) return {};
        if (action.input.saveAs) vars[action.input.saveAs] = entry.value;
        applySetToVars(vars, route?.set); applyAddToVars(vars, route?.add);
        appendLog({ ...entry, kind: 'input', prompt: action.input.prompt });
        historyIndex++;
        target = route?.goto;
      }
      if (target) { if (!jump(target)) return {}; continue; }
    }
    if ('goto' in action) { if (!jump(action.goto)) return {}; continue; }
    if ('branch' in action) {
      const target = action.branch.cases.find(c => evaluateCondition(c.when, vars, inventory))?.goto ?? action.branch.default;
      if (target) { if (!jump(target)) return {}; continue; }
    }
    if ('gameOver' in action || 'ending' in action) return {};
    actionIndex++;
  }
  return {};
}

export async function getStoryMap(): Promise<StoryMapData> {
  const scope = currentAutosaveKey;
  const sessionRevision = storySessionRevision;
  validateStoryJourneyIdentity();
  flushStoryJourney();
  const chapters = [...storyChapterCatalogue.values()];
  const result: StoryMapData['chapters'] = [];
  // YAML is inexpensive; media remains lazy and only unlocked thumbnails are mounted.
  for (let index = 0; index < chapters.length; index++) {
    const chapter = chapters[index];
    try {
      const game = await ensureChapterGame(chapter);
      if (scope !== currentAutosaveKey || sessionRevision !== storySessionRevision) throw new Error('게임이 변경되었습니다.');
      result.push(buildStoryChapter(game, chapter.pathKey, index + 1,
        path => resolveAssetWithOverrides(chapter.baseUrl, path, chapter.assetOverrides), storyChapterNext.get(chapter.pathKey)));
      const targets = result[result.length - 1].edges.filter(e => e.to.startsWith('chapter:')).map(e => e.to.slice(8));
      for (const target of new Set(targets)) {
        if (chapters.some(c => c.pathKey === target) || chapters.length >= MAX_CHAPTERS) continue;
        const sequence = await resolveSequenceFromChapterPath(target).catch(() => undefined);
        if (scope !== currentAutosaveKey || sessionRevision !== storySessionRevision) throw new Error('게임이 변경되었습니다.');
        sequence?.chapters.forEach((extra, i) => {
          if (!chapters.some(c => c.pathKey === extra.pathKey)) { chapters.push(extra); storyChapterCatalogue.set(extra.pathKey, extra); }
          if (sequence.chapters[i + 1]) storyChapterNext.set(extra.pathKey, sequence.chapters[i + 1].pathKey);
        });
      }
    } catch (error) {
      if (scope !== currentAutosaveKey || sessionRevision !== storySessionRevision) throw error;
      resolvedChapterGameCache.delete(chapter.pathKey);
      parsedChapterCache.delete(chapter.pathKey);
      yamlTextCache.delete(chapter.pathKey);
      result.push({ path: chapter.pathKey, number: index + 1, nodes: [], edges: [], error: '이 장의 지도를 읽지 못했습니다.' });
    }
  }
  // Resolve cross-chapter branches to real entry nodes and show a chapter gateway.
  for (const chapter of result) for (const edge of chapter.edges) {
    if (!edge.to.startsWith('chapter:')) continue;
    const destination = result.find(c => c.path === edge.to.slice(8));
    const entry = destination?.nodes.find(n => n.id === destination.entry);
    if (!entry) continue;
    edge.to = entry.id;
    if (!chapter.nodes.some(n => n.id === entry.id)) chapter.nodes.push({ ...entry,
      title: `다음 장 · ${destination?.title ?? entry.title}` });
  }
  const state = useVNStore.getState();
  const seen = new Set(storyJourney.seen);
  const knownNodes = new Set(result.flatMap(c => c.nodes.map(n => n.id)));
  let migrated = false;
  // Older saves can reveal their recorded scenes without inventing replay state.
  for (const entry of [...state.storyLog, ...state.routeHistory]) {
    if (!entry.chapterPath) continue;
    for (const id of [storyNodeId(entry.chapterPath, entry.sceneId, 0), storyNodeId(entry.chapterPath, entry.sceneId, entry.actionIndex)]) {
      if (knownNodes.has(id) && !seen.has(id)) {
        seen.add(id); storyJourney.seen.push(id); migrated = true;
      }
    }
  }
  for (const progress of [loadProgressByKey(resolveSaveSlotKey('chapter')), getChoiceRecoveryProgress(), ...choiceRecoveryTrail.map(checkpoint => checkpoint.progress)]) {
    if (!progress?.chapterPath || !validateSaveForCurrentGame(progress)) continue;
    const id = storyNodeId(progress.chapterPath, progress.sceneId, progress.actionIndex);
    if (storyJourney.points[id] || !result.some(c => c.nodes.some(n => n.id === id))) continue;
    storyJourney.points[id] = { ...progress, resolvedEndingId: undefined };
    if (!storyJourney.seen.includes(id)) storyJourney.seen.push(id);
    seen.add(id);
    migrated = true;
  }
  // A pre-map save may have a complete route history but no per-scene checkpoints.
  // Only accept reconstructed states when the whole trace agrees with an actual save.
  const reference = createSaveProgress(state.currentSceneId, state.actionIndex);
  const chapterAnchor = loadProgressByKey(resolveSaveSlotKey('chapter'));
  const trace: string[] = [];
  const anchoredTrace: string[] = [];
  const reconstructed = {
    ...reconstructStoryMapCheckpoints(reference, chapters, undefined, trace),
    ...(chapterAnchor && validateSaveForCurrentGame(chapterAnchor)
      ? reconstructStoryMapCheckpoints(reference, chapters, chapterAnchor, anchoredTrace) : {}),
  };
  for (const [id, progress] of Object.entries(reconstructed)) {
    if (!knownNodes.has(id) || storyJourney.points[id]) continue;
    storyJourney.points[id] = progress;
    if (!seen.has(id)) { seen.add(id); storyJourney.seen.push(id); }
    migrated = true;
  }
  // Legacy saves also need their actual edges and selected option labels. Merely
  // marking the endpoint scenes loses loops and makes merged alternatives ambiguous.
  for (const walk of [trace, anchoredTrace]) for (let i = 1; i < walk.length; i++) {
    if (!knownNodes.has(walk[i - 1]) || !knownNodes.has(walk[i])) continue;
    const edge = storyEdgeId(walk[i - 1], walk[i]);
    if (!storyJourney.travelled.includes(edge)) { storyJourney.travelled.push(edge); migrated = true; }
  }
  for (const entry of state.routeHistory) {
    if (entry.kind !== 'choice' || !entry.chapterPath) continue;
    const id = storyNodeId(entry.chapterPath, entry.sceneId, entry.actionIndex);
    if (!knownNodes.has(id)) continue;
    const selected = storyJourney.choices[id] ?? [];
    if (!selected.includes(entry.value)) { storyJourney.choices[id] = [...selected, entry.value]; migrated = true; }
  }
  // After a death the way back is the choice that caused it, with its pre-choice state.
  let recoveryId: string | undefined;
  if (state.gameOver) {
    const recovery = getChoiceRecoveryProgress();
    const recoveryPath = recovery?.chapterPath ?? (recovery ? chapters[recovery.chapterIndex]?.pathKey : undefined);
    if (recovery && recoveryPath) {
      const id = storyNodeId(recoveryPath, recovery.sceneId, recovery.actionIndex);
      if (knownNodes.has(id)) {
        recoveryId = id;
        if (!storyJourney.points[id]) { storyJourney.points[id] = { ...recovery, resolvedEndingId: undefined }; migrated = true; }
        if (!seen.has(id)) { seen.add(id); storyJourney.seen.push(id); migrated = true; }
      }
    }
  }
  if (migrated) persistStoryJourney();
  const nodeKinds = new Map(result.flatMap(c => c.nodes.map(n => [n.id, n.kind] as const)));
  const replayable = new Set(Object.entries(storyJourney.points)
    .filter(([id, save]) => isStoryPointReplayable(id, save, nodeKinds.get(id))).map(([id]) => id));
  const currentPath = getCurrentChapterPathKey();
  const currentChapter = result.find(c => c.path === currentPath);
  const currentNode = currentChapter?.nodes.filter(n => n.chapter === currentPath && n.scene === state.currentSceneId && n.action <= state.actionIndex && !n.id.includes(':death:'))
    .sort((a, b) => b.action - a.action)[0];
  // The live cursor wins over the archive after loading/replaying a mid-scene save.
  // Only a direct-choice death shares its cursor with a normal choice node.
  const recordedDeath = state.gameOver && storyJourney.current?.startsWith(
    storyNodeId(currentPath ?? '', state.currentSceneId, state.actionIndex) + ':death:')
    && currentChapter?.nodes.some(n => n.id === storyJourney.current);
  const current = recordedDeath ? storyJourney.current : currentNode?.id;
  if (current) seen.add(current);
  for (const chapter of result) {
    for (const node of chapter.nodes) {
      const save = storyJourney.points[node.id];
      if (!node.image && save?.backgroundAssetId) {
        const prepared = chapters.find(c => c.pathKey === chapter.path);
        const asset = prepared?.game?.assets.backgrounds[save.backgroundAssetId];
        if (prepared && asset) node.image = resolveAssetWithOverrides(prepared.baseUrl, asset, prepared.assetOverrides);
      }
    }
  }
  return { chapters: result, visits: [...seen].map(id => ({ id, replayable: replayable.has(id) })),
    travelled: [...storyJourney.travelled], choices: storyJourney.choices, current, persistent: storyJourneyPersistent,
    ...(recoveryId ? { recovery: recoveryId } : {}),
    ...(storyJourneyIdentity?.previousVersion ? { staleVersion: storyJourneyIdentity.previousVersion } : {}) };
}

function parseStoryNodeId(id: string): { chapter: string; scene: string; action: number } | undefined {
  try {
    const value = JSON.parse(id) as unknown;
    if (Array.isArray(value) && typeof value[0] === 'string' && typeof value[1] === 'string' && Number.isInteger(value[2])) {
      return { chapter: value[0], scene: value[1], action: value[2] as number };
    }
  } catch { /* death ids carry a suffix and are never replayable */ }
  return undefined;
}

/**
 * Deaths are never replayable. A checkpoint from an older authored version is allowed
 * only where the same cursor still exists and is not a game over in the current YAML.
 */
function isStoryPointReplayable(id: string, save: SaveProgress, kind?: StoryMapNode['kind']): boolean {
  if (kind === 'death' || id.includes(':death:')) return false;
  if (!isSameGameSave(save)) return false;
  const cursor = parseStoryNodeId(id);
  const game = cursor ? storyChapterCatalogue.get(cursor.chapter)?.game : undefined;
  const action = cursor && game ? game.scenes[cursor.scene]?.actions[cursor.action] : undefined;
  if (action && 'gameOver' in action) return false;
  if (validateSaveForCurrentGame(save)) return true;
  return Boolean(cursor && game?.scenes[cursor.scene] && cursor.action < game.scenes[cursor.scene].actions.length);
}

export async function replayStoryMapNode(id: string): Promise<boolean> {
  const progress = storyJourney.points[id];
  if (!progress || !isStoryPointReplayable(id, progress)) return false;
  previousStoryNode = undefined;
  // Exact snapshots prevent inventory or relationship values leaking from the future.
  return restoreSaveProgress(progress);
}


async function waitNextFrame(): Promise<void> {
  await new Promise<void>((resolve) => window.requestAnimationFrame(() => resolve()));
}

async function waitMs(ms: number): Promise<void> {
  if (ms <= 0) {
    return;
  }
  await new Promise<void>((resolve) => window.setTimeout(resolve, ms));
}

function resolveBaseUrlFromInputUrl(url: string): string {
  const absolute = new URL(url, window.location.origin);
  return /\.ya?ml$/i.test(url) ? new URL('.', absolute).toString() : absolute.toString();
}

function resolveAutosaveKeyForUrl(baseUrl: string): string {
  try {
    const parsed = new URL(baseUrl, window.location.origin);
    // Keyed by the game, not by the address, so the English route shares one save with the Korean one.
    const route = parseGameRoute(parsed.pathname);
    if (route) {
      return `${GAME_AUTOSAVE_KEY_PREFIX}${route.id}`;
    }
    const normalizedPath = parsed.pathname.replace(/\/+$/, '') || '/';
    return `${PATH_AUTOSAVE_KEY_PREFIX}${encodeURIComponent(normalizedPath)}`;
  } catch {
    return LEGACY_AUTOSAVE_KEY;
  }
}

function resolveAutosaveKeyForZip(file: File): string {
  return `${ZIP_AUTOSAVE_KEY_PREFIX}${encodeURIComponent(`${file.name}:${file.size}`)}`;
}

function resolveGameSettingsStorageKey(key: string = currentAutosaveKey): string {
  return `${GAME_SETTINGS_STORAGE_PREFIX}${encodeURIComponent(key)}`;
}

function normalizeInventoryView(raw: unknown, fallback: InventoryViewPreference): InventoryViewPreference {
  if (raw === 'bag' || raw === 'catalog') {
    return raw;
  }
  return fallback;
}

function normalizeInventorySort(raw: unknown, fallback: InventorySortPreference): InventorySortPreference {
  if (raw === 'order' || raw === 'name') {
    return raw;
  }
  return fallback;
}

function normalizeInventoryCategory(raw: unknown, fallback: string): string {
  if (typeof raw !== 'string') {
    return fallback;
  }
  return raw.trim();
}

function loadRuntimeGameSettingsFromStorage(key: string = currentAutosaveKey): void {
  try {
    const raw = localStorage.getItem(resolveGameSettingsStorageKey(key));
    if (!raw) {
      runtimeGameSettings = { ...DEFAULT_RUNTIME_GAME_SETTINGS };
      return;
    }
    const parsedRaw = JSON.parse(raw);
    const migration = migrateRuntimeGameSettings(parsedRaw);
    runtimeGameSettings = migration.settings;
    if (migration.needsPersist) {
      persistRuntimeGameSettings(key);
    }
  } catch {
    runtimeGameSettings = { ...DEFAULT_RUNTIME_GAME_SETTINGS };
  }
}

function persistRuntimeGameSettings(key: string = currentAutosaveKey): void {
  try {
    localStorage.setItem(resolveGameSettingsStorageKey(key), JSON.stringify(runtimeGameSettings));
  } catch {
    // Ignore storage failures and continue with in-memory settings.
  }
}

function setAutosaveScopeKey(key: string): void {
  flushStoryJourney();
  clearPlayerAutoAdvance();
  setSkipReadActive(false);
  currentDialogueHasAuthoredAutoAdvance = false;
  currentAutosaveKey = key;
  readHistory.load(`${key}:read-lines`);
  loadRuntimeGameSettingsFromStorage(key);
  loadChoiceRecoveryTrail();
  loadStoryJourney();
}

export function getBgmEnabled(): boolean {
  return runtimeGameSettings.bgmEnabled;
}

/**
 * What 이어하기 would load for a library game, using the same rule as the loader:
 * the newest of auto, manual 1–3 and chapter. The launcher badge reads this.
 */
export function describeStoredProgressForGame(gameId: string, currentVersion?: string, title?: string): StoredProgressStatus {
  return describeStoredProgress(`${GAME_AUTOSAVE_KEY_PREFIX}${gameId}`, { title, version: currentVersion });
}

/** Whether this browser holds a resumable save for a library game. */
export function hasStoredProgressForGame(gameId: string): boolean {
  return describeStoredProgressForGame(gameId).status !== 'none';
}

export function getPlayerExperienceSettings(): PlayerExperienceSettings {
  return {
    textSpeedRate: runtimeGameSettings.textSpeedRate,
    autoPlayEnabled: runtimeGameSettings.autoPlayEnabled,
    autoPlayDelayMs: runtimeGameSettings.autoPlayDelayMs,
    effectLevel: runtimeGameSettings.effectLevel,
    bgmVolume: runtimeGameSettings.bgmVolume,
    sfxVolume: runtimeGameSettings.sfxVolume,
  };
}

export function setPlayerExperienceSettings(patch: Partial<PlayerExperienceSettings>): void {
  const previousBgmVolume = runtimeGameSettings.bgmVolume;
  runtimeGameSettings = migrateRuntimeGameSettings({
    ...runtimeGameSettings,
    ...patch,
  }).settings;
  persistRuntimeGameSettings();

  if (runtimeGameSettings.bgmVolume !== previousBgmVolume) {
    if (bgmAudio) {
      clearAudioFade(bgmAudio);
      bgmAudio.volume = runtimeGameSettings.bgmVolume;
    }
    youtubePlayer?.setVolume?.(Math.round(runtimeGameSettings.bgmVolume * 100));
  }

  if (patch.sfxVolume === 0) stopSoundEffects();

  if ('autoPlayEnabled' in patch) {
    if (runtimeGameSettings.autoPlayEnabled) {
      schedulePlayerAutoAdvance();
    } else {
      clearPlayerAutoAdvance();
    }
  } else if ('autoPlayDelayMs' in patch && runtimeGameSettings.autoPlayEnabled) {
    schedulePlayerAutoAdvance();
  }
}

export function getInventoryUiSettings(): InventoryUiSettings {
  return {
    view: runtimeGameSettings.inventoryView,
    sort: runtimeGameSettings.inventorySort,
    category: runtimeGameSettings.inventoryCategory,
  };
}

export function setInventoryUiSettings(patch: Partial<InventoryUiSettings>): void {
  runtimeGameSettings = {
    ...runtimeGameSettings,
    ...(patch.view
      ? { inventoryView: normalizeInventoryView(patch.view, runtimeGameSettings.inventoryView) }
      : {}),
    ...(patch.sort
      ? { inventorySort: normalizeInventorySort(patch.sort, runtimeGameSettings.inventorySort) }
      : {}),
    ...('category' in patch
      ? { inventoryCategory: normalizeInventoryCategory(patch.category, runtimeGameSettings.inventoryCategory) }
      : {}),
  };
  persistRuntimeGameSettings();
}

export function setBgmEnabled(enabled: boolean): void {
  runtimeGameSettings = {
    ...runtimeGameSettings,
    bgmEnabled: enabled,
  };
  persistRuntimeGameSettings();
  if (!enabled) {
    stopAudioBgm();
    stopYouTubeBgm();
    bgmCurrentKind = undefined;
    bgmCurrentKey = undefined;
    bgmNeedsUnlock = false;
    return;
  }
  const currentMusic = useVNStore.getState().currentMusic;
  if (currentMusic) {
    playMusic(currentMusic);
  }
}

async function ensureChapterGame(chapter: PreparedChapter): Promise<GameData> {
  if (chapter.game) {
    return chapter.game;
  }
  if (chapter.gamePromise) {
    return chapter.gamePromise;
  }

  chapter.gamePromise = chapter
    .loadGame()
    .then((game) => {
      chapter.game = game;
      return game;
    })
    .catch((error) => {
      chapter.gamePromise = undefined;
      throw error;
    });

  return chapter.gamePromise;
}

function clearPlayerAutoAdvance(): void {
  if (playerAutoAdvanceTimer !== undefined) {
    storyClock.clear(playerAutoAdvanceTimer);
    playerAutoAdvanceTimer = undefined;
  }
}

let playerAutoPlayPaused = false;

// Skip read text: fast-forwards dialogue the player has already seen in this game and stops
// at the first unread line, a choice, an input, a video, a game over or the ending.
const readHistory = new ReadHistory();
let currentLineUnread = false;
let skipReadTimer: ReturnType<typeof setTimeout> | undefined;
const SKIP_READ_STEP_MS = 70;

if (typeof window !== 'undefined') {
  const flushPlaybackHistory = () => {
    readHistory.flush();
    flushStoryJourney();
  };
  window.addEventListener('pagehide', flushPlaybackHistory);
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') flushPlaybackHistory();
  });
}

export function setSkipReadActive(active: boolean): void {
  if (skipReadTimer !== undefined) {
    clearTimeout(skipReadTimer);
    skipReadTimer = undefined;
  }
  useVNStore.getState().setSkipReadActive(active);
  if (active) {
    skipReadTimer = setTimeout(skipReadTick, 0);
  }
}

function skipReadTick(): void {
  skipReadTimer = undefined;
  const state = useVNStore.getState();
  if (!state.skipReadActive) {
    return;
  }
  if (
    !state.game ||
    state.error ||
    state.isFinished ||
    state.gameOver ||
    state.inputGate.active ||
    state.choiceGate.active ||
    state.videoCutscene.active ||
    (state.waitingInput && currentLineUnread)
  ) {
    setSkipReadActive(false);
    return;
  }
  if (state.waitingInput && !presentationCovered && !state.chapterLoading && !state.busy && !state.dialogUiHidden) {
    handleAdvance(true);
  }
  skipReadTimer = setTimeout(skipReadTick, SKIP_READ_STEP_MS);
}

export function setPlayerAutoPlayPaused(paused: boolean): void {
  playerAutoPlayPaused = paused;
  if (paused) {
    clearPlayerAutoAdvance();
  } else {
    schedulePlayerAutoAdvance();
  }
}

function schedulePlayerAutoAdvance(): void {
  clearPlayerAutoAdvance();
  const state = useVNStore.getState();
  if (
    !runtimeGameSettings.autoPlayEnabled ||
    playerAutoPlayPaused ||
    currentDialogueHasAuthoredAutoAdvance ||
    !state.game ||
    state.isFinished ||
    state.gameOver ||
    state.chapterLoading ||
    state.dialogUiHidden ||
    !state.waitingInput ||
    state.dialog.typing ||
    state.dialog.continueLabel ||
    state.inputGate.active ||
    state.choiceGate.active
  ) {
    return;
  }

  const expectedSceneId = state.currentSceneId;
  const expectedActionIndex = state.actionIndex;
  const tryAdvance = () => {
    playerAutoAdvanceTimer = undefined;
    const current = useVNStore.getState();
    if (
      !runtimeGameSettings.autoPlayEnabled ||
      currentDialogueHasAuthoredAutoAdvance ||
      current.currentSceneId !== expectedSceneId ||
      current.actionIndex !== expectedActionIndex ||
      !current.waitingInput ||
      current.dialog.typing ||
      current.dialog.continueLabel ||
      current.inputGate.active ||
      current.choiceGate.active ||
      current.isFinished ||
      current.gameOver ||
      current.chapterLoading
    ) {
      return;
    }
    if (playerAutoPlayPaused || current.dialogUiHidden || current.busy) {
      playerAutoAdvanceTimer = storyClock.set(tryAdvance, 120);
      return;
    }
    handleAdvance();
  };
  playerAutoAdvanceTimer = storyClock.set(tryAdvance, runtimeGameSettings.autoPlayDelayMs);
}

type IdleCallbackWindow = Window & {
  requestIdleCallback?: (callback: () => void, options?: { timeout?: number }) => number;
  cancelIdleCallback?: (handle: number) => void;
};

function cancelNextChapterWarm(): void {
  if (nextChapterWarmHandle === undefined) {
    return;
  }
  const idleWindow = window as IdleCallbackWindow;
  if (nextChapterWarmHandleKind === 'idle') {
    idleWindow.cancelIdleCallback?.(nextChapterWarmHandle);
  } else {
    window.clearTimeout(nextChapterWarmHandle);
  }
  nextChapterWarmHandle = undefined;
  nextChapterWarmHandleKind = undefined;
}

let cinematicRevision = 0;
const cinematicTimers = new Map<number, () => void>();
let cinematicTimerSequence = 0;
const activeSfx = new Set<HTMLAudioElement>();
let pendingBackground: { revision: number; complete: (ok: boolean) => void } | undefined;

/** Called by the decoded, painted background layer, never by an arbitrary delay. */
export function completeBackgroundTransition(revision: number, ok = true): void {
  if (pendingBackground?.revision !== revision) return;
  const pending = pendingBackground;
  pendingBackground = undefined;
  pending.complete(ok);
}

function cancelCinematic(timer: number) {
  cinematicTimers.get(timer)?.();
  cinematicTimers.delete(timer);
}

function scheduleCinematic(callback: () => void, delay: number, presentationTime = false): number {
  const revision = cinematicRevision;
  const game = useVNStore.getState().game;
  const token = ++cinematicTimerSequence;
  const run = () => {
    cinematicTimers.delete(token);
    if (revision !== cinematicRevision || useVNStore.getState().game !== game) return;
    callback();
  };
  const timer = presentationTime ? storyClock.set(run, delay) : window.setTimeout(run, delay);
  cinematicTimers.set(token, () => presentationTime ? storyClock.clear(timer) : window.clearTimeout(timer));
  return token;
}

function stopSoundEffects(): void {
  stopVoice();
  for (const audio of activeSfx) {
    audio.pause();
    audio.onended = null;
    audio.onerror = null;
  }
  activeSfx.clear();
}

function clearCinematics() {
  cinematicRevision += 1;
  for (const cancel of cinematicTimers.values()) cancel();
  cinematicTimers.clear();
  pendingBackground = undefined;
  if (useVNStore.getState().placeCaption?.automatic) useVNStore.getState().setPlaceCaption();
  useVNStore.getState().setAttack(undefined);
  stopSoundEffects();
}

function clearScreenEffect() {
  if (effectTimer) {
    storyClock.clear(effectTimer);
    effectTimer = undefined;
  }
  if (effectFrame !== undefined) {
    window.cancelAnimationFrame(effectFrame);
    effectFrame = undefined;
  }
  useVNStore.getState().setEffect(undefined);
}

function clearTimers() {
  clearCinematics();
  clearScreenEffect();
  if (useVNStore.getState().placeCaption?.centered || useVNStore.getState().placeCaption?.automatic) {
    useVNStore.getState().setPlaceCaption();
  }
  if (waitTimer) {
    storyClock.clear(waitTimer);
    waitTimer = undefined;
  }
  if (typeFrame !== undefined) {
    window.cancelAnimationFrame(typeFrame);
    typeFrame = undefined;
  }
  if (autoAdvanceTimer) {
    storyClock.clear(autoAdvanceTimer);
    autoAdvanceTimer = undefined;
  }
  clearPlayerAutoAdvance();
  currentDialogueHasAuthoredAutoAdvance = false;
  cancelNextChapterWarm();
  if (choiceTimer) {
    storyClock.clear(choiceTimer);
    choiceTimer = undefined;
  }
  for (const timer of clearStickerTimers.values()) {
    window.clearTimeout(timer);
  }
  clearStickerTimers.clear();
  for (const timer of flinchTimers.values()) {
    storyClock.clear(timer);
  }
  flinchTimers.clear();
  // Finish motions now so a remounted actor never replays a stale one.
  for (const { timer, finish } of [...motionTimers.values()]) {
    storyClock.clear(timer);
    finish();
  }
  motionTimers.clear();
}

function clearObjectUrls() {
  for (const url of objectUrls) {
    imageResources.invalidate(url);
    URL.revokeObjectURL(url);
  }
  objectUrls = [];
}

function extractYouTubeVideoId(url: string): string | undefined {
  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    return undefined;
  }

  const host = parsed.hostname.replace(/^www\./i, '').toLowerCase();
  const isYouTubeHost = host === 'youtu.be' || host.endsWith('youtube.com') || host.endsWith('youtube-nocookie.com');
  if (!isYouTubeHost) {
    return undefined;
  }

  if (host === 'youtu.be') {
    const shortId = parsed.pathname.split('/').filter(Boolean)[0];
    return shortId || undefined;
  }

  if (parsed.pathname === '/watch') {
    const watchId = parsed.searchParams.get('v') ?? undefined;
    return watchId || undefined;
  }

  const segments = parsed.pathname.split('/').filter(Boolean);
  if (segments.length >= 2 && ['embed', 'shorts', 'live'].includes(segments[0])) {
    return segments[1] || undefined;
  }

  return undefined;
}

function ensureYouTubePlayerHost(): HTMLElement {
  let host = document.getElementById(YOUTUBE_PLAYER_HOST_ID);
  if (!host) {
    host = document.createElement('div');
    host.id = YOUTUBE_PLAYER_HOST_ID;
    host.style.position = 'fixed';
    host.style.left = '-10000px';
    host.style.top = '-10000px';
    host.style.width = '1px';
    host.style.height = '1px';
    host.style.opacity = '0';
    host.style.pointerEvents = 'none';
    document.body.appendChild(host);
  }
  return host;
}

async function loadYouTubeApi(): Promise<YouTubeGlobal> {
  if (window.YT?.Player) {
    return window.YT;
  }
  if (youtubeApiPromise) {
    return youtubeApiPromise;
  }

  youtubeApiPromise = new Promise<YouTubeGlobal>((resolve, reject) => {
    const previousHandler = window.onYouTubeIframeAPIReady;
    window.onYouTubeIframeAPIReady = () => {
      previousHandler?.();
      if (!window.YT?.Player) {
        reject(new Error('YouTube API loaded without Player'));
        return;
      }
      resolve(window.YT);
    };

    const existing = document.querySelector(`script[src="${YOUTUBE_IFRAME_API_URL}"]`);
    if (existing) {
      return;
    }

    const script = document.createElement('script');
    script.src = YOUTUBE_IFRAME_API_URL;
    script.async = true;
    script.onerror = () => reject(new Error('Failed to load YouTube iframe API'));
    document.head.appendChild(script);
  }).catch((error) => {
    youtubeApiPromise = undefined;
    throw error;
  });

  return youtubeApiPromise;
}

function clearAudioFade(audio: HTMLAudioElement) {
  const timer = bgmFadeTimers.get(audio);
  if (timer === undefined) {
    return;
  }
  window.cancelAnimationFrame(timer);
  bgmFadeTimers.delete(audio);
}

function fadeAudioVolume(
  audio: HTMLAudioElement,
  targetVolume: number,
  durationMs: number,
  onComplete?: () => void,
) {
  clearAudioFade(audio);
  const initialVolume = audio.volume;
  if (initialVolume === targetVolume) {
    onComplete?.();
    return;
  }
  const startedAt = performance.now();
  const tick = (timestamp: number) => {
    // A shared animation-frame timestamp can precede setup later in that frame.
    const progress = Math.min(1, Math.max(0, (timestamp - startedAt) / durationMs));
    audio.volume = initialVolume + (targetVolume - initialVolume) * progress;
    if (progress < 1) {
      bgmFadeTimers.set(audio, window.requestAnimationFrame(tick));
      return;
    }
    bgmFadeTimers.delete(audio);
    onComplete?.();
  };
  bgmFadeTimers.set(audio, window.requestAnimationFrame(tick));
}

function stopAudioBgm() {
  const activeAudio = bgmAudio;
  bgmAudio = undefined;
  if (activeAudio) {
    clearAudioFade(activeAudio);
    activeAudio.pause();
  }
  [...bgmFadeTimers.keys()].forEach((audio) => {
    clearAudioFade(audio);
    audio.pause();
  });
}

function stopYouTubeBgm() {
  youtubePlayer?.stopVideo?.();
}

async function playYouTubeMusic(videoId: string) {
  bgmNeedsUnlock = true;
  try {
    const YT = await loadYouTubeApi();
    const host = ensureYouTubePlayerHost();
    const onReady = () => {
      if (bgmCurrentKind !== 'youtube' || bgmCurrentKey !== videoId) {
        return;
      }
      youtubePlayer?.setVolume?.(Math.round(runtimeGameSettings.bgmVolume * 100));
      youtubePlayer?.playVideo?.();
    };
    const onStateChange = (event: { data: number }) => {
      const playingState = window.YT?.PlayerState?.PLAYING;
      if (typeof playingState === 'number' && event.data === playingState) {
        bgmNeedsUnlock = false;
      }
    };
    const onError = () => {
      bgmNeedsUnlock = true;
    };

    if (!youtubePlayer) {
      youtubePlayer = new YT.Player(host, {
        width: '1',
        height: '1',
        videoId,
        playerVars: {
          autoplay: 1,
          controls: 0,
          disablekb: 1,
          fs: 0,
          rel: 0,
          loop: 1,
          playlist: videoId,
          playsinline: 1,
          origin: window.location.origin,
        },
        events: {
          onReady,
          onStateChange,
          onError,
          onAutoplayBlocked: onError,
        },
      });
      return;
    }

    youtubePlayer.loadVideoById?.(videoId);
    youtubePlayer.setVolume?.(Math.round(runtimeGameSettings.bgmVolume * 100));
    youtubePlayer.playVideo?.();
  } catch {
    bgmNeedsUnlock = true;
  }
}

function resetSession() {
  storySessionRevision += 1;
  clearTimers();
  pendingChoiceRecovery = undefined;
  choiceRecoveryTrail = [];
  clearObjectUrls();
  resetLive2DLoadTracker();
  setAutosaveScopeKey(LEGACY_AUTOSAVE_KEY);
  preparedChapters = [];
  storyChapterCatalogue.clear();
  storyChapterNext.clear();
  activeChapterIndex = 0;
  preloadedAssetUrls = new Set<string>();
  runtimeMode = undefined;
  urlGameRootBase = '';
  zipYamlByPathKey = new Map<string, JSZip.JSZipObject>();
  zipBlobAssetMap = {};
  zipAssetUrlByKey = new Map<string, string>();
  yamlTextCache = new Map<string, Promise<string | undefined>>();
  screenplayDocuments = undefined;
  yamlExistenceCache = new Map<string, Promise<boolean>>();
  parsedConfigCache = undefined;
  parsedConfigPromise = undefined;
  parsedBaseCache = new Map<string, Promise<ParsedBaseYaml | undefined>>();
  parsedChapterCache = new Map<string, Promise<ParsedChapterYaml>>();
  resolvedChapterGameCache = new Map<string, Promise<GameData>>();
  useVNStore.getState().setChapterMeta(0, 0);
  useVNStore.getState().setChapterLoading(false, 0);
  useVNStore.getState().setError(undefined);
  useVNStore.getState().resetPresentation();
  useVNStore.getState().clearVideoCutscene();
  bgmNeedsUnlock = false;
  playMusic(undefined);
}

function resolveAssetWithOverrides(baseUrl: string, path: string, overrides: Record<string, string>): string {
  const normalized = normalizeAssetKey(path);
  const normalizedLower = normalized.toLowerCase();
  if (overrides[path]) {
    return overrides[path];
  }
  if (overrides[normalized]) {
    return overrides[normalized];
  }
  if (overrides[normalizedLower]) {
    return overrides[normalizedLower];
  }
  if (/^(blob:|data:|https?:)/i.test(path)) {
    return path;
  }
  if (/^root:\//i.test(path)) {
    return new URL(path.slice('root:'.length), window.location.origin).toString();
  }
  try {
    return new URL(path, baseUrl).toString();
  } catch {
    return path;
  }
}

function resolveAsset(baseUrl: string, path: string): string {
  return resolveAssetWithOverrides(baseUrl, path, useVNStore.getState().assetOverrides);
}

/** Extensions a browser will play in a <video> element; everything else is a picture. */
const VIDEO_FILE = /\.(mp4|webm|mov|m4v|ogv)(\?|#|$)/i;

/** A message's attachment, with its path turned into a URL the view can use directly. */
function resolveMessageMedia(baseUrl: string, media: PhoneMediaSource | undefined): PhoneMedia | undefined {
  if (!media) return undefined;
  const source = typeof media === 'string' ? { src: media } : media;
  if (!source.src.trim()) return undefined;
  return {
    src: resolveAsset(baseUrl, source.src),
    kind: source.kind ?? (VIDEO_FILE.test(source.src) ? 'video' : 'image'),
    ...(source.alt ? { alt: source.alt } : {}),
  };
}

/**
 * The profile picture beside someone's messages.
 *
 * A messenger shows the same portrait across lines, regardless of stage expression.
 */
function resolveMessageAvatar(game: GameData, baseUrl: string, speakerId?: string): string | undefined {
  const portrait = phoneAvatarPath(speakerId ? game.assets.characters[speakerId] : undefined);
  return portrait ? resolveAsset(baseUrl, portrait) : undefined;
}

function isJsonAsset(path: string): boolean {
  return /\.json$/i.test(path);
}

function isMoc3Asset(path: string): boolean {
  return /\.moc3$/i.test(path);
}

function isLive2DModelJsonAsset(path: string): boolean {
  return /\.model3\.json$/i.test(path);
}

function shouldFetchPreloadAsset(path: string): boolean {
  return isJsonAsset(path) || isMoc3Asset(path);
}

function normalizeAbsoluteAssetUrl(path: string): string {
  if (/^\/(https?:|blob:|data:)/i.test(path)) {
    return path.slice(1);
  }
  return path;
}

function makePreloadQueueKey(path: string): string {
  if (/^data:/i.test(path)) {
    return path;
  }
  if (/^(blob:|https?:)/i.test(path)) {
    return normalizeAbsoluteAssetUrl(path);
  }
  return normalizeAssetKey(path).toLowerCase();
}

function resolveLive2DReferencePath(parentPath: string, rawRef: string): string {
  const ref = rawRef.trim();
  if (!ref) {
    return ref;
  }
  if (/^(blob:|data:|https?:)/i.test(ref)) {
    return ref;
  }
  if (/^(https?:|blob:)/i.test(parentPath)) {
    try {
      return new URL(ref, parentPath).toString();
    } catch {
      return ref;
    }
  }
  const parentNormalized = normalizeAssetKey(parentPath);
  const parentDir = parentNormalized.includes('/') ? parentNormalized.slice(0, parentNormalized.lastIndexOf('/') + 1) : '';
  if (ref.startsWith('/')) {
    return ref;
  }
  return collapsePathDots(`${parentDir}${ref}`);
}

function collectLive2DDependencyPathsFromModelJson(rawJson: string): string[] {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawJson);
  } catch {
    return [];
  }
  if (!isRecord(parsed)) {
    return [];
  }

  const fileRefs = parsed.FileReferences;
  if (!isRecord(fileRefs)) {
    return [];
  }

  const dependencies = new Set<string>();
  const append = (value: unknown) => {
    if (typeof value !== 'string') {
      return;
    }
    const normalized = value.trim();
    if (!normalized) {
      return;
    }
    dependencies.add(normalized);
  };

  append(fileRefs.Moc);
  append(fileRefs.Physics);
  append(fileRefs.Pose);
  append(fileRefs.UserData);
  append(fileRefs.DisplayInfo);

  if (Array.isArray(fileRefs.Textures)) {
    for (const texture of fileRefs.Textures) {
      append(texture);
    }
  }

  if (Array.isArray(fileRefs.Expressions)) {
    for (const expression of fileRefs.Expressions) {
      if (!isRecord(expression)) {
        continue;
      }
      append(expression.File);
    }
  }

  if (isRecord(fileRefs.Motions)) {
    for (const motionGroup of Object.values(fileRefs.Motions)) {
      if (!Array.isArray(motionGroup)) {
        continue;
      }
      for (const motion of motionGroup) {
        if (!isRecord(motion)) {
          continue;
        }
        append(motion.File);
        append(motion.Sound);
      }
    }
  }

  return [...dependencies];
}

function collectVisibleLive2DLoadKeys(): string[] {
  const state = useVNStore.getState();
  const visible = new Set(state.visibleCharacterIds);
  const keys: string[] = [];
  const positions: Position[] = ['left', 'center', 'right'];
  for (const position of positions) {
    const slot = state.characters[position];
    if (!slot || slot.kind !== 'live2d') {
      continue;
    }
    if (!visible.has(slot.id)) {
      continue;
    }
    keys.push(buildLive2DLoadKey(slot));
  }
  return keys;
}

async function waitForVisibleLive2DReady(chapterLabel: string): Promise<void> {
  const keys = collectVisibleLive2DLoadKeys();
  if (keys.length === 0) {
    return;
  }
  useVNStore.getState().setChapterLoading(true, 0.99, `${chapterLabel} preparing Live2D...`);
  const waited = await waitForLive2DLoad(keys, LIVE2D_READY_TIMEOUT_MS);
  if (waited.timedOut) {
    console.warn(`[YAVN] Live2D ready wait timed out: ${waited.resolved}/${waited.total}`);
  }
}

async function waitForVisibleStaticImagesReady(chapterLabel: string): Promise<void> {
  useVNStore.getState().setChapterLoading(true, 0.99, `${chapterLabel} preparing images...`);
  const waited = await waitForVisibleStaticImages(document, STATIC_IMAGE_READY_TIMEOUT_MS);
  if (waited.timedOut || waited.error > 0) {
    console.warn(
      `[YAVN] Static image ready wait incomplete: ${waited.ready}/${waited.total}` +
        (waited.timedOut ? ' (timed out)' : ''),
    );
  }
}

function buildCharacterSlot(
  baseUrl: string,
  id: string,
  basePath: string,
  character: GameData['assets']['characters'][string],
  emotion?: string,
  framing?: string,
  authoredEnter?: CharacterEnterEffect | CharacterEnterOptions,
): CharacterSlot {
  const source = resolveAsset(baseUrl, basePath);
  const resolvedFraming = resolveCharacterFraming(character, framing);
  const calibration = resolveCharacterCalibration(character.calibration);
  const enter = normalizeCharacterEnter(authoredEnter);
  if (isJsonAsset(basePath) || isJsonAsset(source)) {
    return {
      id,
      kind: 'live2d',
      source,
      emotion,
      facing: character.facing,
      placement: character.placement ?? 'stage-bottom',
      framing: resolvedFraming,
      calibration,
      ...enter,
    };
  }
  return {
    id,
    kind: 'image',
    source,
    emotion,
    facing: character.facing,
    placement: character.placement ?? 'stage-bottom',
    framing: resolvedFraming,
    calibration,
    ...enter,
  };
}

function toCssLength(value: StickerLength | undefined, fallback: string): string {
  if (typeof value === 'number') {
    return `${value}%`;
  }
  if (typeof value === 'string') {
    const trimmed = value.trim();
    return trimmed.length > 0 ? trimmed : fallback;
  }
  return fallback;
}

function toCssSize(value: StickerLength | undefined): string | undefined {
  if (typeof value === 'number') {
    return `${value}%`;
  }
  if (typeof value === 'string') {
    const trimmed = value.trim();
    return trimmed.length > 0 ? trimmed : undefined;
  }
  return undefined;
}

function clampOpacity(value: number | undefined): number {
  if (typeof value !== 'number' || Number.isNaN(value)) {
    return 1;
  }
  return Math.max(0, Math.min(1, value));
}

function clampStickerTiming(value: number | undefined, fallback: number): number {
  if (typeof value !== 'number' || Number.isNaN(value)) {
    return fallback;
  }
  return Math.max(0, Math.min(5000, Math.floor(value)));
}

function clampStickerInputLockMs(value: number | undefined): number {
  if (typeof value !== 'number' || Number.isNaN(value)) {
    return 0;
  }
  return Math.max(0, Math.min(60000, Math.floor(value)));
}

function clampSayWaitMs(value: number | undefined): number {
  if (typeof value !== 'number' || Number.isNaN(value)) {
    return 0;
  }
  return Math.max(0, Math.min(60000, Math.floor(value)));
}

function normalizeStickerEnter(
  enter: StickerEnterEffect | StickerEnterOptions | undefined,
): Pick<StickerSlot, 'enterEffect' | 'enterDuration' | 'enterEasing' | 'enterDelay'> {
  if (!enter) {
    return {
      enterEffect: DEFAULT_STICKER_ENTER_EFFECT,
      enterDuration: DEFAULT_STICKER_ENTER_DURATION,
      enterEasing: DEFAULT_STICKER_ENTER_EASING,
      enterDelay: DEFAULT_STICKER_ENTER_DELAY,
    };
  }

  if (typeof enter === 'string') {
    return {
      enterEffect: enter,
      enterDuration: DEFAULT_STICKER_ENTER_DURATION,
      enterEasing: DEFAULT_STICKER_ENTER_EASING,
      enterDelay: DEFAULT_STICKER_ENTER_DELAY,
    };
  }

  const easing = typeof enter.easing === 'string' && enter.easing.trim().length > 0 ? enter.easing.trim() : DEFAULT_STICKER_ENTER_EASING;
  return {
    enterEffect: enter.effect ?? DEFAULT_STICKER_ENTER_EFFECT,
    enterDuration: DEFAULT_STICKER_ENTER_DURATION,
    enterEasing: easing,
    enterDelay: clampStickerTiming(enter.delay, DEFAULT_STICKER_ENTER_DELAY),
  };
}

function normalizeStickerLeave(
  leave: StickerLeaveEffect | StickerLeaveOptions | undefined,
): Pick<StickerSlot, 'leaveEffect' | 'leaveDuration' | 'leaveEasing' | 'leaveDelay'> {
  if (!leave) {
    return {
      leaveEffect: DEFAULT_STICKER_LEAVE_EFFECT,
      leaveDuration: DEFAULT_STICKER_LEAVE_DURATION,
      leaveEasing: DEFAULT_STICKER_LEAVE_EASING,
      leaveDelay: DEFAULT_STICKER_LEAVE_DELAY,
    };
  }

  if (typeof leave === 'string') {
    return {
      leaveEffect: leave,
      leaveDuration: DEFAULT_STICKER_LEAVE_DURATION,
      leaveEasing: DEFAULT_STICKER_LEAVE_EASING,
      leaveDelay: DEFAULT_STICKER_LEAVE_DELAY,
    };
  }

  const easing = typeof leave.easing === 'string' && leave.easing.trim().length > 0 ? leave.easing.trim() : DEFAULT_STICKER_LEAVE_EASING;
  return {
    leaveEffect: leave.effect ?? DEFAULT_STICKER_LEAVE_EFFECT,
    leaveDuration: DEFAULT_STICKER_LEAVE_DURATION,
    leaveEasing: easing,
    leaveDelay: clampStickerTiming(leave.delay, DEFAULT_STICKER_LEAVE_DELAY),
  };
}

function buildStickerSlot(
  baseUrl: string,
  id: string,
  imagePath: string,
  placement: {
    x?: StickerLength;
    y?: StickerLength;
    width?: StickerLength;
    height?: StickerLength;
    anchorX?: StickerSlot['anchorX'];
    anchorY?: StickerSlot['anchorY'];
    rotate?: number;
    opacity?: number;
    zIndex?: number;
    enter?: StickerEnterEffect | StickerEnterOptions;
    inputLockMs?: number;
  },
  previous?: StickerSlot,
): StickerSlot {
  const enter = normalizeStickerEnter(placement.enter);
  const leave = normalizeStickerLeave(undefined);
  return {
    id,
    source: resolveAsset(baseUrl, imagePath),
    x: toCssLength(placement.x, previous?.x ?? '50%'),
    y: toCssLength(placement.y, previous?.y ?? '50%'),
    width: placement.width === undefined ? previous?.width : toCssSize(placement.width),
    height: placement.height === undefined ? previous?.height : toCssSize(placement.height),
    anchorX: placement.anchorX ?? previous?.anchorX ?? 'center',
    anchorY: placement.anchorY ?? previous?.anchorY ?? 'center',
    rotate: placement.rotate ?? previous?.rotate ?? 0,
    opacity: clampOpacity(placement.opacity ?? previous?.opacity),
    zIndex: placement.zIndex ?? previous?.zIndex ?? 0,
    enterEffect: enter.enterEffect,
    enterDuration: enter.enterDuration,
    enterEasing: enter.enterEasing,
    enterDelay: enter.enterDelay,
    leaveEffect: leave.leaveEffect,
    leaveDuration: leave.leaveDuration,
    leaveEasing: leave.leaveEasing,
    leaveDelay: leave.leaveDelay,
    leaving: false,
    renderKey: ++stickerRenderKeySeed,
  };
}

function parseClearStickerTarget(target: string | { id: string; leave?: StickerLeaveEffect | StickerLeaveOptions }): {
  id: string;
  leave?: StickerLeaveEffect | StickerLeaveOptions;
} {
  if (typeof target === 'string') {
    return { id: target };
  }
  return { id: target.id, leave: target.leave };
}

function cancelStickerClearTimer(id: string) {
  const timer = clearStickerTimers.get(id);
  if (typeof timer === 'number') {
    window.clearTimeout(timer);
    clearStickerTimers.delete(id);
  }
}

const STAGE_ORDER: Record<Position, number> = { left: 0, center: 1, right: 2 };
// Distances are in container width (cqw) and are a multiplier on the character's own scale.
const MOVE_SHAPES: Record<Exclude<CharacterMoveStyle, 'reset' | 'flinch' | 'exit'>, { x: number; scale: number; cameraScale: number }> = {
  approach: { x: 8, scale: 1.05, cameraScale: 1.12 },
  lunge: { x: 13, scale: 1.09, cameraScale: 1.2 },
  retreat: { x: -7, scale: 0.96, cameraScale: 0.9 },
};
export const MOVE_DURATIONS: Record<CharacterMoveStyle, number> = {
  approach: 720,
  lunge: 260,
  retreat: 620,
  flinch: 280,
  exit: 760,
  reset: 520,
};

function findCharacterPosition(id: string): Position | undefined {
  const characters = useVNStore.getState().characters;
  return (Object.keys(characters) as Position[]).find((position) => characters[position]?.id === id);
}

/** -1 = screen left, 1 = screen right, 0 = straight at the camera. */
function resolveMoveDirection(moverPosition: Position, toward?: string): number {
  if (toward === 'camera') return 0;
  const targetPosition = toward ? findCharacterPosition(toward) : undefined;
  if (targetPosition && targetPosition !== moverPosition) {
    return Math.sign(STAGE_ORDER[targetPosition] - STAGE_ORDER[moverPosition]);
  }
  return Math.sign(STAGE_ORDER.center - STAGE_ORDER[moverPosition]);
}

/** Applies stage blocking and returns how long the motion takes to land. */
function applyCharacterMove(move: CharacterMoveDirective): number {
  const style = move.style ?? 'approach';
  const store = useVNStore.getState();
  const pending = flinchTimers.get(move.id);
  if (pending) {
    storyClock.clear(pending);
    flinchTimers.delete(move.id);
  }
  if (style === 'reset') {
    store.setCharacterStance(move.id, undefined);
    releaseCharacterMotion(move.id);
    return MOVE_DURATIONS.reset;
  }
  const moverPosition = findCharacterPosition(move.id);
  if (!moverPosition) return 0;
  const direction = resolveMoveDirection(moverPosition, move.toward);
  if (style === 'flinch') {
    const previous = store.characterStances[move.id];
    const awayFrom = direction === 0 ? 0 : -direction;
    store.setCharacterStance(move.id, {
      x: (previous?.x ?? 0) + awayFrom * 2.4,
      scale: (previous?.scale ?? 1) * 0.97,
      style: 'flinch',
    });
    const timer = storyClock.set(() => {
      flinchTimers.delete(move.id);
      if (previous) {
        useVNStore.getState().setCharacterStance(move.id, { x: previous.x, scale: previous.scale, style: previous.style });
      } else {
        useVNStore.getState().setCharacterStance(move.id, undefined);
      }
    }, 160);
    flinchTimers.set(move.id, timer);
    return MOVE_DURATIONS.flinch;
  }
  if (style === 'exit') {
    // Walk off the nearest edge, away from whoever they are leaving.
    const away = move.toward && direction !== 0
      ? -direction
      : moverPosition === 'left' ? -1 : moverPosition === 'right' ? 1 : direction === 0 ? 1 : -direction;
    store.setCharacterStance(move.id, { x: away * 60, scale: 1, style: 'exit' });
    return MOVE_DURATIONS.exit;
  }
  const shape = MOVE_SHAPES[style];
  store.setCharacterStance(move.id, {
    x: direction === 0 ? 0 : shape.x * direction,
    scale: direction === 0 ? shape.cameraScale : shape.scale,
    style,
  });
  return MOVE_DURATIONS[style];
}

function releaseCharacterMotion(id: string) {
  const pending = motionTimers.get(id);
  if (pending) {
    storyClock.clear(pending.timer);
    motionTimers.delete(id);
  }
  useVNStore.getState().setCharacterMotion(id, undefined);
}

/** Plays a body-language preset on a staged character and returns how long it runs. */
export function applyCharacterMotion(id: string, motion: CharacterMotion, repeat = 1): number {
  if (!findCharacterPosition(id)) return 0;
  const pending = motionTimers.get(id);
  if (pending) {
    storyClock.clear(pending.timer);
    motionTimers.delete(id);
  }
  const plays = clampMotionRepeat(repeat);
  const duration = resolveMotionDuration(motion, plays);
  const hold = CHARACTER_MOTIONS[motion].hold === true;
  useVNStore.getState().setCharacterMotion(id, { motion, repeat: hold ? 1 : plays });
  const finish = () => {
    motionTimers.delete(id);
    const current = useVNStore.getState().characterMotions[id];
    if (current?.motion !== motion) return;
    if (hold) useVNStore.getState().setCharacterMotion(id, { motion, repeat: 1, settled: true });
    else useVNStore.getState().setCharacterMotion(id, undefined);
  };
  motionTimers.set(id, { timer: storyClock.set(finish, duration), finish });
  return duration;
}

/**
 * Line-start body language: an explicit `motion` moves the speaker; otherwise a character's
 * `emotionMotions` entry fires when this line switches them into that emotion.
 */
function playLineMotions(
  game: GameData,
  speakerId: string | undefined,
  motion: CharacterMotion | undefined,
  refs: Array<{ id: string; emotion?: string }>,
  previousEmotions: Map<string, string | undefined>,
) {
  if (suppressResumedLineMotion) {
    suppressResumedLineMotion = false;
    return;
  }
  if (speakerId && motion) applyCharacterMotion(speakerId, motion);
  for (const ref of refs) {
    if (!ref.emotion || (motion && ref.id === speakerId)) continue;
    if (previousEmotions.get(ref.id) === ref.emotion) continue;
    const implied = game.assets.characters[ref.id]?.emotionMotions?.[ref.emotion];
    if (implied) applyCharacterMotion(ref.id, implied);
  }
}

function snapshotEmotions(refs: Array<{ id: string }>): Map<string, string | undefined> {
  return new Map(refs.map((ref) => [ref.id, getVisibleCharacterEmotion(ref.id)]));
}

function clearStickerWithLeave(id: string, leave?: StickerLeaveEffect | StickerLeaveOptions): void {
  if (id === 'all') {
    const stickerIds = Object.keys(useVNStore.getState().stickers);
    for (const stickerId of stickerIds) {
      clearStickerWithLeave(stickerId, leave);
    }
    return;
  }

  const sticker = useVNStore.getState().stickers[id];
  if (!sticker || sticker.leaving) {
    return;
  }
  cancelStickerClearTimer(id);
  const normalizedLeave = normalizeStickerLeave(leave);
  if (normalizedLeave.leaveEffect === 'none') {
    useVNStore.getState().clearSticker(id);
    return;
  }

  useVNStore.getState().setSticker(beginStickerLeave(sticker, normalizedLeave));

  const totalMs = Math.max(0, normalizedLeave.leaveDelay + normalizedLeave.leaveDuration);
  const timer = window.setTimeout(() => {
    clearStickerTimers.delete(id);
    useVNStore.getState().clearSticker(id);
  }, totalMs);
  clearStickerTimers.set(id, timer);
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function rewriteLive2DModelJson(raw: string, resolveRef: (relativePath: string) => string | undefined): string | undefined {
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return undefined;
  }
  if (!isRecord(parsed)) {
    return undefined;
  }

  const fileRefs = parsed.FileReferences;
  if (!isRecord(fileRefs)) {
    return undefined;
  }

  let changed = false;
  const resolveString = (value: unknown): string | undefined => {
    if (typeof value !== 'string' || /^(blob:|data:|https?:)/i.test(value)) {
      return undefined;
    }
    return resolveRef(value);
  };
  const rewriteStringField = (container: Record<string, unknown>, key: string) => {
    const next = resolveString(container[key]);
    if (next && next !== container[key]) {
      container[key] = next;
      changed = true;
    }
  };

  rewriteStringField(fileRefs, 'Moc');
  rewriteStringField(fileRefs, 'Physics');
  rewriteStringField(fileRefs, 'Pose');
  rewriteStringField(fileRefs, 'UserData');
  rewriteStringField(fileRefs, 'DisplayInfo');

  const textures = fileRefs.Textures;
  if (Array.isArray(textures)) {
    const rewrittenTextures = textures.map((entry) => resolveString(entry) ?? entry);
    fileRefs.Textures = rewrittenTextures;
    if (textures.some((entry, idx) => rewrittenTextures[idx] !== entry)) {
      changed = true;
    }
  }

  const expressions = fileRefs.Expressions;
  if (Array.isArray(expressions)) {
    for (const expression of expressions) {
      if (!isRecord(expression)) {
        continue;
      }
      rewriteStringField(expression, 'File');
    }
  }

  const motions = fileRefs.Motions;
  if (isRecord(motions)) {
    for (const motionGroup of Object.values(motions)) {
      if (!Array.isArray(motionGroup)) {
        continue;
      }
      for (const motion of motionGroup) {
        if (!isRecord(motion)) {
          continue;
        }
        rewriteStringField(motion, 'File');
        rewriteStringField(motion, 'Sound');
      }
    }
  }

  return changed ? JSON.stringify(parsed) : undefined;
}

function parseCharacterRef(raw?: string): { id?: string; emotion?: string } {
  if (!raw) {
    return {};
  }
  const trimmed = raw.trim();
  if (!trimmed) {
    return {};
  }
  const [id, emotion] = trimmed.split('.', 2);
  if (!id) {
    return {};
  }
  return { id, emotion };
}

function stageDeclaredCharacter(game: GameData, baseUrl: string, char: CharAction['char']): boolean {
  const state = useVNStore.getState();
  const position = resolveAutoCharacterPosition(state.characters, char.id, char.position);
  if (!position) {
    state.setError({ message: `자동 배치 공간이 없습니다: ${char.id}. 세 슬롯이 모두 사용 중이면 position으로 교체할 자리를 지정하세요.` });
    return false;
  }
  const definition = game.assets.characters[char.id];
  const path = char.emotion ? definition.emotions?.[char.emotion] ?? definition.base : definition.base;
  // Someone who walked off with `move: exit` keeps that stance on their id. Placing them again
  // is a fresh entrance, so the walk-off must not carry over and leave them past the edge.
  if (state.characterStances[char.id]?.style === 'exit') state.setCharacterStance(char.id, undefined);
  pendingEntrances.add(char.id);
  state.setCharacter(position, buildCharacterSlot(baseUrl, char.id, path, definition, char.emotion, char.framing, char.enter));
  return true;
}

function getStagedCharacterIds(): string[] {
  const { characters, visibleCharacterIds } = useVNStore.getState();
  const staged = (['left', 'center', 'right'] as const)
    .map((position) => characters[position]?.id)
    .filter((id): id is string => Boolean(id));
  return castLeftWithPlace
    ? staged.filter((id) => visibleCharacterIds.includes(id) || pendingEntrances.has(id))
    : staged;
}

function resolveSpeakerDisplayName(
  id: string | undefined,
  game: GameData | undefined,
  vars: Record<string, RouteVarValue>,
): string | undefined {
  if (!id) return undefined;
  const name = game?.assets.characters[id]?.name;
  return name ? interpolateText(name, vars) || id : id;
}

function resolveLineSpeakerName(
  game: GameData,
  sceneId: string,
  vars: Record<string, RouteVarValue>,
  label: string | undefined,
  speakerId: string | undefined,
  channel: DialogueChannel,
): string | undefined {
  if (label) {
    const displayed = interpolateText(label, vars).trim();
    if (displayed) return displayed;
  }
  return resolveSpeakerDisplayName(speakerId, game, vars)
    ?? (channel === 'thought' ? resolvePlayerName(game, sceneId, vars) : undefined);
}

function resolveSayPresentation(
  char?: string,
  withChars?: string[],
  stagedCharacterIds: readonly string[] = [],
): {
  speakerId?: string;
  speakerName?: string;
  speakerEmotion?: string;
  visibleCharacterIds: string[];
  emotionRefs: Array<{ id: string; emotion?: string }>;
} {
  pendingEntrances.clear();
  const speaker = parseCharacterRef(char);
  const withRefs = (withChars ?? [])
    .map((raw) => parseCharacterRef(raw))
    .filter((ref): ref is { id: string; emotion?: string } => Boolean(ref.id));
  const visibleCharacterIds = resolveDialogueVisibleCharacterIds(
    castLeftWithPlace && speaker.id && !stagedCharacterIds.includes(speaker.id)
      ? [...stagedCharacterIds, speaker.id]
      : stagedCharacterIds,
    speaker.id,
    withChars === undefined ? undefined : withRefs.map((ref) => ref.id),
  );
  const emotionRefs = [
    ...(speaker.id ? [{ id: speaker.id, emotion: speaker.emotion }] : []),
    ...withRefs,
  ];
  const { game, routeVars } = useVNStore.getState();

  return {
    speakerId: speaker.id,
    speakerName: resolveSpeakerDisplayName(speaker.id, game, routeVars),
    speakerEmotion: speaker.emotion,
    visibleCharacterIds,
    emotionRefs,
  };
}

function resolveDialogueChannel(
  channel: DialogueChannel | undefined,
  speakerId: string | undefined,
): DialogueChannel {
  return channel ?? (speakerId ? 'dialogue' : 'narration');
}

function syncCharacterEmotions(
  game: GameData,
  baseUrl: string,
  refs: Array<{ id: string; emotion?: string }>,
) {
  const emotionById = new Map<string, string>();
  for (const ref of refs) {
    if (!ref.emotion) {
      continue;
    }
    emotionById.set(ref.id, ref.emotion);
  }
  if (emotionById.size === 0) {
    return;
  }

  const state = useVNStore.getState();
  const positions: Position[] = ['left', 'center', 'right'];
  for (const position of positions) {
    const slot = state.characters[position];
    if (!slot) {
      continue;
    }
    const emotion = emotionById.get(slot.id);
    if (!emotion) {
      continue;
    }
    const charDef = game.assets.characters[slot.id];
    if (!charDef) {
      continue;
    }
    const assetPath = charDef.emotions?.[emotion] ?? charDef.base;
    useVNStore
      .getState()
      .setCharacter(
        position,
        {
          ...buildCharacterSlot(baseUrl, slot.id, assetPath, charDef, emotion, slot.framing.name),
          enterEffect: slot.enterEffect,
          enterLayout: slot.enterLayout,
          enterDuration: slot.enterDuration,
          enterEasing: slot.enterEasing,
          enterDelay: slot.enterDelay,
        },
      );
  }
}

function syncCharacterFraming(game: GameData, characterId: string | undefined, framing: string | undefined) {
  if (!characterId || !framing) {
    return;
  }
  const charDef = game.assets.characters[characterId];
  if (!charDef) {
    return;
  }

  const positions: Position[] = ['left', 'center', 'right'];
  for (const position of positions) {
    const slot = useVNStore.getState().characters[position];
    if (!slot || slot.id !== characterId) {
      continue;
    }
    useVNStore.getState().setCharacter(position, {
      ...slot,
      framing: resolveCharacterFraming(charDef, framing),
    });
  }
}

function applyCameraDirective(camera: CameraDirective | undefined, speakerId?: string) {
  if (!camera) {
    return;
  }
  const fallbackSpeakerId = speakerId ?? useVNStore.getState().dialog.speakerId;
  useVNStore.getState().setCamera(resolveStageCameraState(camera, fallbackSpeakerId));
}

function resolveDialogCameraTargetId(
  camera: CameraDirective | undefined,
  speakerId?: string,
): string | undefined {
  if (!camera?.target || camera.target === 'group') {
    return undefined;
  }
  return camera.target === 'speaker' ? speakerId : camera.target;
}

function getVisibleCharacterEmotion(characterId?: string): string | undefined {
  if (!characterId) return undefined;
  return Object.values(useVNStore.getState().characters).find((slot) => slot?.id === characterId)
    ?.emotion;
}

type SaveProgressSource = 'none' | 'scoped' | 'manual' | 'chapter' | 'legacy';

type SaveProgressLoadResult = {
  save?: SaveProgress;
  source: SaveProgressSource;
};

function resolveSaveSlotKey(slot: SaveSlotKind): string {
  if (slot === 'manual') {
    return `${currentAutosaveKey}${MANUAL_SAVE_SUFFIX}`;
  }
  if (slot === 'manual2' || slot === 'manual3') {
    return `${currentAutosaveKey}${MANUAL_SAVE_SUFFIX}-${slot.slice(-1)}`;
  }
  if (slot === 'chapter') {
    return `${currentAutosaveKey}${CHAPTER_SAVE_SUFFIX}`;
  }
  if (slot === 'quick') {
    return `${currentAutosaveKey}${QUICK_SAVE_SUFFIX}`;
  }
  return currentAutosaveKey;
}

function resolveChoiceRecoveryKey(): string {
  return `${currentAutosaveKey}${CHOICE_RECOVERY_SUFFIX}`;
}

function resolveChoiceRecoveryTrailKey(): string {
  return `${currentAutosaveKey}${CHOICE_RECOVERY_TRAIL_SUFFIX}`;
}

function saveProgressToKey(key: string, payload: SaveProgress): boolean {
  try {
    localStorage.setItem(key, JSON.stringify(payload));
    return true;
  } catch {
    return false;
  }
}

function clearChoiceRecoveryPoint(): void {
  pendingChoiceRecovery = undefined;
  choiceRecoveryTrail = [];
  try {
    localStorage.removeItem(resolveChoiceRecoveryKey());
    localStorage.removeItem(resolveChoiceRecoveryTrailKey());
  } catch {
    // Ignore storage failures and keep the normal save slots available.
  }
}

function setChoiceRecoveryPoint(progress: SaveProgress): void {
  pendingChoiceRecovery = progress;
  saveProgressToKey(resolveChoiceRecoveryKey(), progress);
}

/** Same timeline: `prefix` was recorded on the way to `save`. */
function isRouteHistoryPrefix(prefix: RouteHistoryEntry[], history: RouteHistoryEntry[]): boolean {
  if (prefix.length > history.length) return false;
  return prefix.every((entry, index) => {
    const other = history[index];
    return entry.kind === other.kind && entry.key === other.key && entry.value === other.value
      && entry.sceneId === other.sceneId && entry.actionIndex === other.actionIndex;
  });
}

/**
 * Restoring (a slot, a map node, the last choice) keeps the choice trail that led to the
 * restored point and drops only checkpoints recorded after it. Clearing the whole trail
 * would leave a later death with nowhere to return to.
 */
function trimChoiceRecoveryTrail(save: SaveProgress): void {
  const depth = save.routeHistory.length;
  choiceRecoveryTrail = choiceRecoveryTrail.filter((checkpoint) =>
    checkpoint.progress.routeHistory.length <= depth
    && isRouteHistoryPrefix(checkpoint.progress.routeHistory, save.routeHistory));
  persistChoiceRecoveryTrail();
  const latest = choiceRecoveryTrail[choiceRecoveryTrail.length - 1]?.progress;
  if (latest) {
    setChoiceRecoveryPoint(latest);
    return;
  }
  pendingChoiceRecovery = undefined;
  try {
    localStorage.removeItem(resolveChoiceRecoveryKey());
  } catch {
    // Storage is optional; the trail in memory is already trimmed.
  }
}

function parseSaveProgress(raw: string | null): SaveProgress | undefined {
  if (!raw) {
    return undefined;
  }
  try {
    const parsed = JSON.parse(raw) as Partial<SaveProgress> & {
      schemaVersion?: unknown;
      savedAt?: unknown;
      gameTitle?: unknown;
      gameVersion?: unknown;
      chapterTitle?: unknown;
      sceneId?: string;
      actionIndex?: number;
      chapterPath?: unknown;
      backgroundAssetId?: unknown;
      sceneTime?: unknown;
      routeVars?: unknown;
      inventory?: unknown;
      routeHistory?: unknown;
      storyLog?: unknown;
      resolvedEndingId?: unknown;
      choiceAttempt?: unknown;
    };
    if (
      (parsed.schemaVersion !== undefined &&
        (typeof parsed.schemaVersion !== 'number' ||
          !Number.isInteger(parsed.schemaVersion) ||
          parsed.schemaVersion < 1 ||
          parsed.schemaVersion > SAVE_PROGRESS_SCHEMA_VERSION)) ||
      typeof parsed.sceneId !== 'string' ||
      parsed.sceneId.trim().length === 0 ||
      typeof parsed.actionIndex !== 'number' ||
      !Number.isInteger(parsed.actionIndex) ||
      parsed.actionIndex < 0
    ) {
      return undefined;
    }
    const routeVars: Record<string, RouteVarValue> = {};
    if (parsed.routeVars && typeof parsed.routeVars === 'object' && !Array.isArray(parsed.routeVars)) {
      for (const [key, value] of Object.entries(parsed.routeVars as Record<string, unknown>)) {
        if (typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean') {
          routeVars[key] = value;
        }
      }
    }
    const inventory: InventoryOwnedMap = {};
    if (parsed.inventory && typeof parsed.inventory === 'object' && !Array.isArray(parsed.inventory)) {
      for (const [key, value] of Object.entries(parsed.inventory as Record<string, unknown>)) {
        if (typeof value === 'boolean') {
          inventory[key] = value;
        }
      }
    }
    const routeHistory = Array.isArray(parsed.routeHistory)
      ? (parsed.routeHistory.filter((entry): entry is RouteHistoryEntry => {
          if (!entry || typeof entry !== 'object') {
            return false;
          }
          const value = entry as Partial<RouteHistoryEntry>;
          return (
            (value.kind === 'choice' || value.kind === 'input') &&
            typeof value.key === 'string' &&
            typeof value.value === 'string' &&
            (value.chapterPath === undefined || typeof value.chapterPath === 'string') &&
            typeof value.sceneId === 'string' &&
            typeof value.actionIndex === 'number'
          );
        }) as RouteHistoryEntry[])
      : [];
    const storyLog = Array.isArray(parsed.storyLog)
      ? parsed.storyLog
          .filter((entry): entry is StoryLogEntry => {
            if (!entry || typeof entry !== 'object') {
              return false;
            }
            const value = entry as Partial<StoryLogEntry>;
            const hasCursor =
              (value.chapterPath === undefined || typeof value.chapterPath === 'string') &&
              typeof value.sceneId === 'string' &&
              typeof value.actionIndex === 'number';
            if (!hasCursor) {
              return false;
            }
            if (value.kind === 'dialogue') {
              return (
                typeof value.text === 'string' &&
                (value.speaker === undefined || typeof value.speaker === 'string') &&
                (value.thread === undefined || typeof value.thread === 'string') &&
                (value.channel === undefined ||
                  value.channel === 'dialogue' ||
                  value.channel === 'narration' ||
                  value.channel === 'record' ||
                  value.channel === 'system' ||
                  value.channel === 'thought' ||
                  value.channel === 'action' ||
                  value.channel === 'message' ||
                  value.channel === 'card')
              );
            }
            return (
              (value.kind === 'choice' || value.kind === 'input') &&
              typeof value.prompt === 'string' &&
              typeof value.value === 'string'
            );
          })
          .slice(-MAX_STORY_LOG_ENTRIES)
      : [];
    const rawChoiceAttempt = parsed.choiceAttempt;
    const choiceAttempt = rawChoiceAttempt
      && typeof rawChoiceAttempt === 'object'
      && !Array.isArray(rawChoiceAttempt)
      && typeof (rawChoiceAttempt as Partial<ChoiceAttempt>).key === 'string'
      && typeof (rawChoiceAttempt as Partial<ChoiceAttempt>).value === 'string'
      && typeof (rawChoiceAttempt as Partial<ChoiceAttempt>).optionIndex === 'number'
      && Number.isInteger((rawChoiceAttempt as Partial<ChoiceAttempt>).optionIndex)
      && ((rawChoiceAttempt as Partial<ChoiceAttempt>).optionIndex ?? -1) >= 0
      ? {
          key: (rawChoiceAttempt as ChoiceAttempt).key,
          value: (rawChoiceAttempt as ChoiceAttempt).value,
          label: typeof (rawChoiceAttempt as ChoiceAttempt).label === 'string' ? (rawChoiceAttempt as ChoiceAttempt).label : undefined,
          optionIndex: (rawChoiceAttempt as ChoiceAttempt).optionIndex,
          ledToGameOver: (rawChoiceAttempt as Partial<ChoiceAttempt>).ledToGameOver === true,
        }
      : undefined;
    return {
      schemaVersion: SAVE_PROGRESS_SCHEMA_VERSION,
      savedAt: typeof parsed.savedAt === 'string' ? parsed.savedAt : undefined,
      gameTitle: typeof parsed.gameTitle === 'string' ? parsed.gameTitle : undefined,
      gameVersion: typeof parsed.gameVersion === 'string' ? parsed.gameVersion : undefined,
      ...(typeof parsed.chapterTitle === 'string' && parsed.chapterTitle.trim() ? { chapterTitle: parsed.chapterTitle } : {}),
      chapterIndex:
        typeof parsed.chapterIndex === 'number' &&
        Number.isInteger(parsed.chapterIndex) &&
        parsed.chapterIndex >= 0
          ? parsed.chapterIndex
          : 0,
      chapterPath:
        typeof parsed.chapterPath === 'string'
          ? normalizeGotoChapterTarget(parsed.chapterPath) ?? normalizeChapterPathKey(parsed.chapterPath)
          : undefined,
      ...(typeof parsed.sceneTime === 'string' && parsed.sceneTime.trim() ? { sceneTime: parsed.sceneTime } : {}),
      sceneId: parsed.sceneId,
      actionIndex: parsed.actionIndex,
      backgroundAssetId:
        typeof parsed.backgroundAssetId === 'string' && parsed.backgroundAssetId.trim().length > 0
          ? parsed.backgroundAssetId
          : undefined,
      routeVars,
      inventory,
      routeHistory,
      storyLog,
      resolvedEndingId: typeof parsed.resolvedEndingId === 'string' ? parsed.resolvedEndingId : undefined,
      choiceAttempt,
    };
  } catch {
    return undefined;
  }
}

function loadChoiceRecoveryTrail(): void {
  choiceRecoveryTrail = [];
  pendingChoiceRecovery = undefined;
  try {
    const raw = localStorage.getItem(resolveChoiceRecoveryTrailKey());
    const parsed = raw ? (JSON.parse(raw) as unknown) : undefined;
    if (!Array.isArray(parsed)) {
      return;
    }
    choiceRecoveryTrail = parsed.flatMap((entry): ChoiceRecoveryCheckpoint[] => {
      if (!entry || typeof entry !== 'object' || Array.isArray(entry)) {
        return [];
      }
      const candidate = entry as { key?: unknown; progress?: unknown };
      if (typeof candidate.key !== 'string' || candidate.key.trim().length === 0) {
        return [];
      }
      const progress = parseSaveProgress(JSON.stringify(candidate.progress));
      return progress ? [{ key: candidate.key, progress }] : [];
    });
  } catch {
    choiceRecoveryTrail = [];
  }
}

function persistChoiceRecoveryTrail(): void {
  try {
    localStorage.setItem(resolveChoiceRecoveryTrailKey(), JSON.stringify(choiceRecoveryTrail));
  } catch {
    // Keep the in-memory trail available for the current session.
  }
}

function recordChoiceRecoveryPoint(progress: SaveProgress): void {
  const choiceKey = progress.choiceAttempt?.key;
  if (!choiceKey) {
    setChoiceRecoveryPoint(progress);
    return;
  }
  const depth = progress.routeHistory.length;
  choiceRecoveryTrail = choiceRecoveryTrail.filter(
    (checkpoint) => checkpoint.progress.routeHistory.length < depth,
  );
  choiceRecoveryTrail.push({ key: choiceKey, progress });
  persistChoiceRecoveryTrail();
  setChoiceRecoveryPoint(progress);
}

function getChoiceRecoveryForGameOver(gameOver: GameOverDefinition): SaveProgress | undefined {
  const targetKey = gameOver.recoverToChoice?.trim();
  if (targetKey) {
    const targeted = [...choiceRecoveryTrail]
      .reverse()
      .find((checkpoint) => checkpoint.key === targetKey)?.progress;
    if (targeted && validateSaveForCurrentGame(targeted)) {
      return targeted;
    }
  }
  return getChoiceRecoveryProgress();
}

function loadProgressByKey(key: string): SaveProgress | undefined {
  try {
    const raw = localStorage.getItem(key);
    const progress = parseSaveProgress(raw);
    if (progress && raw) {
      const stored = JSON.parse(raw) as { schemaVersion?: unknown };
      if (stored.schemaVersion !== SAVE_PROGRESS_SCHEMA_VERSION) {
        saveProgressToKey(key, progress);
      }
    }
    return progress;
  } catch {
    return undefined;
  }
}

type GameSaveIdentity = {
  title: string;
  version?: string;
};

function normalizeGameVersion(version: string | undefined): string | undefined {
  const normalized = version?.trim();
  return normalized ? normalized : undefined;
}

function isSaveCompatibleWithGameIdentity(save: SaveProgress, identity: GameSaveIdentity): boolean {
  if (save.gameTitle && save.gameTitle !== identity.title) {
    return false;
  }
  const savedVersion = normalizeGameVersion(save.gameVersion);
  const currentVersion = normalizeGameVersion(identity.version);
  return !savedVersion || !currentVersion || savedVersion === currentVersion;
}

/** Same game (title), any authored version. Older versions are loadable after the player is told. */
function isSameGameAsIdentity(save: SaveProgress, identity: Partial<GameSaveIdentity>): boolean {
  return !save.gameTitle || !identity.title || save.gameTitle === identity.title;
}

function isSameGameSave(save: SaveProgress): boolean {
  const game = useVNStore.getState().game;
  return Boolean(game) && isSameGameAsIdentity(save, { title: game!.meta.title });
}

function isVersionMismatch(save: SaveProgress, version: string | undefined): boolean {
  const saved = normalizeGameVersion(save.gameVersion);
  const current = normalizeGameVersion(version);
  return Boolean(saved && current && saved !== current);
}

const RESUME_SLOTS = ['auto', ...MANUAL_SAVE_SLOTS, 'chapter', 'quick'] as const;

function resolveSaveSlotKeyFor(scopeKey: string, slot: SaveSlotKind): string {
  if (slot === 'manual') return `${scopeKey}${MANUAL_SAVE_SUFFIX}`;
  if (slot === 'manual2' || slot === 'manual3') return `${scopeKey}${MANUAL_SAVE_SUFFIX}-${slot.slice(-1)}`;
  if (slot === 'chapter') return `${scopeKey}${CHAPTER_SAVE_SUFFIX}`;
  if (slot === 'quick') return `${scopeKey}${QUICK_SAVE_SUFFIX}`;
  return scopeKey;
}

function savedAtTime(save: SaveProgress): number {
  const parsed = Date.parse(save.savedAt ?? '');
  return Number.isFinite(parsed) ? parsed : 0;
}

/**
 * The single rule for 이어하기: the newest save of this game among auto, manual 1–3 and
 * chapter, by savedAt. Ties go to the auto slot, which is written on every step.
 */
function findLatestProgress(scopeKey: string, identity: Partial<GameSaveIdentity>): { slot: SaveSlotKind; save: SaveProgress } | undefined {
  let best: { slot: SaveSlotKind; save: SaveProgress } | undefined;
  for (const slot of RESUME_SLOTS) {
    const save = loadProgressByKey(resolveSaveSlotKeyFor(scopeKey, slot));
    if (!save || !isSameGameAsIdentity(save, identity)) continue;
    if (!best || savedAtTime(save) > savedAtTime(best.save)) best = { slot, save };
  }
  return best;
}

function summarizeSave(slot: SaveSlotKind, save: SaveProgress, currentVersion?: string): SaveSlotSummary {
  const lastLine = [...save.storyLog].reverse().find((entry) => entry.kind === 'dialogue');
  return {
    slot,
    exists: true,
    savedAt: save.savedAt,
    chapterIndex: save.chapterIndex,
    chapterPath: save.chapterPath,
    ...(save.chapterTitle ? { chapterTitle: save.chapterTitle } : {}),
    sceneId: save.sceneId,
    ...(lastLine?.kind === 'dialogue' ? { line: lastLine.text, ...(lastLine.speaker ? { speaker: lastLine.speaker } : {}) } : {}),
    ...(save.gameVersion ? { savedVersion: save.gameVersion } : {}),
    ...(isVersionMismatch(save, currentVersion) ? { versionMismatch: true } : {}),
  };
}

function describeStoredProgress(scopeKey: string, identity: Partial<GameSaveIdentity>): StoredProgressStatus {
  const latest = findLatestProgress(scopeKey, identity)
    ?? (() => {
      const legacy = scopeKey !== LEGACY_AUTOSAVE_KEY && identity.title ? loadProgressByKey(LEGACY_AUTOSAVE_KEY) : undefined;
      return legacy && legacy.gameTitle === identity.title ? { slot: 'auto' as const, save: legacy } : undefined;
    })();
  if (!latest) return { status: 'none', currentVersion: identity.version };
  const slot = summarizeSave(latest.slot, latest.save, identity.version);
  return { status: slot.versionMismatch ? 'older-version' : 'resume', slot, currentVersion: identity.version };
}

function createSaveProgress(sceneId: string, actionIndex: number): SaveProgress {
  const state = useVNStore.getState();
  const backgroundAssetId = state.background && state.game
    ? Object.entries(state.game.assets.backgrounds).find(
        ([, path]) => resolveAsset(state.baseUrl, path) === state.background,
      )?.[0]
    : undefined;
  return {
    schemaVersion: SAVE_PROGRESS_SCHEMA_VERSION,
    savedAt: new Date().toISOString(),
    gameTitle: state.game?.meta.title,
    gameVersion: state.game?.meta.version,
    chapterIndex: activeChapterIndex,
    chapterPath: getCurrentChapterPathKey(),
    ...(state.game?.chapterTitle ? { chapterTitle: state.game.chapterTitle } : {}),
    sceneId,
    actionIndex,
    backgroundAssetId,
    sceneTime: state.sceneTime,
    routeVars: state.routeVars,
    inventory: state.inventory,
    routeHistory: state.routeHistory,
    storyLog: state.storyLog,
    resolvedEndingId: state.resolvedEndingId,
  };
}

function saveProgress(sceneId: string, actionIndex: number, slot: SaveSlotKind = 'auto'): SaveProgress {
  const payload = createSaveProgress(sceneId, actionIndex);
  saveProgressToKey(resolveSaveSlotKey(slot), payload);
  return payload;
}

export function getSaveSlotSummaries(): SaveSlotSummary[] {
  const game = useVNStore.getState().game;
  return RESUME_SLOTS.map((slot) => {
    const save = loadProgressByKey(resolveSaveSlotKey(slot));
    // A different game's data never shows. An older version of this game does, flagged.
    return save && (!game || isSameGameAsIdentity(save, { title: game.meta.title }))
      ? summarizeSave(slot, save, game?.meta.version)
      : { slot, exists: false };
  });
}

/** What 이어하기 loads for the game that is open now. */
export function getStoredProgressStatus(): StoredProgressStatus {
  const game = useVNStore.getState().game;
  return describeStoredProgress(currentAutosaveKey, { title: game?.meta.title, version: game?.meta.version });
}

/**
 * Pictures the player has seen in this game: background and sticker asset ids, kept apart from
 * saves so the gallery survives a new game. Stored per game, like the save slots.
 */
export function getSeenPictureIds(): string[] {
  try {
    const parsed = JSON.parse(localStorage.getItem(`${currentAutosaveKey}${GALLERY_SUFFIX}`) ?? '[]');
    return Array.isArray(parsed) ? parsed.filter((id): id is string => typeof id === 'string') : [];
  } catch {
    return [];
  }
}

/** Heard tracks share the gallery record with pictures under this prefix. */
export const HEARD_MUSIC_PREFIX = '♪';

let galleryPreview: { audio: HTMLAudioElement; resume?: HTMLAudioElement } | undefined;
/**
 * Play a track from the gallery (or stop with undefined). The story's own music pauses
 * meanwhile and picks up where it was once the preview stops.
 */
export function previewGalleryMusic(url?: string): void {
  if (galleryPreview) {
    galleryPreview.audio.pause();
    const { resume } = galleryPreview;
    galleryPreview = undefined;
    if (resume && resume === bgmAudio) void resume.play().catch(() => undefined);
  }
  if (!url || typeof Audio === 'undefined') return;
  const resume = bgmAudio && !bgmAudio.paused ? bgmAudio : undefined;
  resume?.pause();
  const audio = new Audio(url);
  audio.loop = true;
  audio.volume = runtimeGameSettings.bgmEnabled ? Math.max(0.2, runtimeGameSettings.bgmVolume) : 0.6;
  galleryPreview = { audio, resume };
  void audio.play().catch(() => previewGalleryMusic(undefined));
}

let seenPictureCache: { key: string; ids: Set<string> } | undefined;
function recordSeenPicture(id: string): void {
  if (!currentAutosaveKey) return;
  if (seenPictureCache?.key !== currentAutosaveKey) seenPictureCache = { key: currentAutosaveKey, ids: new Set(getSeenPictureIds()) };
  if (seenPictureCache.ids.has(id)) return;
  seenPictureCache.ids.add(id);
  try {
    localStorage.setItem(`${currentAutosaveKey}${GALLERY_SUFFIX}`, JSON.stringify([...seenPictureCache.ids]));
  } catch {
    // Storage can be full or blocked; the gallery is a convenience and must not stop the story.
  }
}

/** One-key save: its own slot, overwritten each time, loadable with loadSaveSlot('quick'). */
export function quickSave(): SaveSlotSummary {
  return saveCurrentProgress('quick');
}

export function saveCurrentProgress(slot: ManualSaveSlot | 'quick' = 'manual'): SaveSlotSummary {
  const state = useVNStore.getState();
  if (!state.game || state.chapterLoading || state.gameOver || state.busy) {
    return { slot, exists: false };
  }
  saveProgress(state.currentSceneId, state.actionIndex, slot);
  const persisted = loadProgressByKey(resolveSaveSlotKey(slot));
  if (!persisted) {
    return { slot, exists: false };
  }
  return summarizeSave(slot, persisted, state.game.meta.version);
}

/** Players manage the three manual slots; auto and chapter are owned by the engine. */
export function deleteSaveSlot(slot: ManualSaveSlot): boolean {
  try {
    localStorage.removeItem(resolveSaveSlotKey(slot));
    return true;
  } catch {
    return false;
  }
}

/** Write the current cursor to the auto slot now (before a reload the player asked for). */
export function flushAutosave(): boolean {
  const state = useVNStore.getState();
  if (!state.game || state.chapterLoading || state.gameOver) return false;
  saveProgress(state.currentSceneId, state.actionIndex);
  return true;
}

function validateSaveForCurrentGame(save: SaveProgress): boolean {
  const game = useVNStore.getState().game;
  if (!game) {
    return false;
  }
  return isSaveCompatibleWithGameIdentity(save, {
    title: game.meta.title,
    version: game.meta.version,
  });
}

function getChoiceRecoveryProgress(): SaveProgress | undefined {
  const recovery = pendingChoiceRecovery ?? loadProgressByKey(resolveChoiceRecoveryKey());
  return recovery && validateSaveForCurrentGame(recovery) ? recovery : undefined;
}

export function getChoiceRecoverySummary(): ChoiceRecoverySummary {
  const recovery = getChoiceRecoveryProgress();
  if (!recovery) return { exists: false };
  const { slot: _slot, ...summary } = summarizeSave('auto', recovery, useVNStore.getState().game?.meta.version);
  return {
    ...summary,
    actionIndex: recovery.actionIndex,
    failedChoice: recovery.choiceAttempt?.ledToGameOver
      ? {
          key: recovery.choiceAttempt.key,
          value: recovery.choiceAttempt.value,
          label: recovery.choiceAttempt.label,
          optionIndex: recovery.choiceAttempt.optionIndex,
        }
      : undefined,
  };
}

function getLatestSaveProgress(): SaveProgress | undefined {
  const game = useVNStore.getState().game;
  return game ? findLatestProgress(currentAutosaveKey, { title: game.meta.title })?.save : undefined;
}

export function exportSaveBackup(): SaveBackup | undefined {
  const state = useVNStore.getState();
  if (!state.game || state.chapterLoading || state.gameOver) {
    return undefined;
  }
  // Exporting must not touch the player's slots.
  const progress = createSaveProgress(state.currentSceneId, state.actionIndex);
  const safeTitle = state.game.meta.title.replace(/[^0-9A-Za-z가-힣_-]+/g, '-').replace(/^-+|-+$/g, '') || 'yavn-save';
  return {
    filename: `${safeTitle}-${new Date().toISOString().slice(0, 10)}.yavn-save.json`,
    content: JSON.stringify(
      {
        schemaVersion: SAVE_BACKUP_SCHEMA_VERSION,
        engine: 'YAVN',
        exportedAt: new Date().toISOString(),
        progress,
      },
      null,
      2,
    ),
  };
}

/** Validate a backup file without writing it, so the player can pick a slot first. */
export function readSaveBackup(raw: string): SaveSlotSummary {
  const save = parseSaveBackup(raw);
  return summarizeSave('manual', save, useVNStore.getState().game?.meta.version);
}

function parseSaveBackup(raw: string): SaveProgress {
  let envelope: unknown;
  try {
    envelope = JSON.parse(raw);
  } catch {
    throw new Error('저장 파일이 올바른 JSON 형식이 아닙니다.');
  }
  if (!envelope || typeof envelope !== 'object' || Array.isArray(envelope)) {
    throw new Error('YAVN 저장 파일 형식을 확인해 주세요.');
  }
  const record = envelope as { schemaVersion?: unknown; engine?: unknown; progress?: unknown };
  if (record.engine !== 'YAVN') {
    throw new Error('YAVN 저장 파일이 아닙니다.');
  }
  if (
    record.schemaVersion !== undefined &&
    (typeof record.schemaVersion !== 'number' ||
      !Number.isInteger(record.schemaVersion) ||
      record.schemaVersion < 1)
  ) {
    throw new Error('YAVN 저장 파일 버전이 올바르지 않습니다.');
  }
  if (typeof record.schemaVersion === 'number' && record.schemaVersion > SAVE_BACKUP_SCHEMA_VERSION) {
    throw new Error('이 엔진보다 새로운 버전의 저장 파일입니다. YAVN을 업데이트해 주세요.');
  }
  const save = parseSaveProgress(JSON.stringify(record.progress));
  // An older authored version of the same game is accepted and flagged like any old save.
  if (!save || !isSameGameSave(save)) {
    throw new Error('현재 게임과 일치하는 저장 데이터가 아닙니다.');
  }
  return save;
}

export function importSaveBackup(raw: string, slot: ManualSaveSlot = 'manual'): SaveSlotSummary {
  const save = parseSaveBackup(raw);
  const imported = {
    ...save,
    schemaVersion: SAVE_PROGRESS_SCHEMA_VERSION,
    savedAt: new Date().toISOString(),
  };
  if (!saveProgressToKey(resolveSaveSlotKey(slot), imported)) {
    throw new Error('브라우저 저장 공간에 기록하지 못했습니다. 저장 공간 설정을 확인해 주세요.');
  }
  return summarizeSave(slot, imported, useVNStore.getState().game?.meta.version);
}

type LoadedProgress = SaveProgressLoadResult & { versionMismatch?: boolean };

function loadProgress(identity?: GameSaveIdentity): LoadedProgress {
  const latest = findLatestProgress(currentAutosaveKey, identity ?? {});
  if (latest) {
    return {
      save: latest.save,
      source: latest.slot === 'auto' ? 'scoped' : latest.slot === 'chapter' ? 'chapter' : 'manual',
      versionMismatch: isVersionMismatch(latest.save, identity?.version),
    };
  }

  if (currentAutosaveKey !== LEGACY_AUTOSAVE_KEY) {
    const legacy = loadProgressByKey(LEGACY_AUTOSAVE_KEY);
    if (legacy && (!identity || isSameGameAsIdentity(legacy, identity))) {
      return {
        save: legacy,
        source: 'legacy',
        versionMismatch: isVersionMismatch(legacy, identity?.version),
      };
    }
  }

  return { source: 'none' };
}

function migrateLegacyProgressIfNeeded(source: SaveProgressSource, save: SaveProgress | undefined, resumed: boolean): void {
  if (!resumed || source !== 'legacy' || !save || currentAutosaveKey === LEGACY_AUTOSAVE_KEY) {
    return;
  }
  try {
    saveProgressToKey(currentAutosaveKey, save);
    localStorage.removeItem(LEGACY_AUTOSAVE_KEY);
  } catch {
    // Ignore storage failures and keep runtime progression.
  }
}

function playMusic(url?: string) {
  if (!url) {
    stopAudioBgm();
    stopYouTubeBgm();
    bgmCurrentKind = undefined;
    bgmCurrentKey = undefined;
    bgmNeedsUnlock = false;
    return;
  }

  if (!runtimeGameSettings.bgmEnabled) {
    stopAudioBgm();
    stopYouTubeBgm();
    bgmCurrentKind = undefined;
    bgmCurrentKey = undefined;
    bgmNeedsUnlock = false;
    return;
  }

  const youtubeVideoId = extractYouTubeVideoId(url);
  if (youtubeVideoId) {
    stopAudioBgm();
    if (bgmCurrentKind === 'youtube' && bgmCurrentKey === youtubeVideoId) {
      if (bgmNeedsUnlock) {
        youtubePlayer?.playVideo?.();
      }
      return;
    }
    bgmCurrentKind = 'youtube';
    bgmCurrentKey = youtubeVideoId;
    void playYouTubeMusic(youtubeVideoId);
    return;
  }

  stopYouTubeBgm();
  if (bgmCurrentKind === 'audio' && bgmCurrentKey === url && bgmAudio) {
    if (bgmNeedsUnlock || bgmAudio.paused) {
      const audio = bgmAudio;
      void audio.play().then(() => {
        bgmNeedsUnlock = false;
        fadeAudioVolume(audio, runtimeGameSettings.bgmVolume, BGM_CROSSFADE_MS);
      }).catch(() => {
        bgmNeedsUnlock = true;
      });
    }
    return;
  }
  const previousAudio = bgmAudio;
  const nextAudio = new Audio(url);
  bgmAudio = nextAudio;
  nextAudio.loop = true;
  nextAudio.volume = 0;
  if (previousAudio) {
    fadeAudioVolume(previousAudio, 0, BGM_CROSSFADE_MS, () => previousAudio.pause());
  }
  bgmCurrentKind = 'audio';
  bgmCurrentKey = url;
  void nextAudio.play().then(() => {
    if (bgmAudio !== nextAudio) {
      nextAudio.pause();
      return;
    }
    bgmNeedsUnlock = false;
    fadeAudioVolume(nextAudio, runtimeGameSettings.bgmVolume, BGM_CROSSFADE_MS);
  }).catch(() => {
    bgmNeedsUnlock = true;
  });
}

let activeVoice: HTMLAudioElement | undefined;

function stopVoice(): void {
  if (!activeVoice) return;
  activeVoice.pause();
  activeVoice.onended = null;
  activeVoice = undefined;
}

/** One voice at a time: a new line, or moving on, cuts the previous clip off. */
function playVoice(url: string) {
  stopVoice();
  if (runtimeGameSettings.sfxVolume <= 0 || typeof Audio === 'undefined') return;
  const audio = new Audio(url);
  audio.volume = runtimeGameSettings.sfxVolume;
  activeVoice = audio;
  audio.onended = () => { if (activeVoice === audio) activeVoice = undefined; };
  void audio.play().catch(() => { if (activeVoice === audio) activeVoice = undefined; });
}

function playSound(url: string) {
  if (runtimeGameSettings.sfxVolume <= 0 || typeof Audio === 'undefined') return;
  const audio = new Audio(url);
  audio.volume = runtimeGameSettings.sfxVolume;
  activeSfx.add(audio);
  const release = () => { activeSfx.delete(audio); };
  audio.onended = release;
  audio.onerror = release;
  void audio.play().catch(release);
}

export function unlockAudioFromGesture() {
  if (!runtimeGameSettings.bgmEnabled) {
    return;
  }
  if (!bgmCurrentKind) {
    return;
  }
  if (bgmCurrentKind === 'youtube') {
    youtubePlayer?.playVideo?.();
    return;
  }
  if (!bgmAudio) {
    return;
  }
  if (!bgmNeedsUnlock && !bgmAudio.paused) {
    return;
  }
  const audio = bgmAudio;
  void audio.play().then(() => {
    bgmNeedsUnlock = false;
    fadeAudioVolume(audio, runtimeGameSettings.bgmVolume, BGM_CROSSFADE_MS);
  }).catch(() => {
    bgmNeedsUnlock = true;
  });
}

export function stopActiveBgm(): void {
  useVNStore.getState().setMusic(undefined);
  playMusic(undefined);
}

let pendingAutosaveCursor: { sceneId: string; actionIndex: number } | undefined;

/** Keep the latest safe cursor in a synchronous action sequence. */
function autosaveAt(sceneId: string, actionIndex: number) {
  const action = useVNStore.getState().game?.scenes[sceneId]?.actions[actionIndex];
  if (action && 'gameOver' in action) return;
  pendingAutosaveCursor = { sceneId, actionIndex };
}

function writePendingAutosave(): void {
  const cursor = pendingAutosaveCursor;
  if (!cursor) return;
  pendingAutosaveCursor = undefined;
  saveProgress(cursor.sceneId, cursor.actionIndex);
}

function incrementCursor() {
  const state = useVNStore.getState();
  useVNStore.getState().setCursor(state.currentSceneId, state.actionIndex + 1);
  autosaveAt(state.currentSceneId, state.actionIndex + 1);
}

function setCursor(sceneId: string, actionIndex: number) {
  const state = useVNStore.getState();
  if (state.currentSceneId !== sceneId && state.game?.scenes[sceneId]?.time) {
    state.setSceneTime(state.game.scenes[sceneId].time);
  }
  state.setCursor(sceneId, actionIndex);
  autosaveAt(sceneId, actionIndex);
}

function typeDialog(
  text: string,
  speed: number,
  speedSegments: InlineSpeedSegment[],
  delivery: ReturnType<typeof resolveDialogueDelivery>,
  onDone: () => void,
) {
  if (typeFrame !== undefined) {
    window.cancelAnimationFrame(typeFrame);
    typeFrame = undefined;
  }
  const plan = buildTypingPlan({
    text,
    baseSpeed: speed,
    delivery,
    speedSegments,
  });
  if (plan.length === 0) {
    useVNStore.getState().setDialog({
      typing: false,
      visibleText: '',
    });
    onDone();
    return;
  }

  let stepIndex = 0;
  let nextStepAt = storyClock.now + plan[0].delayMs;
  useVNStore.getState().setDialog({
    typing: true,
    visibleText: '',
    delivery,
  });
  const stepTyping = (frameTimestamp: number) => {
    typeFrame = undefined;
    const timestamp = storyClock.at(frameTimestamp);
    let latestDueStep: (typeof plan)[number] | undefined;
    while (stepIndex < plan.length && timestamp >= nextStepAt) {
      latestDueStep = plan[stepIndex];
      stepIndex += 1;
      if (stepIndex < plan.length) {
        nextStepAt += plan[stepIndex].delayMs;
      }
    }

    if (!latestDueStep) {
      typeFrame = window.requestAnimationFrame(stepTyping);
      return;
    }

    if (stepIndex >= plan.length) {
      useVNStore.getState().setDialog({
        typing: false,
        visibleText: text,
      });
      onDone();
      return;
    }

    useVNStore.getState().setDialog({
      visibleText: latestDueStep.visibleText,
    });
    typeFrame = window.requestAnimationFrame(stepTyping);
  };
  typeFrame = window.requestAnimationFrame(stepTyping);
}

function normalizeInputAnswer(value: string): string {
  return value.trim();
}

function getInputErrorMessage(errors: string[], attemptCount: number): string {
  const lastIdx = errors.length - 1;
  if (lastIdx < 0) {
    return '정답이 아닙니다.';
  }
  const idx = Math.max(0, Math.min(attemptCount - 1, lastIdx));
  return errors[idx];
}

function applySetToVars(target: Record<string, RouteVarValue>, setMap?: StateSetMap): void {
  if (!setMap) {
    return;
  }
  for (const [key, value] of Object.entries(setMap)) {
    target[key] = value;
  }
}

function applyAddToVars(target: Record<string, RouteVarValue>, addMap?: StateAddMap): void {
  if (!addMap) {
    return;
  }
  for (const [key, delta] of Object.entries(addMap)) {
    const current = target[key];
    if (typeof current !== 'number') {
      continue;
    }
    target[key] = current + delta;
  }
}

function applyInventoryGetToVars(target: InventoryOwnedMap, itemId?: string): void {
  if (!itemId) {
    return;
  }
  target[itemId] = true;
}

function applyInventoryUseToVars(target: InventoryOwnedMap, itemId?: string): void {
  if (!itemId) {
    return;
  }
  target[itemId] = false;
}

/** Tell the stage when a watched meter moved, so the player sees what a choice did. */
function announceMeterChanges(before: Record<string, RouteVarValue>): void {
  const { game, routeVars } = useVNStore.getState();
  for (const id of Object.keys(game?.meters ?? {})) {
    const from = before[id];
    const to = routeVars[id];
    if (typeof from === 'number' && typeof to === 'number' && from !== to) {
      useVNStore.getState().setMeterChange({ id, delta: to - from, value: to });
    }
  }
}

function applyStateSet(setMap?: StateSetMap): void {
  if (!setMap) {
    return;
  }
  const before = useVNStore.getState().routeVars;
  useVNStore.getState().patchRouteVars(setMap);
  announceMeterChanges(before);
}

function applyStateAdd(addMap?: StateAddMap): void {
  if (!addMap) {
    return;
  }
  const before = useVNStore.getState().routeVars;
  useVNStore.getState().addRouteVars(addMap);
  announceMeterChanges(before);
}

function applyInventoryGet(itemId?: string): void {
  if (!itemId) {
    return;
  }
  useVNStore.getState().setInventoryItem(itemId, true);
}

function applyInventoryUse(itemId?: string): void {
  if (!itemId) {
    return;
  }
  useVNStore.getState().setInventoryItem(itemId, false);
}

function compareConditionLeaf(
  left: RouteVarValue | undefined,
  op: 'eq' | 'ne' | 'gt' | 'gte' | 'lt' | 'lte' | 'in',
  right: RouteVarValue | RouteVarValue[],
): boolean {
  if (left === undefined) {
    return false;
  }
  switch (op) {
    case 'eq':
      return !Array.isArray(right) && left === right;
    case 'ne':
      return !Array.isArray(right) && left !== right;
    case 'gt':
      return typeof left === 'number' && !Array.isArray(right) && typeof right === 'number' && left > right;
    case 'gte':
      return typeof left === 'number' && !Array.isArray(right) && typeof right === 'number' && left >= right;
    case 'lt':
      return typeof left === 'number' && !Array.isArray(right) && typeof right === 'number' && left < right;
    case 'lte':
      return typeof left === 'number' && !Array.isArray(right) && typeof right === 'number' && left <= right;
    case 'in':
      return Array.isArray(right) && right.includes(left);
    default:
      return false;
  }
}

function resolveConditionValue(
  key: string,
  vars: Record<string, RouteVarValue>,
  inventory: InventoryOwnedMap,
): RouteVarValue | undefined {
  if (Object.prototype.hasOwnProperty.call(vars, key)) {
    return vars[key];
  }
  if (Object.prototype.hasOwnProperty.call(inventory, key)) {
    return inventory[key];
  }
  return undefined;
}

function evaluateCondition(
  condition: ConditionNode,
  vars: Record<string, RouteVarValue>,
  inventory: InventoryOwnedMap,
): boolean {
  if ('all' in condition) {
    return condition.all.every((entry) => evaluateCondition(entry, vars, inventory));
  }
  if ('any' in condition) {
    return condition.any.some((entry) => evaluateCondition(entry, vars, inventory));
  }
  if ('not' in condition) {
    return !evaluateCondition(condition.not, vars, inventory);
  }
  const left = resolveConditionValue(condition.var, vars, inventory);
  return compareConditionLeaf(left, condition.op, condition.value);
}

export type AvailableChoiceOption = {
  option: ChoiceOption;
  authoredIndex: number;
  locked: boolean;
};

export function resolveAvailableChoiceOptions(
  options: readonly ChoiceOption[],
  vars: Record<string, RouteVarValue>,
  inventory: InventoryOwnedMap,
): { options: AvailableChoiceOption[]; lockedOptionIndexes: number[] } {
  // lockedOptionIndexes contains the authored indexes of options that are visible but locked.
  // This is kept for backward compatibility but App.tsx now uses the `locked` property
  // of each AvailableChoiceOption to determine lock status by visible index.
  const lockedOptionIndexes: number[] = [];
  const availableOptions = options.flatMap((option, authoredIndex) => {
    if (option.when && !evaluateCondition(option.when, vars, inventory)) {
      return [];
    }
    // Check if option is locked due to `requires` condition
    const isLocked = option.requires && !evaluateCondition(option.requires, vars, inventory);
    if (isLocked) {
      lockedOptionIndexes.push(authoredIndex);
    }
    return [{ option, authoredIndex, locked: isLocked ?? false }];
  });
  // Convert authored indexes to visible indexes for lockedOptionIndexes
  const visibleLockedOptionIndexes = lockedOptionIndexes.map(authoredIdx => {
    const visibleIdx = availableOptions.findIndex(opt => opt.authoredIndex === authoredIdx);
    return visibleIdx;
  });
  return { options: availableOptions, lockedOptionIndexes: visibleLockedOptionIndexes };
}

export function resolveVisibleTimeoutOptionIndex(
  availableOptions: readonly AvailableChoiceOption[],
  authoredTimeoutOptionIndex = 0,
): number {
  const matchedIndex = availableOptions.findIndex(
    ({ authoredIndex }) => authoredIndex === authoredTimeoutOptionIndex,
  );
  // If the matched option is locked, find the first unlocked option
  if (matchedIndex >= 0 && availableOptions[matchedIndex].locked) {
    const firstUnlocked = availableOptions.findIndex(opt => !opt.locked);
    return firstUnlocked >= 0 ? firstUnlocked : 0;
  }
  return matchedIndex >= 0 ? matchedIndex : 0;
}

function resolveAutoEndingId(
  game: GameData,
  vars: Record<string, RouteVarValue>,
  inventory: InventoryOwnedMap,
): string | undefined {
  const endingRules = game.endingRules ?? [];
  for (const rule of endingRules) {
    if (!evaluateCondition(rule.when, vars, inventory)) {
      continue;
    }
    if (game.endings?.[rule.ending]) {
      return rule.ending;
    }
  }

  if (game.defaultEnding && game.endings?.[game.defaultEnding]) {
    return game.defaultEnding;
  }

  return undefined;
}

function finishStory(endingId?: string): void {
  pendingAutosaveCursor = undefined;
  clearTimers();
  useVNStore.getState().setBusy(false);
  const stateBeforeEnding = useVNStore.getState();
  const ending = endingId ? stateBeforeEnding.game?.endings?.[endingId] : undefined;
  if (ending?.music && stateBeforeEnding.game) {
    const music = resolveAsset(stateBeforeEnding.baseUrl, stateBeforeEnding.game.assets.music[ending.music]);
    stateBeforeEnding.setMusic(music);
    playMusic(music);
  }
  currentDialogueHasAuthoredAutoAdvance = false;
  useVNStore.getState().setGameOver(undefined);
  useVNStore.getState().setResolvedEndingId(endingId);
  useVNStore.getState().setFinished(true);
  useVNStore.getState().setWaitingInput(false);
  useVNStore.getState().clearInputGate();
  useVNStore.getState().clearChoiceGate();
  useVNStore.getState().setDialog({ speaker: undefined, speakerId: undefined, fullText: '', visibleText: '', typing: false });
  const state = useVNStore.getState();
  saveProgress(state.currentSceneId, state.actionIndex);
}

function triggerGameOver(gameOver: GameOverDefinition): void {
  clearTimers();
  useVNStore.getState().setBusy(false);
  // Let the last note fall away under the outcome reveal.
  if (bgmAudio) {
    const audio = bgmAudio;
    bgmAudio = undefined;
    bgmCurrentKind = undefined;
    bgmCurrentKey = undefined;
    bgmNeedsUnlock = false;
    fadeAudioVolume(audio, 0, 900, () => audio.pause());
  } else {
    playMusic(undefined);
  }
  playSound(CINEMATIC_SOUNDS.defeat);
  let recovery = getChoiceRecoveryForGameOver(gameOver);
  if (recovery) {
    if (recovery.choiceAttempt && !recovery.choiceAttempt.ledToGameOver) {
      recovery = { ...recovery, choiceAttempt: { ...recovery.choiceAttempt, ledToGameOver: true } };
    }
    // The causing choice (recoverToChoice target or the latest one) becomes the way back,
    // and the auto slot points there so 이어하기 never lands on the death.
    setChoiceRecoveryPoint(recovery);
    pendingAutosaveCursor = undefined;
    saveProgressToKey(resolveSaveSlotKey('auto'), { ...recovery, savedAt: new Date().toISOString() });
  }
  useVNStore.getState().setGameOver({
    title: gameOver.title?.trim() || 'GAME OVER',
    message: gameOver.message?.trim() || '선택의 결과로 더는 이야기를 이어갈 수 없습니다.',
  });
  useVNStore.getState().setFinished(false);
  useVNStore.getState().setWaitingInput(false);
  useVNStore.getState().clearInputGate();
  useVNStore.getState().clearChoiceGate();
  useVNStore.getState().setDialog({
    speaker: undefined,
    speakerId: undefined,
    fullText: '',
    visibleText: '',
    typing: false,
  });
}

export function mergeRouteVarsWithDefaults(
  defaults: Record<string, RouteVarValue> | undefined,
  current: Record<string, RouteVarValue>,
  override?: Record<string, RouteVarValue>,
): Record<string, RouteVarValue> {
  const declared = defaults ?? {};
  const merged: Record<string, RouteVarValue> = { ...current };
  for (const [key, defaultValue] of Object.entries(declared)) {
    if (typeof current[key] !== typeof defaultValue) {
      merged[key] = defaultValue;
    }
  }
  for (const [key, value] of Object.entries(override ?? {})) {
    if (
      Object.prototype.hasOwnProperty.call(declared, key) &&
      typeof value !== typeof declared[key]
    ) {
      continue;
    }
    merged[key] = value;
  }
  return merged;
}

export function mergeInventoryWithDefaults(
  defaults: NonNullable<GameData['inventory']>['defaults'] | undefined,
  current: InventoryOwnedMap,
  override?: InventoryOwnedMap,
): InventoryOwnedMap {
  const merged: InventoryOwnedMap = { ...current };
  if (defaults) {
    for (const key of Object.keys(defaults)) {
      if (typeof current[key] !== 'boolean') {
        merged[key] = false;
      }
    }
  }
  for (const [key, owned] of Object.entries(override ?? {})) {
    merged[key] = owned;
  }
  return merged;
}

function normalizeAssetKey(path: string): string {
  const normalized = path.replace(/\\/g, '/').replace(/^(\.\/|\/)+/, '');
  try {
    return decodeURIComponent(normalized);
  } catch {
    return normalized;
  }
}

function collapsePathDots(path: string): string {
  const normalized = normalizeAssetKey(path);
  const parts = normalized.split('/');
  const stack: string[] = [];
  for (const part of parts) {
    if (!part || part === '.') {
      continue;
    }
    if (part === '..') {
      if (stack.length > 0) {
        stack.pop();
      }
      continue;
    }
    stack.push(part);
  }
  return stack.join('/');
}

function normalizeChapterPathKey(rawPath: string): string {
  const normalized = collapsePathDots(rawPath.replace(/^(\.\/|\/)+/, ''));
  return `./${normalized}`;
}

export function resolveChapterPathIndex(pathKeys: readonly string[], rawPath: string): number {
  const normalizedPath = normalizeChapterPathKey(rawPath);
  return pathKeys.findIndex((pathKey) => normalizeChapterPathKey(pathKey) === normalizedPath);
}

export function wasDialoguePresentedAtCursor(
  storyLog: readonly StoryLogEntry[],
  chapterPath: string,
  sceneId: string,
  actionIndex: number,
  renderedText: string,
): boolean {
  const normalizedChapterPath = normalizeChapterPathKey(chapterPath);
  return storyLog.some((entry) =>
    entry.kind === 'dialogue'
    && typeof entry.chapterPath === 'string'
    && normalizeChapterPathKey(entry.chapterPath) === normalizedChapterPath
    && entry.sceneId === sceneId
    && entry.actionIndex === actionIndex
    && entry.text === renderedText,
  );
}

function chapterPathKeyToFilePath(pathKey: string): string {
  return pathKey.replace(/^(\.\/|\/)+/, '');
}

function parseNumberedChapterPath(pathKey: string): { dir: string; number: number } | undefined {
  const filePath = chapterPathKeyToFilePath(pathKey);
  const match = filePath.match(/^(.*\/)?(\d+)\.ya?ml$/i);
  if (!match) {
    return undefined;
  }
  return {
    dir: match[1] ?? '',
    number: Number(match[2]),
  };
}

function getCurrentChapterPathKey(): string | undefined {
  return preparedChapters[activeChapterIndex]?.pathKey;
}

function normalizeGotoChapterTarget(rawTarget: string): string | undefined {
  const trimmed = rawTarget.trim();
  if (!trimmed.startsWith('./') && !trimmed.startsWith('/')) {
    return undefined;
  }
  const normalizedSlashes = trimmed.replace(/\\/g, '/');
  const withoutPrefix = normalizedSlashes.replace(/^(\.\/|\/)+/, '');
  if (!withoutPrefix) {
    return undefined;
  }
  if (withoutPrefix.split('/').some((segment) => segment === '..')) {
    return undefined;
  }
  const withExt = /\.(ya?ml)$/i.test(withoutPrefix) ? withoutPrefix : `${withoutPrefix}.yaml`;
  return normalizeChapterPathKey(withExt);
}

function buildNumberedChapterCandidatePaths(dir: string, number: number): string[] {
  return [`${dir}${number}.yaml`, `${dir}${number}.yml`];
}

function setAssetOverride(overrides: Record<string, string>, path: string, url: string) {
  overrides[path] = url;
  const normalized = normalizeAssetKey(path);
  const normalizedLower = normalized.toLowerCase();
  overrides[normalized] = url;
  overrides[`./${normalized}`] = url;
  overrides[`/${normalized}`] = url;
  overrides[normalizedLower] = url;
  overrides[`./${normalizedLower}`] = url;
  overrides[`/${normalizedLower}`] = url;
}

function isImageAsset(path: string): boolean {
  return /\.(avif|png|jpe?g|webp|gif|svg)$/i.test(path);
}

function detectMimeType(path: string): string | undefined {
  const lower = path.toLowerCase();
  if (lower.endsWith('.avif')) return 'image/avif';
  if (lower.endsWith('.svg')) return 'image/svg+xml';
  if (lower.endsWith('.png')) return 'image/png';
  if (lower.endsWith('.jpg') || lower.endsWith('.jpeg')) return 'image/jpeg';
  if (lower.endsWith('.webp')) return 'image/webp';
  if (lower.endsWith('.gif')) return 'image/gif';
  if (lower.endsWith('.wav')) return 'audio/wav';
  if (lower.endsWith('.flac')) return 'audio/flac';
  if (lower.endsWith('.mp3')) return 'audio/mpeg';
  if (lower.endsWith('.ogg')) return 'audio/ogg';
  if (lower.endsWith('.mp4')) return 'video/mp4';
  if (lower.endsWith('.webm')) return 'video/webm';
  if (lower.endsWith('.mov')) return 'video/quicktime';
  if (lower.endsWith('.json')) return 'application/json';
  if (lower.endsWith('.yaml') || lower.endsWith('.yml')) return 'text/yaml';
  return undefined;
}

function startVideoCutscene(src: string, holdToSkipMs?: number) {
  const resolvedSrc = resolveAsset(useVNStore.getState().baseUrl, src);
  const youtubeId = extractYouTubeVideoId(src) ?? extractYouTubeVideoId(resolvedSrc);
  useVNStore.getState().setBusy(true);
  useVNStore.getState().setWaitingInput(false);
  useVNStore.getState().clearInputGate();
  useVNStore.getState().clearChoiceGate();
  useVNStore.getState().setDialog({ speaker: undefined, speakerId: undefined, fullText: '', visibleText: '', typing: false });
  useVNStore.getState().setVideoCutscene({
    active: true,
    src: resolvedSrc,
    youtubeId,
    holdToSkipMs:
      typeof holdToSkipMs === 'number'
        ? Math.max(300, Math.min(5000, Math.floor(holdToSkipMs)))
        : DEFAULT_VIDEO_HOLD_TO_SKIP_MS,
    guideVisible: false,
    skipProgress: 0,
  });
}

function finishVideoCutscene() {
  const state = useVNStore.getState();
  if (!state.videoCutscene.active) {
    return;
  }
  useVNStore.getState().clearVideoCutscene();
  useVNStore.getState().setBusy(false);
  incrementCursor();
  runToNextPause();
}

export function revealVideoSkipGuide() {
  const state = useVNStore.getState();
  if (!state.videoCutscene.active) {
    return;
  }
  useVNStore.getState().setVideoCutscene({ guideVisible: true });
}

export function updateVideoSkipProgress(progress: number) {
  const state = useVNStore.getState();
  if (!state.videoCutscene.active) {
    return;
  }
  useVNStore.getState().setVideoCutscene({ skipProgress: Math.max(0, Math.min(1, progress)) });
}

export function resetVideoSkipProgress() {
  const state = useVNStore.getState();
  if (!state.videoCutscene.active) {
    return;
  }
  useVNStore.getState().setVideoCutscene({ skipProgress: 0 });
}

export function skipVideoCutscene() {
  finishVideoCutscene();
}

export function completeVideoCutscene() {
  finishVideoCutscene();
}

async function prepareChapterImage(url: string, decode: boolean) {
  const status = await (decode ? imageResources.prepare(url) : imageResources.prefetch(url));
  if (status !== 'ready') {
    throw new Error(`Failed to decode preloaded image (${status})`);
  }
}

async function preloadChapterAssets(
  chapter: PreparedChapter,
  game: GameData,
  chapterLabel: string,
  reportProgress = true,
  startupPaths?: string[],
) {
  // With startupPaths, only those assets block the loading screen. The rest of the chapter
  // keeps loading in the background so a large chapter no longer delays its first scene.
  const initialPaths = startupPaths
    ? [...new Set([...startupPaths, ...collectChapterAssetPaths(game)])]
    : collectChapterAssetPaths(game);
  const live2DRuntimePromise = initialPaths.some((path) => isLive2DModelJsonAsset(path))
    ? warmLive2DRuntime()
    : undefined;
  if (initialPaths.length === 0) {
    if (reportProgress) {
      useVNStore.getState().setChapterLoading(true, 0.96, 'Preparing scene...');
    }
    return;
  }

  const queue: string[] = [];
  const queued = new Set<string>();
  let processed = 0;
  let progress = 0;

  const enqueue = (path: string) => {
    const trimmed = path.trim();
    if (!trimmed) {
      return;
    }
    const key = makePreloadQueueKey(trimmed);
    if (queued.has(key)) {
      return;
    }
    queued.add(key);
    queue.push(trimmed);
  };

  const preloadSingle = async (path: string) => {
    const normalized = normalizeAssetKey(path);
    const existing =
      chapter.assetOverrides[path] ??
      chapter.assetOverrides[normalized] ??
      chapter.assetOverrides[`./${normalized}`] ??
      chapter.assetOverrides[`/${normalized}`];
    const normalizedPath = normalizeAbsoluteAssetUrl(path);
    let resolvedUrl: string;

    if (/^(blob:|data:|https?:)/i.test(normalizedPath)) {
      resolvedUrl = normalizedPath;
    } else if (existing && /^(blob:|data:|https?:)/i.test(existing)) {
      resolvedUrl = normalizeAbsoluteAssetUrl(existing);
    } else {
      resolvedUrl = normalizeAbsoluteAssetUrl(resolveAssetWithOverrides(chapter.baseUrl, path, chapter.assetOverrides));
    }

    const preloadedKey = makePreloadQueueKey(resolvedUrl);
    if (preloadedAssetUrls.has(preloadedKey) && !isImageAsset(path) && !isImageAsset(resolvedUrl)) {
      return;
    }

    let fetchedJson: string | undefined;
    const shouldFetch = shouldFetchPreloadAsset(path) || shouldFetchPreloadAsset(resolvedUrl);
    if (shouldFetch) {
      const response = await fetch(resolvedUrl, { cache: 'force-cache' });
      if (!response.ok) {
        throw new Error(`Failed to preload asset: ${path}`);
      }
      if (isJsonAsset(path) || isJsonAsset(resolvedUrl)) {
        fetchedJson = await response.text();
      } else {
        await response.arrayBuffer();
      }
    } else if (!/^(blob:|data:|https?:)/i.test(resolvedUrl)) {
      const response = await fetch(resolvedUrl, { cache: 'force-cache' });
      if (!response.ok) {
        throw new Error(`Failed to preload asset: ${path}`);
      }
      const blob = await response.blob();
      const blobUrl = URL.createObjectURL(blob);
      objectUrls.push(blobUrl);
      setAssetOverride(chapter.assetOverrides, path, blobUrl);
      resolvedUrl = blobUrl;
    }

    if (isImageAsset(path) || isImageAsset(resolvedUrl)) {
      try {
        await prepareChapterImage(resolvedUrl, reportProgress);
      } catch {
        // Keep execution flowing even if a specific image decode fails.
      }
    }

    if (fetchedJson && (isLive2DModelJsonAsset(path) || isLive2DModelJsonAsset(resolvedUrl))) {
      const references = collectLive2DDependencyPathsFromModelJson(fetchedJson);
      for (const reference of references) {
        const resolvedReference = resolveLive2DReferencePath(resolvedUrl, reference);
        if (!resolvedReference) {
          continue;
        }
        enqueue(resolvedReference);
      }
    }
    preloadedAssetUrls.add(preloadedKey);
  };

  for (const path of initialPaths) {
    enqueue(path);
  }
  const blockingCount = startupPaths
    ? Math.min(queue.length, new Set(startupPaths.map((path) => makePreloadQueueKey(path.trim())).filter(Boolean)).size)
    : Number.POSITIVE_INFINITY;

  const connection = (
    navigator as Navigator & {
      connection?: { effectiveType?: string; saveData?: boolean };
    }
  ).connection;
  const constrainedNetwork = connection?.saveData || /(^|-)2g$/.test(connection?.effectiveType ?? '');
  const concurrency = Math.min(queue.length, constrainedNetwork ? 2 : navigator.hardwareConcurrency <= 4 ? 3 : 4);
  let cursor = 0;

  let resolveBlocking: () => void = () => undefined;
  let rejectBlocking: (error: unknown) => void = () => undefined;
  const blockingDone = new Promise<void>((resolve, reject) => {
    resolveBlocking = resolve;
    rejectBlocking = reject;
  });
  let blockingProcessed = 0;
  const markBlockingProcessed = () => {
    blockingProcessed += 1;
    if (blockingProcessed >= blockingCount) {
      resolveBlocking();
    }
  };
  if (blockingCount === 0) {
    resolveBlocking();
  }

  const worker = async () => {
    while (cursor < queue.length) {
      const index = cursor;
      const path = queue[index];
      cursor += 1;
      const blocking = index < blockingCount;
      try {
        await preloadSingle(path);
      } catch (error) {
        if (blocking || !startupPaths) {
          throw error;
        }
        // Background assets load again on demand when a later scene needs them.
        continue;
      }
      processed += 1;
      const total = Number.isFinite(blockingCount) ? blockingCount : queue.length;
      const done = Number.isFinite(blockingCount) ? blockingProcessed + (blocking ? 1 : 0) : processed;
      const stepProgress = total > 0 ? Math.min(1, done / total) : 1;
      progress = Math.max(progress, stepProgress);
      const visibleProgress = Math.min(0.96, 0.08 + progress * 0.88);
      if (reportProgress && (blocking || !startupPaths)) {
        useVNStore
          .getState()
          .setChapterLoading(true, visibleProgress, `${chapterLabel} assets ${done}/${total}`);
      }
      if (blocking) {
        markBlockingProcessed();
      }
    }
  };

  const workers = Promise.all(Array.from({ length: concurrency }, () => worker()));
  if (!startupPaths) {
    await Promise.all([workers, live2DRuntimePromise ?? Promise.resolve()]);
    return;
  }
  workers.then(resolveBlocking, rejectBlocking);
  await Promise.all([blockingDone, live2DRuntimePromise ?? Promise.resolve()]);
}

function canWarmNextChapterAssets(): boolean {
  const connection = (
    navigator as Navigator & {
      connection?: { effectiveType?: string; saveData?: boolean };
    }
  ).connection;
  return !connection?.saveData && !/(^|-)2g$/.test(connection?.effectiveType ?? '');
}

function scheduleNextChapterWarm(chapter: PreparedChapter, sourceChapterIndex: number): void {
  cancelNextChapterWarm();
  const warm = () => {
    nextChapterWarmHandle = undefined;
    nextChapterWarmHandleKind = undefined;
    if (
      activeChapterIndex !== sourceChapterIndex ||
      document.visibilityState === 'hidden' ||
      !canWarmNextChapterAssets()
    ) {
      return;
    }
    void ensureChapterGame(chapter)
      .then((nextGame) => preloadChapterAssets(chapter, nextGame, 'Next chapter', false))
      .catch(() => undefined);
  };
  const idleWindow = window as IdleCallbackWindow;
  if (idleWindow.requestIdleCallback) {
    nextChapterWarmHandleKind = 'idle';
    nextChapterWarmHandle = idleWindow.requestIdleCallback(warm, { timeout: 3000 });
    return;
  }
  nextChapterWarmHandleKind = 'timeout';
  nextChapterWarmHandle = window.setTimeout(warm, 1200);
}

function findBackgroundAssetIdBeforeCursor(
  game: GameData,
  sceneId: string,
  actionIndex: number,
): string | undefined {
  const actions = game.scenes[sceneId]?.actions ?? [];
  let backgroundAssetId: string | undefined;
  for (let index = 0; index < Math.min(actionIndex, actions.length); index += 1) {
    const action = actions[index];
    if ('bg' in action) {
      backgroundAssetId = backgroundId(action.bg);
    }
  }
  return backgroundAssetId;
}

function deriveSavedBackgroundAssetId(
  chapter: PreparedChapter,
  game: GameData,
  resume: SaveProgress,
): string | undefined {
  let backgroundAssetId: string | undefined;
  for (const entry of resume.storyLog) {
    if (
      entry.chapterPath !== undefined
      && normalizeChapterPathKey(entry.chapterPath) !== chapter.pathKey
    ) {
      continue;
    }
    backgroundAssetId = findBackgroundAssetIdBeforeCursor(
      game,
      entry.sceneId,
      entry.actionIndex,
    ) ?? backgroundAssetId;
  }
  return findBackgroundAssetIdBeforeCursor(
    game,
    resume.sceneId,
    resume.actionIndex,
  ) ?? backgroundAssetId;
}

export function restorePresentationToCursor(chapter: PreparedChapter, game: GameData, resume: SaveProgress) {
  const sceneOrder = game.script.map((entry) => entry.scene);
  if (sceneOrder.length === 0) {
    return;
  }

  let sceneId = sceneOrder[0];
  let actionIndex = 0;
  let guard = 0;
  let musicUrl: string | undefined;
  let restoredBackground: string | undefined;
  castLeftWithPlace = false;
  pendingEntrances.clear();
  useVNStore.getState().setSceneTime(undefined);

  const setBg = useVNStore.getState().setBackground;
  const setSticker = useVNStore.getState().setSticker;
  const clearSticker = useVNStore.getState().clearSticker;
  const clearAllStickers = useVNStore.getState().clearAllStickers;
  const setMusic = useVNStore.getState().setMusic;
  const setVisibleCharacters = useVNStore.getState().setVisibleCharacters;
  const promoteSpeaker = useVNStore.getState().promoteSpeaker;
  const restoreVars = mergeRouteVarsWithDefaults(game.state?.defaults, {});
  const restoreInventory = mergeInventoryWithDefaults(game.inventory?.defaults, {});
  const historyByCursor = new Map<string, RouteHistoryEntry>();
  for (const entry of selectRouteHistoryForChapter(resume.routeHistory, chapter.pathKey)) {
    const key = `${entry.sceneId}:${entry.actionIndex}`;
    historyByCursor.set(key, entry);
  }

  while (guard < 20000) {
    guard += 1;
    if (sceneId === resume.sceneId && actionIndex === resume.actionIndex) {
      break;
    }

    const scene = game.scenes[sceneId];
    if (!scene) {
      break;
    }
    if (actionIndex === 0 && scene.time) useVNStore.getState().setSceneTime(scene.time);
    const action = scene.actions[actionIndex];
    if (!action) {
      const orderIdx = sceneOrder.indexOf(sceneId);
      const nextScene = sceneOrder[orderIdx + 1];
      if (!nextScene) {
        break;
      }
      sceneId = nextScene;
      actionIndex = 0;
      continue;
    }

    if ('bg' in action) {
      const followingIndex = followingPlace(scene.actions, actionIndex);
      const following = followingIndex === undefined ? undefined : scene.actions[followingIndex];
      const place = typeof action.bg === 'string' ? undefined : action.bg.place;
      const legacyText = place ?? (following && 'place' in following
        ? typeof following.place === 'string' ? following.place : following.place.text : undefined);
      useVNStore.getState().setSceneTime(resolveSceneLabel(game, scene, action.bg,
        useVNStore.getState().sceneTime, legacyText).time);
      const restoredUrl = resolveAsset(chapter.baseUrl, game.assets.backgrounds[backgroundId(action.bg)]);
      if (restoredBackground !== undefined && restoredUrl !== restoredBackground
        && (typeof action.bg === 'string' || action.bg.keepCast !== true)) {
        leavePlaceWithCast();
      }
      restoredBackground = restoredUrl;
      setBg(restoredUrl);
      actionIndex += 1;
      continue;
    }
    if ('place' in action) {
      const text = typeof action.place === 'string' ? action.place : action.place.text;
      const time = captionContext(text).time;
      if (time) useVNStore.getState().setSceneTime(time);
      actionIndex += 1;
      continue;
    }
    if ('attack' in action) {
      stageAttack(action.attack);
      actionIndex += 1;
      continue;
    }
    if ('camera' in action) {
      applyCameraDirective(action.camera);
      actionIndex += 1;
      continue;
    }
    if ('sticker' in action) {
      const path = game.assets.backgrounds[action.sticker.image];
      cancelStickerClearTimer(action.sticker.id);
      setSticker(buildStickerSlot(chapter.baseUrl, action.sticker.id, path, action.sticker,
        useVNStore.getState().stickers[action.sticker.id]));
      actionIndex += 1;
      continue;
    }
    if ('clearSticker' in action) {
      const target = parseClearStickerTarget(action.clearSticker);
      if (target.id === 'all') {
        clearAllStickers();
      } else {
        clearSticker(target.id);
      }
      actionIndex += 1;
      continue;
    }
    if ('char' in action) {
      if (!stageDeclaredCharacter(game, chapter.baseUrl, action.char)) return;
      actionIndex += 1;
      continue;
    }
    if ('music' in action) {
      musicUrl = action.music === null ? undefined : resolveAsset(chapter.baseUrl, game.assets.music[action.music]);
      actionIndex += 1;
      continue;
    }
    if ('set' in action) {
      applySetToVars(restoreVars, action.set);
      actionIndex += 1;
      continue;
    }
    if ('add' in action) {
      applyAddToVars(restoreVars, action.add);
      actionIndex += 1;
      continue;
    }
    if ('get' in action) {
      applyInventoryGetToVars(restoreInventory, action.get);
      actionIndex += 1;
      continue;
    }
    if ('use' in action) {
      applyInventoryUseToVars(restoreInventory, action.use);
      actionIndex += 1;
      continue;
    }
    if ('choice' in action) {
      const presentation = resolveSayPresentation(
        action.choice.char,
        action.choice.with,
        getStagedCharacterIds(),
      );
      applyCameraDirective(action.choice.camera, presentation.speakerId);
      const history = historyByCursor.get(`${sceneId}:${actionIndex}`);
      if (history?.kind === 'choice') {
        const selected = action.choice.options.find((option) => choiceSaveValue(option) === history.value);
        if (selected) {
          applySetToVars(restoreVars, selected.set);
          applyAddToVars(restoreVars, selected.add);
          if (selected.goto) {
            const chapterTarget = normalizeGotoChapterTarget(selected.goto);
            if (chapterTarget) {
              break;
            }
            sceneId = selected.goto;
            actionIndex = 0;
            continue;
          }
        }
      }
      actionIndex += 1;
      continue;
    }
    if ('branch' in action) {
      const matched = action.branch.cases.find((branchCase) =>
        evaluateCondition(branchCase.when, restoreVars, restoreInventory),
      );
      if (matched) {
        const chapterTarget = normalizeGotoChapterTarget(matched.goto);
        if (chapterTarget) {
          break;
        }
        sceneId = matched.goto;
        actionIndex = 0;
        continue;
      }
      if (action.branch.default) {
        const chapterTarget = normalizeGotoChapterTarget(action.branch.default);
        if (chapterTarget) {
          break;
        }
        sceneId = action.branch.default;
        actionIndex = 0;
        continue;
      }
      actionIndex += 1;
      continue;
    }
    if ('input' in action) {
      const presentation = resolveSayPresentation(
        action.input.char,
        action.input.with,
        getStagedCharacterIds(),
      );
      applyCameraDirective(action.input.camera, presentation.speakerId);
      const history = historyByCursor.get(`${sceneId}:${actionIndex}`);
      if (history?.kind === 'input') {
        if (action.input.saveAs) {
          restoreVars[action.input.saveAs] = history.value;
        }
        const matchedRoute = action.input.routes.find(
          (route) => normalizeInputAnswer(route.equals) === normalizeInputAnswer(history.value),
        );
        if (matchedRoute) {
          applySetToVars(restoreVars, matchedRoute.set);
          applyAddToVars(restoreVars, matchedRoute.add);
          if (matchedRoute.goto) {
            const chapterTarget = normalizeGotoChapterTarget(matchedRoute.goto);
            if (chapterTarget) {
              break;
            }
            sceneId = matchedRoute.goto;
            actionIndex = 0;
            continue;
          }
        }
      }
      actionIndex += 1;
      continue;
    }
    if ('goto' in action) {
      const chapterTarget = normalizeGotoChapterTarget(action.goto);
      if (chapterTarget) {
        break;
      }
      sceneId = action.goto;
      actionIndex = 0;
      continue;
    }
    if ('say' in action) {
      if (action.say.when) {
        const conditionMatchesReplayState = evaluateCondition(
          action.say.when,
          restoreVars,
          restoreInventory,
        );
        // Replay starts from this chapter's defaults, so a condition inherited from an
        // earlier chapter may look false here. An exact saved log cursor proves that the
        // line was presented without guessing from the save's later, fully-mutated state.
        const wasPresentedBeforeSave = wasDialoguePresentedAtCursor(
          resume.storyLog,
          chapter.pathKey,
          sceneId,
          actionIndex,
          parseInlineSpeed(interpolateText(action.say.text ?? '', { ...restoreVars, ...resume.routeVars })).text,
        );
        if (!conditionMatchesReplayState && !wasPresentedBeforeSave) {
          actionIndex += 1;
          continue;
        }
      }
      const presentation = resolveSayPresentation(
        action.say.char,
        action.say.with,
        getStagedCharacterIds(),
      );
      const channel = resolveDialogueChannel(action.say.channel, presentation.speakerId);
      promoteSpeaker(channel === 'thought' || channel === 'action' ? undefined : presentation.speakerId);
      setVisibleCharacters(presentation.visibleCharacterIds);
      syncCharacterEmotions(game, chapter.baseUrl, presentation.emotionRefs);
      syncCharacterFraming(game, presentation.speakerId, action.say.framing);
      applyCameraDirective(action.say.camera, presentation.speakerId);
      actionIndex += 1;
      continue;
    }

    actionIndex += 1;
  }

  const savedBackgroundAssetId = resume.backgroundAssetId
    && Object.prototype.hasOwnProperty.call(game.assets.backgrounds, resume.backgroundAssetId)
    ? resume.backgroundAssetId
    : undefined;
  const restoredBackgroundAssetId = savedBackgroundAssetId
    ?? deriveSavedBackgroundAssetId(chapter, game, resume);
  const savedBackgroundPath = restoredBackgroundAssetId
    ? game.assets.backgrounds[restoredBackgroundAssetId]
    : undefined;
  if (typeof savedBackgroundPath === 'string' && savedBackgroundPath.trim().length > 0) {
    setBg(resolveAsset(chapter.baseUrl, savedBackgroundPath));
  }
  if (resume.sceneTime) useVNStore.getState().setSceneTime(resume.sceneTime);
  setMusic(musicUrl);
  playMusic(musicUrl);
}

async function startChapter(chapterIndex: number, resume?: SaveProgress, fallbackToChapterStart = false): Promise<boolean> {
  const chapter = preparedChapters[chapterIndex];
  if (!chapter) {
    useVNStore.getState().setError({ message: `Chapter not found: ${chapterIndex}` });
    return false;
  }

  try {
    writePendingAutosave();
    cancelNextChapterWarm();
    activeChapterIndex = chapterIndex;
    resetLive2DLoadTracker();
    useVNStore.getState().setChapterMeta(chapterIndex + 1, preparedChapters.length);
    const chapterLabel = `Chapter ${chapterIndex + 1}`;
    const loadStartedAt = performance.now();
    useVNStore.getState().setChapterLoading(true, 0.04, `${chapterLabel} data`);
    const game = await ensureChapterGame(chapter);
    useVNStore.getState().setUiTemplate(game.ui?.template ?? DEFAULT_UI_TEMPLATE);
    const startupResume = resume && game.scenes[resume.sceneId] ? resume : undefined;
    await preloadChapterAssets(
      chapter,
      game,
      chapterLabel,
      true,
      collectStartupAssetPaths(game, startupResume?.sceneId, startupResume?.actionIndex ?? 0),
    );
    if (chapterIndex === 0) {
      await waitMs(INITIAL_CHAPTER_MIN_LOADING_MS - (performance.now() - loadStartedAt));
    }
    useVNStore.getState().setChapterLoading(true, 0.98, 'Preparing scene...');

    const previousSceneTime = useVNStore.getState().sceneTime;
    useVNStore.getState().setGame(game, chapter.baseUrl, chapter.assetOverrides);
    useVNStore.getState().setSceneTime(resume ? resume.sceneTime
      : game.scenes[game.script[0].scene]?.time ?? previousSceneTime);
    const defaults = game.state?.defaults;
    const inventoryDefaults = game.inventory?.defaults;
    const currentRouteVars = useVNStore.getState().routeVars;
    const currentInventory = useVNStore.getState().inventory;

    const currentPathKey = chapter.pathKey;
    const resumeScene = resume ? game.scenes[resume.sceneId] : undefined;
    // Older authored versions of the same game may resume; the player was told first.
    const sameGame = !!resume && isSameGameAsIdentity(resume, { title: game.meta.title });
    const pathMatches = !!resume &&
      ((!!resume.chapterPath && normalizeChapterPathKey(resume.chapterPath) === currentPathKey) ||
        (!resume.chapterPath && resume.chapterIndex === chapterIndex));
    const resumeAction = resumeScene?.actions[resume?.actionIndex ?? 0];
    const canResumeHere =
      sameGame &&
      pathMatches &&
      !!resumeScene &&
      resume!.actionIndex <= resumeScene.actions.length &&
      // A save never resumes onto a game over.
      !(resumeAction && 'gameOver' in resumeAction);
    // The saved scene or action no longer exists: keep what the player earned
    // (variables, items, history) and start the saved chapter from its beginning.
    const resumeAtChapterStart = !canResumeHere && sameGame && (pathMatches || fallbackToChapterStart);

    if (resume && resumeAtChapterStart) {
      useVNStore.getState().setRouteVars(mergeRouteVarsWithDefaults(defaults, {}, resume.routeVars));
      useVNStore.getState().setInventory(mergeInventoryWithDefaults(inventoryDefaults, {}, resume.inventory));
      useVNStore.getState().clearRouteHistory();
      for (const entry of resume.routeHistory) {
        useVNStore.getState().pushRouteHistory(entry);
      }
      useVNStore.getState().clearStoryLog();
      for (const entry of resume.storyLog) {
        useVNStore.getState().pushStoryLog(entry);
      }
      useVNStore.getState().setResolvedEndingId(undefined);
      useVNStore.getState().setResumeNotice('저장한 장면을 이 버전에서 찾지 못해 이 장의 처음부터 이어갑니다. 소지품과 관계는 그대로예요.');
      saveProgress(game.script[0].scene, 0, 'chapter');
      saveProgress(game.script[0].scene, 0);
    } else if (resume && canResumeHere) {
      useVNStore.getState().setRouteVars(mergeRouteVarsWithDefaults(defaults, {}, resume.routeVars));
      useVNStore.getState().setInventory(mergeInventoryWithDefaults(inventoryDefaults, {}, resume.inventory));
      useVNStore.getState().clearRouteHistory();
      for (const entry of resume.routeHistory) {
        useVNStore.getState().pushRouteHistory(entry);
      }
      useVNStore.getState().clearStoryLog();
      for (const entry of resume.storyLog) {
        useVNStore.getState().pushStoryLog(entry);
      }
      useVNStore.getState().setResolvedEndingId(resume.resolvedEndingId);
      restorePresentationToCursor(chapter, game, resume);
      useVNStore.getState().setCursor(resume.sceneId, resume.actionIndex);
    } else {
      useVNStore.getState().setRouteVars(mergeRouteVarsWithDefaults(defaults, currentRouteVars));
      useVNStore.getState().setInventory(mergeInventoryWithDefaults(inventoryDefaults, currentInventory));
      saveProgress(game.script[0].scene, 0, 'chapter');
      autosaveAt(game.script[0].scene, 0);
    }

    const nextChapter = preparedChapters[chapterIndex + 1];

    const resumed = Boolean(resume && (canResumeHere || resumeAtChapterStart));
    // A loaded save re-presents its line; body language already happened before the save.
    suppressResumedLineMotion = Boolean(resume && canResumeHere);
    runToNextPause();
    if (activeChapterIndex !== chapterIndex) {
      return resumed;
    }

    await waitNextFrame();
    await Promise.all([
      waitForVisibleStaticImagesReady(chapterLabel),
      waitForVisibleLive2DReady(chapterLabel),
    ]);
    if (activeChapterIndex !== chapterIndex) {
      return resumed;
    }

    await waitNextFrame();
    useVNStore.getState().setChapterLoading(false, 1, `${chapterLabel} ready`);
    if (nextChapter && canWarmNextChapterAssets()) {
      scheduleNextChapterWarm(nextChapter, chapterIndex);
    }
    return resumed;
  } catch (error) {
    useVNStore.getState().setChapterLoading(false, 0);
    useVNStore.getState().setError({ message: error instanceof Error ? error.message : 'Failed to start chapter' });
    return false;
  }
}

async function startPreparedChapters(chapters: PreparedChapter[], startIndex = 0, resume?: SaveProgress, fallbackToChapterStart = false): Promise<boolean> {
  preparedChapters = chapters;
  chapters.forEach((chapter, index) => {
    storyChapterCatalogue.set(chapter.pathKey, chapter);
    if (chapters[index + 1]) storyChapterNext.set(chapter.pathKey, chapters[index + 1].pathKey);
  });
  useVNStore.getState().setChapterMeta(Math.min(startIndex + 1, chapters.length), chapters.length);

  if (resume && startIndex >= 0 && startIndex < chapters.length) {
    return startChapter(startIndex, resume, fallbackToChapterStart);
  }

  return startChapter(Math.max(0, Math.min(startIndex, chapters.length - 1)));
}

/**
 * Start the chapter a save belongs to. When an older authored version saved into a chapter
 * that no longer exists, start the nearest chapter at its beginning with the save's state.
 */
async function startPreparedChaptersFromSave(chapters: PreparedChapter[], save: SaveProgress): Promise<boolean> {
  if (save.chapterPath) {
    const preparedIndex = resolveChapterPathIndex(chapters.map((chapter) => chapter.pathKey), save.chapterPath);
    if (preparedIndex >= 0) return startPreparedChapters(chapters, preparedIndex, save);
    const sequence = await resolveSequenceFromChapterPath(save.chapterPath);
    if (sequence) return startPreparedChapters(sequence.chapters, sequence.startIndex, save);
  } else if (save.chapterIndex >= 0 && save.chapterIndex < chapters.length) {
    return startPreparedChapters(chapters, save.chapterIndex, save);
  }
  if (chapters.length === 0) return false;
  const nearest = Math.max(0, Math.min(save.chapterIndex, chapters.length - 1));
  return startPreparedChapters(chapters, nearest, save, true);
}

async function restoreSaveProgress(save: SaveProgress): Promise<boolean> {
  if (!isSameGameSave(save)) {
    return false;
  }
  prepareForSaveRestore(save);
  return startPreparedChaptersFromSave(preparedChapters, save);
}

function prepareForSaveRestore(save: SaveProgress): void {
  previousStoryNode = undefined;
  storyJourney.current = undefined;
  clearTimers();
  trimChoiceRecoveryTrail(save);
  useVNStore.getState().setResumeNotice(undefined);
  useVNStore.getState().setMeterChange(undefined);
  useVNStore.getState().setGameOver(undefined);
  useVNStore.getState().setFinished(false);
  useVNStore.getState().setWaitingInput(false);
  useVNStore.getState().clearInputGate();
  useVNStore.getState().clearChoiceGate();
  useVNStore.getState().setDialogUiHidden(false);
  useVNStore.getState().setDialog({
    speaker: undefined,
    speakerId: undefined,
    fullText: '',
    visibleText: '',
    typing: false,
  });
}

export async function loadSaveSlot(slot: SaveSlotKind | 'latest'): Promise<boolean> {
  const save = slot === 'latest' ? getLatestSaveProgress() : loadProgressByKey(resolveSaveSlotKey(slot));
  if (!save) {
    return false;
  }
  return restoreSaveProgress(save);
}

export async function loadChoiceRecovery(): Promise<boolean> {
  const recovery = getChoiceRecoveryProgress();
  if (!recovery) {
    return false;
  }
  return restoreSaveProgress(recovery);
}

export async function restartCurrentChapter(): Promise<boolean> {
  return loadSaveSlot('chapter');
}

async function resolveUrlChapterPath(dir: string, number: number, preferredExt: 'yaml' | 'yml' = 'yaml'): Promise<string | undefined> {
  if (!urlGameRootBase) {
    return undefined;
  }
  const orderedExts: Array<'yaml' | 'yml'> = preferredExt === 'yml' ? ['yml', 'yaml'] : ['yaml', 'yml'];
  for (const ext of orderedExts) {
    const filePath = `${dir}${number}.${ext}`;
    if (await hasYamlByPathKey(filePath)) {
      return filePath;
    }
  }
  return undefined;
}

async function resolveSequenceFromChapterPath(
  pathKey: string,
): Promise<{ chapters: PreparedChapter[]; startIndex: number } | undefined> {
  const normalizedKey = normalizeChapterPathKey(pathKey);
  const numbered = parseNumberedChapterPath(normalizedKey);

  if (runtimeMode === 'url') {
    if (!urlGameRootBase) {
      return undefined;
    }

    if (!numbered) {
      const filePath = chapterPathKeyToFilePath(normalizedKey);
      if (!(await hasYamlByPathKey(filePath))) {
        return undefined;
      }
      return {
        chapters: [createUrlChapter(new URL(filePath, urlGameRootBase).toString(), filePath, normalizeChapterPathKey(filePath))],
        startIndex: 0,
      };
    }

    const preferredExt = /\.yml$/i.test(normalizedKey) ? 'yml' : 'yaml';
    const chapters: PreparedChapter[] = [];
    for (let current = numbered.number; current < MAX_CHAPTERS; current += 1) {
      const filePath = await resolveUrlChapterPath(numbered.dir, current, preferredExt);
      if (!filePath) {
        break;
      }
      const chapterUrl = new URL(filePath, urlGameRootBase).toString();
      chapters.push(createUrlChapter(chapterUrl, filePath, normalizeChapterPathKey(filePath)));
    }
    if (chapters.length === 0) {
      return undefined;
    }
    return { chapters, startIndex: 0 };
  }

  if (runtimeMode === 'zip') {
    if (!numbered) {
      const chapterEntry = zipYamlByPathKey.get(normalizedKey);
      if (!chapterEntry) {
        return undefined;
      }
      return {
        chapters: [createZipChapter(normalizedKey, chapterEntry)],
        startIndex: 0,
      };
    }

    const chapters: PreparedChapter[] = [];
    for (let current = numbered.number; current < MAX_CHAPTERS; current += 1) {
      const candidates = buildNumberedChapterCandidatePaths(numbered.dir, current);
      const foundPath = candidates.map((candidate) => normalizeChapterPathKey(candidate)).find((key) => zipYamlByPathKey.has(key));
      if (!foundPath) {
        break;
      }
      const chapterEntry = zipYamlByPathKey.get(foundPath);
      if (!chapterEntry) {
        break;
      }
      chapters.push(createZipChapter(foundPath, chapterEntry));
    }
    if (chapters.length === 0) {
      return undefined;
    }
    return { chapters, startIndex: 0 };
  }

  return undefined;
}

async function jumpToChapterPath(pathKey: string): Promise<void> {
  const preparedIndex = resolveChapterPathIndex(
    preparedChapters.map((chapter) => chapter.pathKey),
    pathKey,
  );
  if (preparedIndex >= 0) {
    useVNStore.getState().clearInputGate();
    useVNStore.getState().clearChoiceGate();
    useVNStore.getState().setWaitingInput(false);
    useVNStore.getState().setDialog({ speaker: undefined, speakerId: undefined, fullText: '', visibleText: '', typing: false });
    await startChapter(preparedIndex);
    return;
  }

  const resolved = await resolveSequenceFromChapterPath(pathKey);
  if (!resolved) {
    useVNStore.getState().setError({ message: `Chapter not found for goto target: ${pathKey}` });
    return;
  }

  useVNStore.getState().clearInputGate();
  useVNStore.getState().clearChoiceGate();
  useVNStore.getState().setWaitingInput(false);
  useVNStore.getState().setDialog({ speaker: undefined, speakerId: undefined, fullText: '', visibleText: '', typing: false });
  await startPreparedChapters(resolved.chapters, resolved.startIndex);
}

function stageAttack(attack: AttackDirective): void {
  const state = useVNStore.getState();
  if (!state.game) return;
  const target = attack.target ?? 'player';
  for (const id of [target, attack.attacker]) {
    if (id === 'player') continue;
    if (Object.values(useVNStore.getState().characters).some((slot) => slot?.id === id)) continue;
    const def = state.game.assets.characters[id];
    if (!def) continue;
    const preferred = id === attack.attacker ? (attack.from ?? 'right') : 'left';
    const slots = useVNStore.getState().characters;
    const positions: Position[] = [preferred, 'center', 'left', 'right'];
    const position = positions.find((pos) => !slots[pos])
      ?? positions.find((pos) => slots[pos]?.id !== target && slots[pos]?.id !== attack.attacker)
      ?? preferred;
    state.setCharacter(position, buildCharacterSlot(state.baseUrl, id, def.base, def, undefined, undefined, 'none'));
  }
  state.setVisibleCharacters(target === 'player' ? [attack.attacker] : [target, attack.attacker]);
  applyCameraDirective({ shot: 'medium', target: 'group', transition: 'cut' });
}

function runAttack(attack: AttackDirective, loopGuard: number): void {
  clearCinematics();
  clearScreenEffect();
  clearPlayerAutoAdvance();
  stageAttack(attack);
  const state = useVNStore.getState();
  const presentation = normalizeAttack(attack, ++cinematicRevision);
  state.setBusy(true);
  state.setWaitingInput(false);
  const sound = (id: string | undefined, fallback: string) => id && state.game
    ? resolveAsset(state.baseUrl, state.game.assets.sfx[id]) : fallback;
  const begin = (image?: string) => {
    if (storyClock.paused) { scheduleCinematic(() => begin(image), 0, true); return; }
    if (cinematicRevision !== presentation.revision || useVNStore.getState().game !== state.game) return;
    const visible = { ...presentation, image };
    state.setAttack(visible);
    playSound(sound(attack.approachSound, CINEMATIC_SOUNDS.approach));
    scheduleCinematic(() => {
      useVNStore.getState().setAttack({ ...visible, phase: 'impact' });
      playSound(sound(attack.sound, CINEMATIC_SOUNDS[presentation.style]));
      scheduleCinematic(() => {
        useVNStore.getState().setAttack({ ...visible, phase: 'recovery' });
        scheduleCinematic(() => {
          useVNStore.getState().setAttack(undefined);
          useVNStore.getState().setBusy(false);
          incrementCursor();
          runToNextPause(loopGuard + 1);
        }, presentation.recovery, true);
      }, presentation.impact, true);
    }, presentation.anticipation, true);
  };
  if (attack.image && state.game && typeof Image !== 'undefined') {
    const source = resolveAsset(state.baseUrl, state.game.assets.backgrounds[attack.image]);
    void imageResources.prepare(source).then((status) => {
      // A failed optional cut-in falls back to the staged actor sequence.
      begin(status === 'ready' ? source : undefined);
    });
  } else {
    begin();
  }
}

let actionRunDepth = 0;

function runToNextPause(loopGuard = 0): void {
  actionRunDepth += 1;
  try {
    runActionsUntilPause(loopGuard);
  } finally {
    actionRunDepth -= 1;
    if (actionRunDepth === 0) writePendingAutosave();
  }
}

let consumedBackgroundPlace: { game: GameData; sceneId: string; index: number } | undefined;

function showAutomaticPlaceCaption(text?: string): void {
  const state = useVNStore.getState();
  state.setPlaceCaption(text && !state.skipReadActive ? interpolateText(text, state.routeVars) : undefined, false, true);
  if (!state.game || !text || state.skipReadActive) return;
  const caption = useVNStore.getState().placeCaption;
  scheduleCinematic(() => {
    if (useVNStore.getState().placeCaption === caption) useVNStore.getState().setPlaceCaption();
  }, 2600, true);
}

function showPlaceCaption(text: string, centered: boolean, loopGuard: number): void {
  const state = useVNStore.getState();
  const caption = interpolateText(text, state.routeVars);
  const time = captionContext(caption).time;
  if (time) state.setSceneTime(time);
  if (centered) state.setVisibleCharacters([]);
  if (!centered || state.skipReadActive) {
    state.setPlaceCaption(centered ? undefined : caption);
    incrementCursor();
    runToNextPause(loopGuard + 1);
    return;
  }
  state.setDialog({ speaker: undefined, speakerId: undefined, fullText: '', visibleText: '', typing: false });
  state.setBusy(true);
  state.setPlaceCaption(caption, true);
  waitTimer = storyClock.set(() => {
    waitTimer = undefined;
    const current = useVNStore.getState();
    current.setPlaceCaption();
    current.setBusy(false);
    incrementCursor();
    runToNextPause(loopGuard + 1);
  }, 1500);
}

function runActionsUntilPause(loopGuard: number): void {
  if (loopGuard > 1000) {
    useVNStore.getState().setError({ message: 'Infinite loop detected in script execution' });
    return;
  }

  const state = useVNStore.getState();
  const game = state.game;
  if (!game) {
    return;
  }

  const scene = game.scenes[state.currentSceneId];
  if (!scene) {
    useVNStore.getState().setError({ message: `Scene not found: ${state.currentSceneId}` });
    return;
  }

  recordStoryMapStop();
  const action = scene.actions[state.actionIndex];
  if (!action) {
    const sceneOrder = game.script.map((entry) => entry.scene);
    const idx = sceneOrder.indexOf(state.currentSceneId);
    const nextScene = sceneOrder[idx + 1];
    if (nextScene) {
      setCursor(nextScene, 0);
      runToNextPause(loopGuard + 1);
      return;
    }

    const nextChapterIndex = activeChapterIndex + 1;
    if (nextChapterIndex < preparedChapters.length) {
      void startChapter(nextChapterIndex);
      return;
    }

    finishStory(resolveAutoEndingId(game, state.routeVars, state.inventory));
    return;
  }

  if ('bg' in action) {
    const path = game.assets.backgrounds[backgroundId(action.bg)];
    const url = resolveAsset(state.baseUrl, path);
    const options = normalizeBackground(action.bg);
    const place = typeof action.bg === 'string' ? undefined : action.bg.place;
    const labelOverride = typeof action.bg === 'string' ? undefined : action.bg.label;
    recordSeenPicture(backgroundId(action.bg));
    const keepCast = typeof action.bg !== 'string' && action.bg.keepCast === true;
    const changed = state.background !== url;
    const followingIndex = followingPlace(scene.actions, state.actionIndex);
    const following = followingIndex === undefined ? undefined : scene.actions[followingIndex];
    const legacyText = place ?? (following && 'place' in following
      ? typeof following.place === 'string' ? following.place : following.place.text : undefined);
    const label = resolveSceneLabel(game, scene, action.bg, state.sceneTime, legacyText);
    const continueAfterBackground = () => {
      useVNStore.getState().setSceneTime(label.time);
      if (changed) {
        if (followingIndex !== undefined) {
          consumedBackgroundPlace = { game, sceneId: state.currentSceneId, index: followingIndex };
        }
        const authoredCenter = place !== undefined || (following && 'place' in following && typeof following.place !== 'string');
        if (authoredCenter && label.text && labelOverride === undefined) {
          showPlaceCaption(label.text, true, loopGuard);
          return;
        }
        showAutomaticPlaceCaption(label.text);
      } else if (place) {
        showPlaceCaption(place, true, loopGuard);
        return;
      }
      incrementCursor();
      runToNextPause(loopGuard + 1);
    };
    if (!changed) {
      continueAfterBackground();
      return;
    }
    if (!keepCast) {
      leavePlaceWithCast();
    }
    // Hide the previous location during the image transition.
    useVNStore.getState().setPlaceCaption();
    useVNStore.getState().setBackground(url, options);
    if (options.wait) {
      const revision = useVNStore.getState().backgroundPresentation.revision;
      useVNStore.getState().setBusy(true);
      // Story time pauses while the tab is hidden, so a background tab can't time this out.
      const watchdog = scheduleCinematic(() => completeBackgroundTransition(revision, false),
        STATIC_IMAGE_READY_TIMEOUT_MS + options.duration + 1000, true);
      pendingBackground = { revision, complete: (ok) => {
        if (useVNStore.getState().game !== state.game
          || useVNStore.getState().backgroundPresentation.revision !== revision) return;
        cancelCinematic(watchdog);
        useVNStore.getState().setBusy(false);
        if (!ok) {
          useVNStore.getState().setError({ message: `배경을 준비하지 못했습니다: ${backgroundId(action.bg)}` });
          return;
        }
        continueAfterBackground();
      } };
      return;
    }
    continueAfterBackground();
    return;
  }

  if ('attack' in action) {
    runAttack(action.attack, loopGuard);
    return;
  }

  if ('sticker' in action) {
    const path = game.assets.backgrounds[action.sticker.image];
    const previous = useVNStore.getState().stickers[action.sticker.id];
    recordSeenPicture(action.sticker.image);
    cancelStickerClearTimer(action.sticker.id);
    useVNStore.getState().setSticker(buildStickerSlot(state.baseUrl, action.sticker.id, path, action.sticker, previous));
    const inputLockMs = useVNStore.getState().stickers[action.sticker.id] === previous
      ? 0 : clampStickerInputLockMs(action.sticker.inputLockMs);
    if (inputLockMs > 0) {
      useVNStore.getState().setBusy(true);
      waitTimer = storyClock.set(() => {
        useVNStore.getState().setBusy(false);
        incrementCursor();
        runToNextPause(loopGuard + 1);
      }, inputLockMs);
      return;
    }
    incrementCursor();
    runToNextPause(loopGuard + 1);
    return;
  }

  if ('clearSticker' in action) {
    const target = parseClearStickerTarget(action.clearSticker);
    if (target.id === 'all' && !target.leave) {
      for (const id of Object.keys(useVNStore.getState().stickers)) {
        cancelStickerClearTimer(id);
      }
      useVNStore.getState().clearAllStickers();
    } else {
      clearStickerWithLeave(target.id, target.leave);
    }
    incrementCursor();
    runToNextPause(loopGuard + 1);
    return;
  }

  if ('music' in action) {
    if (action.music !== null) recordSeenPicture(`${HEARD_MUSIC_PREFIX}${action.music}`);
    const url = action.music === null ? undefined : resolveAsset(state.baseUrl, game.assets.music[action.music]);
    useVNStore.getState().setMusic(url);
    playMusic(url);
    incrementCursor();
    runToNextPause(loopGuard + 1);
    return;
  }

  if ('sound' in action) {
    const path = game.assets.sfx[action.sound];
    const soundUrl = resolveAsset(state.baseUrl, path);
    if (storyClock.paused) scheduleCinematic(() => playSound(soundUrl), 0, true);
    else playSound(soundUrl);
    incrementCursor();
    runToNextPause(loopGuard + 1);
    return;
  }

  if ('camera' in action) {
    applyCameraDirective(action.camera);
    incrementCursor();
    runToNextPause(loopGuard + 1);
    return;
  }

  if ('char' in action) {
    if (!stageDeclaredCharacter(game, state.baseUrl, action.char)) return;
    incrementCursor();
    runToNextPause(loopGuard + 1);
    return;
  }

  if ('effect' in action) {
    const effectName = typeof action.effect === 'string' ? action.effect : action.effect.name;
    const waitForCompletion = typeof action.effect === 'object' && action.effect.wait === true;
    if (effectFrame !== undefined) {
      window.cancelAnimationFrame(effectFrame);
      effectFrame = undefined;
    }
    if (effectTimer) {
      storyClock.clear(effectTimer);
    }
    const duration = EFFECT_DURATIONS[effectName] ?? 350;

    if (waitForCompletion) {
      useVNStore.getState().setBusy(true);
      const activateEffect = () => {
        effectFrame = undefined;
        if (storyClock.paused) { effectTimer = storyClock.set(activateEffect, 0); return; }
        useVNStore.getState().setEffect(effectName);
        effectTimer = storyClock.set(() => {
          effectTimer = undefined;
          useVNStore.getState().setEffect(undefined);
          useVNStore.getState().setBusy(false);
          incrementCursor();
          effectFrame = window.requestAnimationFrame(() => {
            effectFrame = undefined;
            runToNextPause(loopGuard + 1);
          });
        }, duration);
      };
      if (useVNStore.getState().effect === effectName) {
        useVNStore.getState().setEffect(undefined);
        effectFrame = window.requestAnimationFrame(activateEffect);
      } else {
        activateEffect();
      }
      return;
    }

    const activateEffect = () => {
      useVNStore.getState().setEffect(effectName);
      effectTimer = storyClock.set(() => {
        effectTimer = undefined;
        useVNStore.getState().setEffect(undefined);
      }, duration);
    };
    if (storyClock.paused) effectTimer = storyClock.set(activateEffect, 0);
    else activateEffect();
    incrementCursor();
    runToNextPause(loopGuard + 1);
    return;
  }

  if ('goto' in action) {
    const chapterTarget = normalizeGotoChapterTarget(action.goto);
    if (chapterTarget) {
      void jumpToChapterPath(chapterTarget);
      return;
    }
    setCursor(action.goto, 0);
    runToNextPause(loopGuard + 1);
    return;
  }

  if ('set' in action) {
    applyStateSet(action.set);
    incrementCursor();
    runToNextPause(loopGuard + 1);
    return;
  }

  if ('add' in action) {
    applyStateAdd(action.add);
    incrementCursor();
    runToNextPause(loopGuard + 1);
    return;
  }

  if ('get' in action) {
    applyInventoryGet(action.get);
    incrementCursor();
    runToNextPause(loopGuard + 1);
    return;
  }

  if ('use' in action) {
    applyInventoryUse(action.use);
    incrementCursor();
    runToNextPause(loopGuard + 1);
    return;
  }

  if ('choice' in action) {
    clearPlayerAutoAdvance();
    currentDialogueHasAuthoredAutoAdvance = false;
    if (choiceTimer) {
      storyClock.clear(choiceTimer);
      choiceTimer = undefined;
    }
    const presentation = resolveSayPresentation(
      action.choice.char,
      action.choice.with,
      getStagedCharacterIds(),
    );
    const { options: availableOptions, lockedOptionIndexes } = resolveAvailableChoiceOptions(
      action.choice.options,
      state.routeVars,
      state.inventory,
    );
    if (availableOptions.length === 0) {
      useVNStore.getState().setWaitingInput(false);
      useVNStore.getState().setError({
        message: `Choice has no available options: ${state.currentSceneId}:${state.actionIndex}`,
      });
      return;
    }
    // If all visible options are locked, treat as no available options
    const unlockedCount = availableOptions.filter(opt => !opt.locked).length;
    if (unlockedCount === 0) {
      useVNStore.getState().setWaitingInput(false);
      useVNStore.getState().setError({
        message: `Choice has no available options (all locked): ${state.currentSceneId}:${state.actionIndex}`,
      });
      return;
    }
    const visibleOptions = availableOptions.map(({ option }) => option);
    const visibleTimeoutOptionIndex = resolveVisibleTimeoutOptionIndex(
      availableOptions,
      action.choice.timeoutOptionIndex ?? 0,
    );
    useVNStore.getState().setWaitingInput(true);
    useVNStore.getState().clearInputGate();
    useVNStore.getState().setChoiceGate({
      active: true,
      presentation: action.choice.presentation ?? 'dialogue',
      investigation: action.choice.investigation,
      spatialOptions: action.choice.options.filter(option => option.at),
      clicks: action.choice.clicks,
      approachBaseMood: action.choice.presentation === 'approach' ? state.mood : undefined,
      evidence: action.choice.evidence,
      key: action.choice.key ?? `${state.currentSceneId}:${state.actionIndex}`,
      prompt: interpolateText(action.choice.prompt, state.routeVars),
      forgiveOnceDefault: action.choice.forgiveOnceDefault ?? false,
      forgiveMessage: action.choice.forgiveMessage,
      forgivenOptionIndexes: [],
      timeoutMs: action.choice.timeoutMs,
      timeoutOptionIndex: visibleTimeoutOptionIndex,
      approachSteps: visibleOptions.map(() => 0),
      approachSwitched: false,
      mood: action.choice.mood,
      lockedOptionIndexes,
      options: visibleOptions,
    });
    useVNStore.getState().setVisibleCharacters(presentation.visibleCharacterIds);
    if (presentation.speakerId) {
      useVNStore.getState().promoteSpeaker(presentation.speakerId);
      const previousEmotions = snapshotEmotions(presentation.emotionRefs);
      syncCharacterEmotions(game, state.baseUrl, presentation.emotionRefs);
      syncCharacterFraming(game, presentation.speakerId, action.choice.framing);
      playLineMotions(game, presentation.speakerId, action.choice.motion, presentation.emotionRefs, previousEmotions);
    }
    applyCameraDirective(action.choice.camera, presentation.speakerId);
    useVNStore.getState().setDialog({
      speaker: presentation.speakerName,
      speakerId: presentation.speakerId,
      cameraTargetId: resolveDialogCameraTargetId(
        action.choice.camera,
        presentation.speakerId,
      ),
      fullText: interpolateText(action.choice.prompt, state.routeVars),
      visibleText: interpolateText(action.choice.prompt, state.routeVars),
      typing: false,
      channel: 'dialogue',
      side: undefined,
      erase: undefined,
      continueLabel: undefined,
      continueAt: undefined,
      delivery: 'neutral',
    });
    if (action.choice.timeoutMs) {
      choiceTimer = storyClock.set(() => {
        choiceTimer = undefined;
        submitChoiceOption(visibleTimeoutOptionIndex, true);
      }, action.choice.timeoutMs);
    }
    return;
  }

  if ('branch' in action) {
    const matchedCase = action.branch.cases.find((branchCase) =>
      evaluateCondition(branchCase.when, state.routeVars, state.inventory),
    );
    if (matchedCase) {
      const chapterTarget = normalizeGotoChapterTarget(matchedCase.goto);
      if (chapterTarget) {
        void jumpToChapterPath(chapterTarget);
      } else {
        setCursor(matchedCase.goto, 0);
        runToNextPause(loopGuard + 1);
      }
      return;
    }
    if (action.branch.default) {
      const chapterTarget = normalizeGotoChapterTarget(action.branch.default);
      if (chapterTarget) {
        void jumpToChapterPath(chapterTarget);
      } else {
        setCursor(action.branch.default, 0);
        runToNextPause(loopGuard + 1);
      }
      return;
    }
    incrementCursor();
    runToNextPause(loopGuard + 1);
    return;
  }

  if ('ending' in action) {
    finishStory(action.ending);
    return;
  }

  if ('gameOver' in action) {
    triggerGameOver(action.gameOver);
    return;
  }

  if ('mood' in action) {
    // A held feeling, not a flash. It survives lines, waits and choices, and only
    // the next mood (or `mood: off`) takes it away.
    if (action.mood === 'off') {
      useVNStore.getState().setMood(undefined);
    } else {
      useVNStore.getState().setMood({
        tone: action.mood.tone,
        level: action.mood.level ?? 1,
        tremor: action.mood.tremor === true,
      });
    }
    incrementCursor();
    runToNextPause(loopGuard + 1);
    return;
  }

  if ('place' in action) {
    if (consumedBackgroundPlace?.game === game && consumedBackgroundPlace.sceneId === state.currentSceneId
      && consumedBackgroundPlace.index === state.actionIndex) {
      consumedBackgroundPlace = undefined;
      incrementCursor();
      runToNextPause(loopGuard + 1);
      return;
    }
    if (typeof action.place === 'string') showPlaceCaption(action.place, false, loopGuard);
    else showPlaceCaption(action.place.text, true, loopGuard);
    return;
  }

  if ('move' in action) {
    const duration = applyCharacterMove(action.move);
    if (action.move.wait && duration > 0) {
      useVNStore.getState().setBusy(true);
      waitTimer = storyClock.set(() => {
        waitTimer = undefined;
        useVNStore.getState().setBusy(false);
        incrementCursor();
        runToNextPause(loopGuard + 1);
      }, duration);
      return;
    }
    incrementCursor();
    runToNextPause(loopGuard + 1);
    return;
  }

  if ('emote' in action) {
    suppressResumedLineMotion = false;
    const duration = applyCharacterMotion(action.emote.id, action.emote.motion, action.emote.repeat);
    // Skipping read lines never stalls on body language.
    if (action.emote.wait && duration > 0 && !useVNStore.getState().skipReadActive) {
      useVNStore.getState().setBusy(true);
      waitTimer = storyClock.set(() => {
        waitTimer = undefined;
        useVNStore.getState().setBusy(false);
        incrementCursor();
        runToNextPause(loopGuard + 1);
      }, duration);
      return;
    }
    incrementCursor();
    runToNextPause(loopGuard + 1);
    return;
  }

  if ('wait' in action) {
    // Skipping read lines never stalls on an authored pause, the same as body language above.
    if (action.wait === 0 || useVNStore.getState().skipReadActive) {
      incrementCursor();
      runToNextPause(loopGuard + 1);
      return;
    }
    useVNStore.getState().setBusy(true);
    waitTimer = storyClock.set(() => {
      useVNStore.getState().setBusy(false);
      incrementCursor();
      runToNextPause(loopGuard + 1);
    }, action.wait);
    return;
  }

  if ('video' in action) {
    startVideoCutscene(action.video.src, action.video.holdToSkipMs);
    return;
  }

  if ('input' in action) {
    clearPlayerAutoAdvance();
    currentDialogueHasAuthoredAutoAdvance = false;
    const presentation = resolveSayPresentation(
      action.input.char,
      action.input.with,
      getStagedCharacterIds(),
    );
    useVNStore.getState().setWaitingInput(true);
    useVNStore.getState().clearChoiceGate();
    useVNStore.getState().setInputGate({
      active: true,
      prompt: interpolateText(action.input.prompt, state.routeVars),
      correct: action.input.correct,
      maxLength: action.input.maxLength,
      defaultValue: action.input.defaultValue
        ? interpolateText(action.input.defaultValue, state.routeVars)
        : undefined,
      errors: action.input.errors,
      attemptCount: 0,
      saveAs: action.input.saveAs,
      routes: action.input.routes,
    });
    useVNStore.getState().setVisibleCharacters(presentation.visibleCharacterIds);
    if (presentation.speakerId) {
      useVNStore.getState().promoteSpeaker(presentation.speakerId);
      const previousEmotions = snapshotEmotions(presentation.emotionRefs);
      syncCharacterEmotions(game, state.baseUrl, presentation.emotionRefs);
      syncCharacterFraming(game, presentation.speakerId, action.input.framing);
      playLineMotions(game, presentation.speakerId, action.input.motion, presentation.emotionRefs, previousEmotions);
    }
    applyCameraDirective(action.input.camera, presentation.speakerId);
    useVNStore.getState().setDialog({
      speaker: presentation.speakerName,
      speakerId: presentation.speakerId,
      cameraTargetId: resolveDialogCameraTargetId(
        action.input.camera,
        presentation.speakerId,
      ),
      fullText: interpolateText(action.input.prompt, state.routeVars),
      visibleText: interpolateText(action.input.prompt, state.routeVars),
      typing: false,
      channel: 'dialogue',
      side: undefined,
      erase: undefined,
      continueLabel: undefined,
      continueAt: undefined,
      delivery: 'neutral',
    });
    return;
  }

  if ('say' in action) {
    if (action.say.when && !evaluateCondition(action.say.when, state.routeVars, state.inventory)) {
      incrementCursor();
      runToNextPause(loopGuard + 1);
      return;
    }
    const parsed = parseInlineSpeed(interpolateText(action.say.text ?? '', state.routeVars));
    const textSpeedRate = runtimeGameSettings.textSpeedRate;
    const textSpeed = Math.max(1, game.settings.textSpeed * textSpeedRate);
    const speedSegments = textSpeedRate === 1
      ? parsed.segments
      : parsed.segments.map((segment) => ({
          ...segment,
          speed: Math.max(1, segment.speed * textSpeedRate),
        }));
    const sayWaitMs = clampSayWaitMs(action.say.wait);
    const unskippable = action.say.unskippable === true;
    const autoAdvanceMs = clampSayWaitMs(action.say.autoAdvance);
    if (autoAdvanceTimer) {
      storyClock.clear(autoAdvanceTimer);
      autoAdvanceTimer = undefined;
    }
    clearPlayerAutoAdvance();
    currentDialogueHasAuthoredAutoAdvance = autoAdvanceMs > 0;
    currentLineUnread = !readHistory.markRead(
      readLineKey(getCurrentChapterPathKey(), state.currentSceneId, state.actionIndex),
    );
    if (action.say.sound && (!state.skipReadActive || currentLineUnread)) {
      playSound(resolveAsset(state.baseUrl, game.assets.sfx[action.say.sound]));
    }
    if (action.say.voice && !state.skipReadActive) {
      playVoice(resolveAsset(state.baseUrl, game.assets.sfx[action.say.voice]));
    } else {
      stopVoice();
    }
    const presentation = resolveSayPresentation(
      action.say.char,
      action.say.with,
      getStagedCharacterIds(),
    );
    const speakerEmotion =
      presentation.speakerEmotion ?? getVisibleCharacterEmotion(presentation.speakerId);
    const characterDefaultDelivery = presentation.speakerId
      ? game.assets.characters[presentation.speakerId]?.defaultDelivery
      : undefined;
    const channel = resolveDialogueChannel(action.say.channel, presentation.speakerId);
    const spokenSpeakerId = channel === 'thought' || channel === 'action' ? undefined : presentation.speakerId;
    const speakerName = resolveLineSpeakerName(
      game, state.currentSceneId, state.routeVars, action.say.speakerName, presentation.speakerId, channel,
    );
    const delivery = resolveDialogueDelivery(
      action.say.delivery,
      speakerEmotion,
      characterDefaultDelivery,
    );
    useVNStore.getState().clearInputGate();
    useVNStore.getState().clearChoiceGate();
    useVNStore.getState().promoteSpeaker(spokenSpeakerId);
    useVNStore.getState().setVisibleCharacters(presentation.visibleCharacterIds);
    const previousEmotions = snapshotEmotions(presentation.emotionRefs);
    syncCharacterEmotions(game, state.baseUrl, presentation.emotionRefs);
    syncCharacterFraming(game, presentation.speakerId, action.say.framing);
    applyCameraDirective(action.say.camera, presentation.speakerId);
    playLineMotions(game, presentation.speakerId, action.say.motion, presentation.emotionRefs, previousEmotions);
    const phoneAvatar = channel === 'message'
      ? resolveMessageAvatar(game, state.baseUrl, presentation.speakerId)
      : undefined;
    const phoneMedia = channel === 'message'
      ? resolveMessageMedia(state.baseUrl, action.say.media)
      : undefined;
    const phoneUnread = channel === 'message' ? phoneUnreadCount(action.say.unread) : undefined;
    useVNStore.getState().setWaitingInput(true);
    useVNStore.getState().pushStoryLog({
      kind: 'dialogue',
      speaker: speakerName,
      channel,
      ...(channel === 'message' ? { side: action.say.side ?? 'them', speakerId: spokenSpeakerId } : {}),
      ...(action.say.thread ? { thread: action.say.thread } : {}),
      ...(phoneAvatar ? { avatar: phoneAvatar } : {}),
      ...(phoneMedia ? { media: phoneMedia } : {}),
      ...(phoneUnread ? { unread: phoneUnread } : {}),
      text: parsed.text,
      chapterPath: getCurrentChapterPathKey(),
      sceneId: state.currentSceneId,
      actionIndex: state.actionIndex,
    });
    useVNStore.getState().setDialog({
      speaker: speakerName,
      speakerId: spokenSpeakerId,
      cameraTargetId: resolveDialogCameraTargetId(
        action.say.camera,
        presentation.speakerId,
      ),
      fullText: parsed.text,
      visibleText: '',
      typing: true,
      unskippable,
      channel,
      side: action.say.side,
      avatar: phoneAvatar,
      media: phoneMedia,
      unread: phoneUnread,
      erase: action.say.erase,
      continueLabel: action.say.continueLabel,
      continueAt: action.say.at,
      delivery,
    });
    // A line held on screen is held for someone reading it. Skipping read lines goes past it.
    if (sayWaitMs > 0 && !useVNStore.getState().skipReadActive) {
      useVNStore.getState().setBusy(true);
      waitTimer = storyClock.set(() => {
        waitTimer = undefined;
        useVNStore.getState().setBusy(false);
      }, sayWaitMs);
    }
    if (autoAdvanceMs > 0) {
      const expectedSceneId = state.currentSceneId;
      const expectedActionIndex = state.actionIndex;
      let autoAdvanceWaitingForTyping = false;
      const finishAutoAdvance = () => {
        const current = useVNStore.getState();
        if (
          current.isFinished ||
          !current.waitingInput ||
          current.inputGate.active ||
          current.choiceGate.active ||
          current.currentSceneId !== expectedSceneId ||
          current.actionIndex !== expectedActionIndex
        ) {
          return;
        }
        if (typeFrame !== undefined) {
          window.cancelAnimationFrame(typeFrame);
          typeFrame = undefined;
        }
        if (waitTimer) {
          storyClock.clear(waitTimer);
          waitTimer = undefined;
        }
        useVNStore.getState().setBusy(false);
        useVNStore.getState().setWaitingInput(false);
        currentDialogueHasAuthoredAutoAdvance = false;
        useVNStore
          .getState()
          .setDialog({ speaker: undefined, speakerId: undefined, fullText: '', visibleText: '', typing: false });
        incrementCursor();
        runToNextPause();
      };
      autoAdvanceTimer = storyClock.set(() => {
        autoAdvanceTimer = undefined;
        if (unskippable && useVNStore.getState().dialog.typing) {
          autoAdvanceWaitingForTyping = true;
          return;
        }
        finishAutoAdvance();
      }, Math.max(autoAdvanceMs, sayWaitMs));
      typeDialog(parsed.text, textSpeed, speedSegments, delivery, () => {
        if (autoAdvanceWaitingForTyping) {
          finishAutoAdvance();
        }
      });
      return;
    }
    typeDialog(parsed.text, textSpeed, speedSegments, delivery, schedulePlayerAutoAdvance);
    return;
  }
}

async function fetchYamlIfExists(url: string): Promise<string | undefined> {
  const response = await fetch(url, { cache: 'no-store' });
  if (!response.ok) {
    return undefined;
  }
  const text = await response.text();
  const contentType = response.headers.get('content-type') ?? '';
  const normalized = text.trimStart().toLowerCase();
  if (
    contentType.includes('text/html') ||
    normalized.startsWith('<!doctype html') ||
    normalized.startsWith('<html')
  ) {
    return undefined;
  }
  return text;
}

// The YAML parser pulls in js-yaml and zod; load it only when a game is actually opened
// so the launcher's initial bundle stays small. Callers start the import before awaiting
// their YAML fetch, so the chunk downloads in parallel with the game files.
let parserModule: Promise<typeof import('./parser')> | undefined;
function loadParser(): Promise<typeof import('./parser')> {
  parserModule ??= import('./parser').catch((error: unknown) => {
    parserModule = undefined;
    throw error;
  });
  return parserModule;
}

async function parseStartScreenFromConfig(rawConfig: string, sourcePath: string): Promise<{
  gameTitle: string;
  gameVersion?: string;
  startScreen?: GameData['startScreen'];
  seo?: GameData['meta']['seo'];
  legalNotices: NonNullable<GameData['meta']['legalNotices']>;
  uiTemplate: UiTemplateId;
}> {
  const { parseConfigYaml } = await loadParser();
  const parsed = parseConfigYaml(rawConfig, sourcePath);
  if (!parsed.data) {
    throw new Error(parsed.error?.message ?? `Failed to parse ${sourcePath}`);
  }
  return {
    gameTitle: parsed.data.data.title,
    gameVersion: parsed.data.data.version,
    startScreen: parsed.data.data.startScreen,
    seo: parsed.data.data.seo,
    legalNotices: parsed.data.data.legalNotices ?? [],
    uiTemplate: parsed.data.data.ui?.template ?? DEFAULT_UI_TEMPLATE,
  };
}

function resolveZipAssetEntry(
  zipFiles: JSZip.JSZipObject[],
  assetPath: string,
): JSZip.JSZipObject | undefined {
  const normalizedAssetPath = normalizeAssetKey(assetPath).toLowerCase();
  for (const entry of zipFiles) {
    const normalizedEntry = normalizeAssetKey(entry.name).toLowerCase();
    if (normalizedEntry === normalizedAssetPath || normalizedEntry.endsWith(`/${normalizedAssetPath}`)) {
      return entry;
    }
  }
  return undefined;
}

export async function loadUrlStartScreenPreview(url: string): Promise<StartScreenPreview> {
  const baseUrl = resolveBaseUrlFromInputUrl(url);
  const configUrl = new URL('config.yaml', baseUrl).toString();
  void loadParser().catch(() => undefined);
  const configRaw = await fetchYamlIfExists(configUrl)
    ?? (await loadUrlScreenplay(baseUrl))?.get(normalizeChapterPathKey('config.yaml'));
  if (configRaw === undefined) {
    throw new Error('config.yaml not found at game root.');
  }
  const parsedConfig = await parseStartScreenFromConfig(configRaw, 'config.yaml');
  const startScreen = parsedConfig.startScreen;
  const autosaveKey = resolveAutosaveKeyForUrl(baseUrl);
  const identity = {
    title: parsedConfig.gameTitle,
    version: parsedConfig.gameVersion,
  };
  // Same rule as the loader, so the button describes exactly what it will open.
  const saveStatus = describeStoredProgress(autosaveKey, identity);
  return {
    gameVersion: parsedConfig.gameVersion,
    saveStatus,
    gameTitle: parsedConfig.gameTitle,
    startScreen,
    seo: parsedConfig.seo,
    legalNotices: parsedConfig.legalNotices,
    uiTemplate: parsedConfig.uiTemplate,
    hasLoadableSave: saveStatus.status !== 'none',
  };
}

export async function loadZipStartScreenPreview(file: File): Promise<StartScreenPreview> {
  const { default: JSZipRuntime } = await import('jszip');
  const zip = await JSZipRuntime.loadAsync(file);
  await addZipScreenplay(zip);
  const files = Object.values(zip.files).filter((entry) => !entry.dir);
  const configEntry = files.find((entry) => normalizeChapterPathKey(entry.name) === normalizeChapterPathKey('config.yaml'));
  if (!configEntry) {
    throw new Error('config.yaml not found at game root.');
  }
  const configRaw = await configEntry.async('text');
  const parsedConfig = await parseStartScreenFromConfig(configRaw, 'config.yaml');
  const startScreen = parsedConfig.startScreen;
  if (!startScreen) {
    return {
      gameTitle: parsedConfig.gameTitle,
      startScreen: undefined,
      seo: parsedConfig.seo,
      legalNotices: parsedConfig.legalNotices,
      uiTemplate: parsedConfig.uiTemplate,
      hasLoadableSave: false,
      gameVersion: parsedConfig.gameVersion,
      saveStatus: { status: 'none' },
    };
  }
  const isResolvableLocalAsset = (path?: string): path is string =>
    typeof path === 'string' && path.length > 0 && !/^(blob:|data:|https?:)/i.test(path);
  const materializeLocalAssetUrl = async (path?: string): Promise<string | undefined> => {
    if (path && /^root:\//i.test(path)) {
      return new URL(path.slice('root:'.length), window.location.origin).toString();
    }
    if (!isResolvableLocalAsset(path)) {
      return path;
    }
    const entry = resolveZipAssetEntry(files, path);
    if (!entry) {
      return path;
    }
    const bytes = await entry.async('arraybuffer');
    const mimeType = detectMimeType(entry.name);
    const blob = mimeType ? new Blob([bytes], { type: mimeType }) : new Blob([bytes]);
    return URL.createObjectURL(blob);
  };
  // Own every preview Blob URL as one set, including optional scene layers/video.
  const paths = [...new Set([startScreen.image, startScreen.music, ...collectStartSceneAssets(startScreen.scene)]
    .filter((path): path is string => Boolean(path)))];
  const resolved = new Map<string, string>();
  try {
    const results = await Promise.allSettled(paths.map(async (path) => {
      resolved.set(path, (await materializeLocalAssetUrl(path)) ?? path);
    }));
    const failure = results.find((result) => result.status === 'rejected');
    if (failure?.status === 'rejected') throw failure.reason;
  } catch (error) {
    for (const [path, url] of resolved) if (url !== path && url.startsWith('blob:')) URL.revokeObjectURL(url);
    throw error;
  }
  const resolve = (path: string) => resolved.get(path) ?? path;
  return {
    gameTitle: parsedConfig.gameTitle,
    startScreen: {
      ...startScreen,
      image: startScreen.image ? resolve(startScreen.image) : undefined,
      music: startScreen.music ? resolve(startScreen.music) : undefined,
      scene: mapStartSceneAssets(startScreen.scene, resolve),
    },
    seo: parsedConfig.seo,
    legalNotices: parsedConfig.legalNotices,
    uiTemplate: parsedConfig.uiTemplate,
    hasLoadableSave: false,
    gameVersion: parsedConfig.gameVersion,
    saveStatus: { status: 'none' },
  };
}

/** Optional list of the folder's files, one path per line, so a screenplay folder needs no probing. */
export const SCREENPLAY_FILE_LIST_NAMES = ['files.txt', '파일목록.txt'] as const;
const SCREENPLAY_PROBE_CONCURRENCY = 6;

/**
 * Which of the files a screenplay could use exist in a hosted folder. A file list wins outright;
 * otherwise each picture is probed one extension at a time (stopping at the first hit), a few
 * pictures at once, instead of firing every name × extension request together.
 */
async function findScreenplayAssets(baseUrl: string, wanted: readonly string[]): Promise<string[]> {
  for (const name of SCREENPLAY_FILE_LIST_NAMES) {
    const list = await fetchYamlIfExists(new URL(encodeURIComponent(name), baseUrl).toString()).catch(() => undefined);
    if (list !== undefined) {
      return list.split(/\r?\n/).map((line) => line.trim().replace(/^\.?\//, '').normalize('NFC')).filter((line) => line && !line.startsWith('#'));
    }
  }
  const groups = new Map<string, string[]>();
  for (const path of wanted) {
    const key = path.replace(/\.[^./]+$/, '');
    groups.set(key, [...(groups.get(key) ?? []), path]);
  }
  const exists = async (path: string) => {
    try {
      const head = await fetch(new URL(path.split('/').map(encodeURIComponent).join('/'), baseUrl).toString(), { method: 'HEAD' });
      return head.ok && !(head.headers.get('content-type') ?? '').toLowerCase().includes('text/html');
    } catch {
      return false;
    }
  };
  const queue = [...groups.values()];
  const found: string[] = [];
  const worker = async () => {
    for (let candidates = queue.shift(); candidates; candidates = queue.shift()) {
      for (const path of candidates) {
        if (await exists(path)) { found.push(path); break; }
      }
    }
  };
  await Promise.all(Array.from({ length: SCREENPLAY_PROBE_CONCURRENCY }, worker));
  return found;
}

/**
 * 대본 모드 for a hosted folder: when there is no config.yaml, look for a screenplay file and
 * compile it. Pictures and sounds are found by name, so the folder is probed for the files the
 * screenplay could use; whatever is missing is drawn as a placeholder by the compiler.
 */
function loadUrlScreenplay(baseUrl: string): Promise<Map<string, string> | undefined> {
  const cached = screenplayByRoot.get(baseUrl);
  if (cached) return cached;
  const promise = (async () => {
    const { SCREENPLAY_FILE_NAMES, compileScreenplay } = await import('./screenplay');
    let source: string | undefined;
    for (const name of SCREENPLAY_FILE_NAMES) {
      source = await fetchYamlIfExists(new URL(encodeURIComponent(name), baseUrl).toString()).catch(() => undefined);
      if (source !== undefined) break;
    }
    if (source === undefined) return undefined;
    const { wanted } = compileScreenplay(source);
    const compiled = compileScreenplay(source, { assets: await findScreenplayAssets(baseUrl, wanted) });
    for (const warning of compiled.warnings) console.warn(`[대본] ${warning}`);
    return new Map(Object.entries(compiled.documents).map(([path, text]) => [normalizeChapterPathKey(path), text]));
  })();
  screenplayByRoot.set(baseUrl, promise);
  return promise;
}

/** 대본 모드 for a ZIP: add the compiled YAML to the archive in memory so the usual loader reads it. */
async function addZipScreenplay(zip: JSZip): Promise<void> {
  const entries = Object.values(zip.files).filter((entry) => !entry.dir);
  if (entries.some((entry) => normalizeChapterPathKey(entry.name) === normalizeChapterPathKey('config.yaml'))) return;
  const { SCREENPLAY_FILE_NAMES, compileScreenplay } = await import('./screenplay');
  const story = entries.find((entry) => (SCREENPLAY_FILE_NAMES as readonly string[]).includes(entry.name.normalize('NFC')));
  if (!story) return;
  const compiled = compileScreenplay(await story.async('text'), { assets: entries.map((entry) => entry.name) });
  for (const warning of compiled.warnings) console.warn(`[대본] ${warning}`);
  for (const [path, text] of Object.entries(compiled.documents)) zip.file(path, text);
}

async function hasYamlFileAtUrl(url: string): Promise<boolean> {
  try {
    const head = await fetch(url, { method: 'HEAD', cache: 'no-store' });
    if (head.ok) {
      const contentType = (head.headers.get('content-type') ?? '').toLowerCase();
      return !contentType.includes('text/html');
    }
    if (head.status !== 405 && head.status !== 501) {
      return false;
    }
  } catch {
    // Some hosts block HEAD while GET is allowed.
  }

  const fallback = await fetchYamlIfExists(url);
  return fallback !== undefined;
}

function getYamlFileUrlForPathKey(pathKey: string): string {
  if (!urlGameRootBase) {
    throw new Error('Game root URL is not initialized.');
  }
  return new URL(chapterPathKeyToFilePath(pathKey), urlGameRootBase).toString();
}

async function loadYamlTextByPathKey(pathKey: string): Promise<string | undefined> {
  const normalizedPathKey = normalizeChapterPathKey(pathKey);
  const cached = yamlTextCache.get(normalizedPathKey);
  if (cached) {
    return cached;
  }

  const promise = (async () => {
    if (screenplayDocuments) {
      return screenplayDocuments.get(normalizedPathKey);
    }
    if (runtimeMode === 'url') {
      if (!urlGameRootBase) {
        return undefined;
      }
      return fetchYamlIfExists(getYamlFileUrlForPathKey(normalizedPathKey));
    }
    if (runtimeMode === 'zip') {
      const entry = zipYamlByPathKey.get(normalizedPathKey);
      if (!entry) {
        return undefined;
      }
      return entry.async('text');
    }
    return undefined;
  })();
  yamlTextCache.set(normalizedPathKey, promise);
  return promise;
}

async function hasYamlByPathKey(pathKey: string): Promise<boolean> {
  const normalizedPathKey = normalizeChapterPathKey(pathKey);
  const cachedText = yamlTextCache.get(normalizedPathKey);
  if (cachedText) {
    return (await cachedText) !== undefined;
  }

  const cached = yamlExistenceCache.get(normalizedPathKey);
  if (cached) {
    return cached;
  }

  const promise = (async () => {
    if (screenplayDocuments) {
      return screenplayDocuments.has(normalizedPathKey);
    }
    if (runtimeMode === 'url') {
      if (!urlGameRootBase) {
        return false;
      }
      return hasYamlFileAtUrl(getYamlFileUrlForPathKey(normalizedPathKey));
    }
    if (runtimeMode === 'zip') {
      return zipYamlByPathKey.has(normalizedPathKey);
    }
    return false;
  })();
  yamlExistenceCache.set(normalizedPathKey, promise);
  return promise;
}

async function loadParsedConfigDocument(): Promise<ParsedConfigYaml> {
  if (parsedConfigCache) {
    return parsedConfigCache;
  }
  if (parsedConfigPromise) {
    return parsedConfigPromise;
  }

  parsedConfigPromise = (async () => {
    const configPathKey = normalizeChapterPathKey('config.yaml');
    const parser = loadParser();
    parser.catch(() => undefined);
    const raw = await loadYamlTextByPathKey(configPathKey);
    if (raw === undefined) {
      throw new Error('config.yaml not found at game root.');
    }
    const { parseConfigYaml } = await parser;
    const parsed = parseConfigYaml(raw, chapterPathKeyToFilePath(configPathKey));
    if (!parsed.data) {
      throw new Error(parsed.error?.message ?? 'Failed to parse config.yaml');
    }
    parsedConfigCache = parsed.data;
    return parsed.data;
  })();

  try {
    return await parsedConfigPromise;
  } finally {
    parsedConfigPromise = undefined;
  }
}

async function loadParsedBaseDocument(pathKey: string): Promise<ParsedBaseYaml | undefined> {
  const normalizedPathKey = normalizeChapterPathKey(pathKey);
  const cached = parsedBaseCache.get(normalizedPathKey);
  if (cached) {
    return cached;
  }

  const promise = (async () => {
    const exists = await hasYamlByPathKey(normalizedPathKey);
    if (!exists) {
      return undefined;
    }
    const parser = loadParser();
    parser.catch(() => undefined);
    const raw = await loadYamlTextByPathKey(normalizedPathKey);
    if (raw === undefined) {
      return undefined;
    }
    const { parseBaseYaml } = await parser;
    const parsed = parseBaseYaml(raw, chapterPathKeyToFilePath(normalizedPathKey));
    if (!parsed.data) {
      throw new Error(parsed.error?.message ?? `Failed to parse base layer: ${chapterPathKeyToFilePath(normalizedPathKey)}`);
    }
    return parsed.data;
  })();

  parsedBaseCache.set(normalizedPathKey, promise);
  return promise;
}

async function loadParsedChapterDocument(pathKey: string): Promise<ParsedChapterYaml> {
  const normalizedPathKey = normalizeChapterPathKey(pathKey);
  const cached = parsedChapterCache.get(normalizedPathKey);
  if (cached) {
    return cached;
  }

  const promise = (async () => {
    const parser = loadParser();
    parser.catch(() => undefined);
    const raw = await loadYamlTextByPathKey(normalizedPathKey);
    if (raw === undefined) {
      throw new Error(`Failed to load yaml: ${chapterPathKeyToFilePath(normalizedPathKey)}`);
    }
    const { parseChapterYaml } = await parser;
    const parsed = parseChapterYaml(raw, chapterPathKeyToFilePath(normalizedPathKey));
    if (!parsed.data) {
      throw new Error(parsed.error?.message ?? `Failed to parse chapter yaml: ${chapterPathKeyToFilePath(normalizedPathKey)}`);
    }
    return parsed.data;
  })();

  parsedChapterCache.set(normalizedPathKey, promise);
  return promise;
}

function getBaseLayerPathKeys(chapterPathKey: string): string[] {
  const normalizedPathKey = normalizeChapterPathKey(chapterPathKey);
  const filePath = chapterPathKeyToFilePath(normalizedPathKey);
  const directory = filePath.includes('/') ? filePath.slice(0, filePath.lastIndexOf('/')) : '';
  const segments = directory.length > 0 ? directory.split('/').filter((segment) => segment.length > 0) : [];
  const paths = [normalizeChapterPathKey('base.yaml')];
  let current = '';
  for (const segment of segments) {
    current = current ? `${current}/${segment}` : segment;
    paths.push(normalizeChapterPathKey(`${current}/base.yaml`));
  }
  return [...new Set(paths)];
}

async function loadResolvedChapterGame(pathKey: string): Promise<GameData> {
  const normalizedPathKey = normalizeChapterPathKey(pathKey);
  const cached = resolvedChapterGameCache.get(normalizedPathKey);
  if (cached) {
    return cached;
  }

  const promise = (async () => {
    const config = await loadParsedConfigDocument();
    const chapter = await loadParsedChapterDocument(normalizedPathKey);
    const basePathKeys = getBaseLayerPathKeys(normalizedPathKey);
    const bases: ParsedBaseYaml[] = [];
    for (const basePathKey of basePathKeys) {
      const baseLayer = await loadParsedBaseDocument(basePathKey);
      if (baseLayer) {
        bases.push(baseLayer);
      }
    }

    const { resolveChapterGame } = await loadParser();
    const resolved = resolveChapterGame({
      config,
      bases,
      chapter,
    });
    if (!resolved.data) {
      throw new Error(resolved.error?.message ?? `Failed to resolve chapter: ${chapterPathKeyToFilePath(normalizedPathKey)}`);
    }

    if (runtimeMode === 'zip') {
      return materializeGameAssetsFromZip(resolved.data, '', zipAssetUrlByKey);
    }
    return resolved.data;
  })();

  resolvedChapterGameCache.set(normalizedPathKey, promise);
  return promise;
}

function createUrlChapter(_url: string, name: string, pathKey: string): PreparedChapter {
  const assetOverrides: Record<string, string> = {};
  return {
    pathKey,
    name,
    baseUrl: urlGameRootBase,
    assetOverrides,
    loadGame: async () => loadResolvedChapterGame(pathKey),
  };
}

function createInMemoryChapter(raw: string, name: string, pathKey: string): PreparedChapter {
  const normalizedPathKey = normalizeChapterPathKey(pathKey);
  yamlTextCache.set(normalizedPathKey, Promise.resolve(raw));
  return {
    pathKey: normalizedPathKey,
    name,
    baseUrl: urlGameRootBase,
    assetOverrides: {},
    loadGame: async () => loadResolvedChapterGame(normalizedPathKey),
  };
}

function resolveZipAssetUrl(
  assetPath: string,
  yamlDir: string,
  zipUrlByKey: Map<string, string>,
): string | undefined {
  const normalized = collapsePathDots(assetPath);
  const normalizedLower = normalized.toLowerCase();
  const withYamlDir = collapsePathDots(`${yamlDir}${normalized}`).toLowerCase();

  const candidates = [
    normalizedLower,
    withYamlDir,
    collapsePathDots(`./${normalized}`).toLowerCase(),
    collapsePathDots(`/${normalized}`).toLowerCase(),
  ];

  for (const key of candidates) {
    const found = zipUrlByKey.get(key);
    if (found) {
      return found;
    }
  }

  for (const [key, value] of zipUrlByKey.entries()) {
    if (key.endsWith(`/${normalizedLower}`) || key === normalizedLower) {
      return value;
    }
  }

  return undefined;
}

async function rewriteLive2DJsonEntriesInZip(
  files: JSZip.JSZipObject[],
  blobMap: Record<string, string>,
  zipUrlByKey: Map<string, string>,
) {
  const jsonEntries = files.filter((entry) => isJsonAsset(entry.name));
  for (const entry of jsonEntries) {
    const normalizedName = normalizeAssetKey(entry.name);
    const modelDir = normalizedName.includes('/') ? normalizedName.slice(0, normalizedName.lastIndexOf('/') + 1) : '';
    const rawJson = await entry.async('text');
    const rewritten = rewriteLive2DModelJson(rawJson, (relativePath) =>
      resolveZipAssetUrl(relativePath, modelDir, zipUrlByKey),
    );
    if (!rewritten) {
      continue;
    }
    const blob = new Blob([rewritten], { type: 'application/json' });
    const blobUrl = URL.createObjectURL(blob);
    objectUrls.push(blobUrl);
    setAssetOverride(blobMap, entry.name, blobUrl);
    zipUrlByKey.set(normalizedName.toLowerCase(), blobUrl);
  }
}

function materializeGameAssetsFromZip(game: GameData, yamlDir: string, zipUrlByKey: Map<string, string>): GameData {
  const cloned = structuredClone(game);
  const missing: string[] = [];

  const replace = (path: string): string => {
    const url = resolveZipAssetUrl(path, yamlDir, zipUrlByKey);
    if (!url) {
      missing.push(path);
      return path;
    }
    return url;
  };

  for (const [key, value] of Object.entries(cloned.assets.backgrounds)) {
    cloned.assets.backgrounds[key] = replace(value);
  }
  for (const charDef of Object.values(cloned.assets.characters)) {
    charDef.base = replace(charDef.base);
    if (charDef.avatar) charDef.avatar = replace(charDef.avatar);
    if (charDef.emotions) {
      for (const [emoKey, emoPath] of Object.entries(charDef.emotions)) {
        charDef.emotions[emoKey] = replace(emoPath);
      }
    }
  }
  for (const [key, value] of Object.entries(cloned.assets.music)) {
    cloned.assets.music[key] = replace(value);
  }
  for (const [key, value] of Object.entries(cloned.assets.sfx)) {
    cloned.assets.sfx[key] = replace(value);
  }
  for (const item of Object.values(cloned.inventory?.defaults ?? {})) {
    if (item.image) {
      item.image = replace(item.image);
    }
  }
  if (cloned.ui?.messagePortrait) {
    cloned.ui.messagePortrait = replace(cloned.ui.messagePortrait);
  }
  for (const scene of Object.values(cloned.scenes)) {
    for (const action of scene.actions) {
      if ('video' in action) {
        const src = action.video.src;
        if (!extractYouTubeVideoId(src)) {
          action.video.src = replace(src);
        }
      }
    }
  }

  if (missing.length > 0) {
    throw new Error(`ZIP asset mapping failed. Missing: ${missing.slice(0, 8).join(', ')}`);
  }

  return cloned;
}

function createZipChapter(pathKey: string, yamlEntry: JSZip.JSZipObject): PreparedChapter {
  return {
    pathKey,
    name: yamlEntry.name,
    baseUrl: window.location.href,
    assetOverrides: zipBlobAssetMap,
    loadGame: async () => loadResolvedChapterGame(pathKey),
  };
}

// Numbered chapters are probed a window at a time instead of one request after another,
// so a twelve-chapter game no longer waits for twelve sequential round trips before it starts.
const CHAPTER_PROBE_WINDOW = 8;
async function findConsecutiveChapterNumbers(first: number): Promise<number[]> {
  const found: number[] = [];
  for (let start = first; start < MAX_CHAPTERS; start += CHAPTER_PROBE_WINDOW) {
    const window = Array.from({ length: Math.min(CHAPTER_PROBE_WINDOW, MAX_CHAPTERS - start) }, (_, index) => start + index);
    const exists = await Promise.all(window.map((chapterNo) => hasYamlByPathKey(`${chapterNo}.yaml`)));
    for (let index = 0; index < window.length; index += 1) {
      if (!exists[index]) return found;
      found.push(window[index]);
    }
  }
  return found;
}

export async function loadGameFromUrl(url: string, options: LoadGameOptions = {}) {
  resetSession();

  try {
    const absolute = new URL(url, window.location.origin);
    const baseUrl = resolveBaseUrlFromInputUrl(url);
    const resumeFromSave = options.resumeFromSave !== false;
    runtimeMode = 'url';
    urlGameRootBase = baseUrl;
    setAutosaveScopeKey(resolveAutosaveKeyForUrl(baseUrl));

    let hasConfig = await hasYamlByPathKey('config.yaml');
    if (!hasConfig) {
      // No YAML package here: a screenplay file alone is enough to run.
      screenplayByRoot.delete(baseUrl);
      const compiled = await loadUrlScreenplay(baseUrl);
      if (compiled) {
        screenplayDocuments = compiled;
        yamlTextCache = new Map<string, Promise<string | undefined>>();
        yamlExistenceCache = new Map<string, Promise<boolean>>();
        hasConfig = true;
      }
    }
    if (!hasConfig) {
      useVNStore.getState().setError({ message: 'config.yaml not found at game root.' });
      return;
    }
    const config = await loadParsedConfigDocument();
    const gameIdentity = { title: config.data.title, version: config.data.version };

    const chapters: PreparedChapter[] = [];

    const zeroUrl = new URL('0.yaml', baseUrl).toString();
    const oneUrl = new URL('1.yaml', baseUrl).toString();
    const hasZero = await hasYamlByPathKey('0.yaml');
    const declaredChapters = config.data.chapters;
    const pushChapterNumber = (chapterNo: number) => {
      const chapterUrl = new URL(`${chapterNo}.yaml`, baseUrl).toString();
      chapters.push(createUrlChapter(chapterUrl, `${chapterNo}.yaml`, normalizeChapterPathKey(`${chapterNo}.yaml`)));
    };

    if (hasZero) {
      chapters.push(createUrlChapter(zeroUrl, '0.yaml', normalizeChapterPathKey('0.yaml')));
      if (declaredChapters) {
        for (const chapterNo of resolveDeclaredChapterNumbers({ declaredCount: declaredChapters, startsAtZero: true }).slice(1)) {
          pushChapterNumber(chapterNo);
        }
      } else {
        for (const chapterNo of await findConsecutiveChapterNumbers(1)) pushChapterNumber(chapterNo);
      }
    } else {
      const hasOne = await hasYamlByPathKey('1.yaml');
      if (hasOne) {
        chapters.push(createUrlChapter(oneUrl, '1.yaml', normalizeChapterPathKey('1.yaml')));
        if (declaredChapters) {
          for (const chapterNo of resolveDeclaredChapterNumbers({ declaredCount: declaredChapters, startsAtZero: false }).slice(1)) {
            pushChapterNumber(chapterNo);
          }
        } else {
          for (const chapterNo of await findConsecutiveChapterNumbers(2)) pushChapterNumber(chapterNo);
        }
      }
    }

    if (chapters.length === 0) {
      if (url.endsWith('.yaml') || url.endsWith('.yml')) {
        const fallbackText = await fetchYamlIfExists(absolute.toString());
        if (fallbackText === undefined) {
          useVNStore.getState().setError({ message: `Failed to load yaml: ${absolute.toString()}` });
          return;
        }
        chapters.push(
          createInMemoryChapter(
            fallbackText,
            absolute.pathname.split('/').pop() ?? 'chapter.yaml',
            normalizeChapterPathKey(absolute.pathname.split('/').pop() ?? 'chapter.yaml'),
          ),
        );
      } else {
        useVNStore.getState().setError({
          message: 'Numbered chapter YAML not found. Add 0.yaml or 1.yaml.',
        });
        return;
      }
    }

    // 이어하기 resumes the newest save (auto, manual 1–3, chapter). An older authored
    // version is still resumed: the start screen told the player before this call.
    const loadedProgress = resumeFromSave
      ? loadProgress(gameIdentity)
      : { source: 'none' as const, save: undefined };
    const save = loadedProgress.save;
    if (save) {
      trimChoiceRecoveryTrail(save);
      const resumed = await startPreparedChaptersFromSave(chapters, save);
      migrateLegacyProgressIfNeeded(loadedProgress.source, save, resumed);
      return;
    }

    useVNStore.getState().clearRouteHistory();
    useVNStore.getState().clearStoryLog();
    useVNStore.getState().setResolvedEndingId(undefined);
    clearChoiceRecoveryPoint();
    await startPreparedChapters(chapters, 0);
  } catch (error) {
    useVNStore.getState().setChapterLoading(false, 0);
    useVNStore.getState().setError({ message: error instanceof Error ? error.message : 'Failed to load game' });
  }
}

export async function loadGameFromZip(file: File, options: LoadGameOptions = {}) {
  resetSession();

  try {
    const resumeFromSave = options.resumeFromSave !== false;
    runtimeMode = 'zip';
    setAutosaveScopeKey(resolveAutosaveKeyForZip(file));
    const { default: JSZipRuntime } = await import('jszip');
    const zip = await JSZipRuntime.loadAsync(file);
    await addZipScreenplay(zip);
    const files = Object.values(zip.files).filter((entry) => !entry.dir);
    const yamlFiles = files.filter((entry) => /\.ya?ml$/i.test(entry.name));
    const chapterCandidateYamlFiles = yamlFiles.filter((entry) => !/(^|\/)(config|base)\.ya?ml$/i.test(entry.name));

    if (yamlFiles.length === 0) {
      useVNStore.getState().setError({ message: 'ZIP 안에서 .yaml 또는 .yml 파일을 찾지 못했습니다.' });
      return;
    }

    zipYamlByPathKey = new Map<string, JSZip.JSZipObject>();
    for (const entry of yamlFiles) {
      zipYamlByPathKey.set(normalizeChapterPathKey(entry.name), entry);
    }

    const hasConfig = await hasYamlByPathKey('config.yaml');
    if (!hasConfig) {
      useVNStore.getState().setError({ message: 'config.yaml not found at game root.' });
      return;
    }
    const config = await loadParsedConfigDocument();
    const gameIdentity = { title: config.data.title, version: config.data.version };

    const numbered = chapterCandidateYamlFiles
      .map((entry) => {
        const match = entry.name.match(/^(\d+)\.ya?ml$/i);
        return match ? { entry, order: Number(match[1]) } : null;
      })
      .filter((v): v is { entry: (typeof yamlFiles)[number]; order: number } => v !== null)
      .sort((a, b) => a.order - b.order);

    const selectedYaml =
      numbered.length > 0
        ? numbered.map((item) => item.entry)
        : [
            chapterCandidateYamlFiles.find((entry) => /(^|\/)sample\.ya?ml$/i.test(entry.name)) ??
              [...chapterCandidateYamlFiles].sort((a, b) => a.name.localeCompare(b.name))[0],
          ];

    if (selectedYaml.length === 0 || !selectedYaml[0]) {
      useVNStore.getState().setError({ message: '실행 가능한 챕터 YAML(예: 0.yaml, 1.yaml, sample.yaml)을 찾지 못했습니다.' });
      return;
    }

    const blobMap: Record<string, string> = {};
    const zipUrlByKey = new Map<string, string>();
    for (const entry of files) {
      const bytes = await entry.async('arraybuffer');
      const mimeType = detectMimeType(entry.name);
      const blob = mimeType ? new Blob([bytes], { type: mimeType }) : new Blob([bytes]);
      const blobUrl = URL.createObjectURL(blob);
      objectUrls.push(blobUrl);
      setAssetOverride(blobMap, entry.name, blobUrl);
      zipUrlByKey.set(normalizeAssetKey(entry.name).toLowerCase(), blobUrl);
    }
    await rewriteLive2DJsonEntriesInZip(files, blobMap, zipUrlByKey);
    zipBlobAssetMap = blobMap;
    zipAssetUrlByKey = zipUrlByKey;

    const chapters: PreparedChapter[] = [];
    for (const yamlEntry of selectedYaml) {
      const pathKey = normalizeChapterPathKey(yamlEntry.name);
      chapters.push(createZipChapter(pathKey, yamlEntry));
    }

    const loadedProgress = resumeFromSave
      ? loadProgress(gameIdentity)
      : { source: 'none' as const, save: undefined };
    const save = loadedProgress.save;
    if (save) {
      trimChoiceRecoveryTrail(save);
      await startPreparedChaptersFromSave(chapters, save);
      return;
    }

    useVNStore.getState().clearRouteHistory();
    useVNStore.getState().clearStoryLog();
    useVNStore.getState().setResolvedEndingId(undefined);
    clearChoiceRecoveryPoint();
    await startPreparedChapters(chapters, 0);
  } catch (error) {
    useVNStore.getState().setChapterLoading(false, 0);
    useVNStore.getState().setError({
      message: error instanceof Error ? error.message : 'ZIP 처리 중 오류가 발생했습니다.',
    });
  }
}

export function handleAdvance(confirmAction = false) {
  const state = useVNStore.getState();
  if (presentationCovered || !state.game || state.error || state.isFinished || state.gameOver || state.chapterLoading || state.dialogUiHidden) {
    return;
  }
  if (state.videoCutscene.active) {
    revealVideoSkipGuide();
    return;
  }
  if (state.busy) {
    return;
  }

  if (state.waitingInput) {
    if (state.inputGate.active || state.choiceGate.active) {
      return;
    }
    if (state.dialog.typing && state.dialog.unskippable) {
      return;
    }
    if (state.dialog.typing && state.game.settings.clickToInstant) {
      if (typeFrame !== undefined) {
        window.cancelAnimationFrame(typeFrame);
        typeFrame = undefined;
      }
      useVNStore.getState().setDialog({
        typing: false,
        visibleText: state.dialog.fullText,
      });
      schedulePlayerAutoAdvance();
      return;
    }
    if (state.dialog.continueLabel && (!confirmAction || state.dialog.typing)) return;
    clearPlayerAutoAdvance();
    currentDialogueHasAuthoredAutoAdvance = false;
    currentLineUnread = false;
    useVNStore.getState().setWaitingInput(false);
    if (autoAdvanceTimer) {
      storyClock.clear(autoAdvanceTimer);
      autoAdvanceTimer = undefined;
    }
    useVNStore.getState().clearInputGate();
    useVNStore.getState().setDialog({ speaker: undefined, speakerId: undefined, fullText: '', visibleText: '', typing: false });
    incrementCursor();
    runToNextPause();
    return;
  }

  runToNextPause();
}

export async function restartFromBeginning() {
  previousStoryNode = undefined;
  storyJourney.current = undefined;
  if (preparedChapters.length === 0) {
    return;
  }
  localStorage.removeItem(currentAutosaveKey);
  localStorage.removeItem(resolveSaveSlotKey('chapter'));
  clearChoiceRecoveryPoint();
  clearTimers();
  useVNStore.getState().clearVideoCutscene();
  useVNStore.getState().setGameOver(undefined);
  useVNStore.getState().setFinished(false);
  useVNStore.getState().setWaitingInput(false);
  useVNStore.getState().clearInputGate();
  useVNStore.getState().clearChoiceGate();
  useVNStore.getState().setDialogUiHidden(false);
  useVNStore.getState().setDialog({ speaker: undefined, speakerId: undefined, fullText: '', visibleText: '', typing: false });
  useVNStore.getState().setRouteVars({});
  useVNStore.getState().setInventory({});
  useVNStore.getState().setSceneTime(undefined);
  useVNStore.getState().clearRouteHistory();
  useVNStore.getState().clearStoryLog();
  useVNStore.getState().setResolvedEndingId(undefined);
  await startChapter(0);
}

function completeInputSuccess(answer: string, matchedRoute?: InputRoute) {
  const state = useVNStore.getState();
  const historyKey = state.inputGate.saveAs ?? `${state.currentSceneId}:${state.actionIndex}`;
  if (state.inputGate.saveAs) {
    useVNStore.getState().patchRouteVars({ [state.inputGate.saveAs]: answer });
  }
  useVNStore.getState().pushRouteHistory({
    kind: 'input',
    key: historyKey,
    value: answer,
    chapterPath: getCurrentChapterPathKey(),
    sceneId: state.currentSceneId,
    actionIndex: state.actionIndex,
  });
  useVNStore.getState().pushStoryLog({
    kind: 'input',
    prompt: state.inputGate.prompt,
    value: answer,
    chapterPath: getCurrentChapterPathKey(),
    sceneId: state.currentSceneId,
    actionIndex: state.actionIndex,
  });
  applyStateSet(matchedRoute?.set);
  applyStateAdd(matchedRoute?.add);
  useVNStore.getState().setWaitingInput(false);
  useVNStore.getState().clearInputGate();
  useVNStore.getState().clearChoiceGate();
  useVNStore.getState().setDialog({ speaker: undefined, speakerId: undefined, fullText: '', visibleText: '', typing: false });
  if (matchedRoute?.goto) {
    const chapterTarget = normalizeGotoChapterTarget(matchedRoute.goto);
    if (chapterTarget) {
      void jumpToChapterPath(chapterTarget);
      return;
    }
    setCursor(matchedRoute.goto, 0);
  } else {
    incrementCursor();
  }
  runToNextPause();
}

export function resetApproachProgress() {
  const state = useVNStore.getState();
  const { choiceGate } = state;
  if (storyClock.paused || state.busy || !choiceGate.active || choiceGate.presentation !== 'approach'
      || !choiceGate.approachSteps.some(step => step > 0)) return;
  state.setChoiceGate({ approachSteps: choiceGate.options.map(() => 0), approachSwitched: true });
  state.setMood(choiceGate.approachBaseMood);
  state.setDialog({ fullText: choiceGate.prompt, visibleText: choiceGate.prompt, typing: false });
}

export function submitChoiceOption(optionIndex: number, skipForgiveOnce = false) {
  const state = useVNStore.getState();
  if (storyClock.paused || !state.game || state.busy || !state.waitingInput || !state.choiceGate.active) {
    return;
  }

  const selected = state.choiceGate.options[optionIndex];
  if (!selected) {
    return;
  }

  // If the option is locked, do nothing (blocked from selection)
  if (state.choiceGate.lockedOptionIndexes.includes(optionIndex)) {
    return;
  }

  // 다가가기: 아직 닿지 않았으면 한 걸음만 가고 선택지에 그대로 머문다.
  if (state.choiceGate.presentation === 'approach' && selected.at) {
    const taken = state.choiceGate.approachSteps[optionIndex] ?? 0;
    const clicks = state.choiceGate.clicks ?? (selected.reveal?.length ?? 0) + 1;
    if (taken + 1 < clicks) {
      const line = selected.reveal?.[taken];
      const previousTarget = state.choiceGate.approachSteps.findIndex(step => step > 0);
      const steps = state.choiceGate.options.map((_, index) => index === optionIndex ? taken + 1 : 0);
      useVNStore.getState().setChoiceGate({
        approachSteps: steps,
        approachSwitched: previousTarget >= 0 && previousTarget !== optionIndex,
      });
      const tone = selected.mood ?? state.choiceGate.mood;
      if (tone) {
        const level = Math.min(3, taken + 1);
        useVNStore.getState().setMood({ tone, level, tremor: false });
      } else {
        useVNStore.getState().setMood(state.choiceGate.approachBaseMood);
      }
      const text = line ? interpolateText(line, state.routeVars) : state.choiceGate.prompt;
      useVNStore.getState().setDialog({
        speaker: undefined,
        speakerId: undefined,
        fullText: text,
        visibleText: text,
        typing: false,
        channel: 'narration',
      });
      if (line) useVNStore.getState().pushStoryLog({
        kind: 'dialogue',
        channel: 'narration',
        text,
        chapterPath: getCurrentChapterPathKey(),
        sceneId: state.currentSceneId,
        actionIndex: state.actionIndex,
      });
      return;
    }
  }

  const effectiveForgiveOnce = selected.forgiveOnce ?? state.choiceGate.forgiveOnceDefault;
  const alreadyForgiven = state.choiceGate.forgivenOptionIndexes.includes(optionIndex);
  if (!skipForgiveOnce && effectiveForgiveOnce && !alreadyForgiven) {
    useVNStore.getState().setChoiceGate({
      forgivenOptionIndexes: [...state.choiceGate.forgivenOptionIndexes, optionIndex],
    });
    const message = selected.forgiveMessage ?? state.choiceGate.forgiveMessage ?? DEFAULT_CHOICE_FORGIVE_MESSAGE;
    useVNStore.getState().setDialog({
      speaker: undefined,
      speakerId: undefined,
      fullText: message,
      visibleText: message,
      typing: false,
      channel: 'system',
    });
    return;
  }

  if (choiceTimer) {
    storyClock.clear(choiceTimer);
    choiceTimer = undefined;
  }

  const mapPath = getCurrentChapterPathKey();
  const savedValue = choiceSaveValue(selected);
  if (mapPath) {
    const mapId = storyNodeId(mapPath, state.currentSceneId, state.actionIndex);
    const choices = storyJourney.choices[mapId] ?? [];
    if (!choices.includes(savedValue)) storyJourney.choices[mapId] = [...choices, savedValue];
  }
  recordChoiceRecoveryPoint({
    ...createSaveProgress(state.currentSceneId, state.actionIndex),
    choiceAttempt: {
      key: state.choiceGate.key,
      value: savedValue,
      ...(selected.saveText === undefined ? {} : { label: selected.text }),
      optionIndex,
      ledToGameOver: false,
    },
  });
  useVNStore.getState().pushRouteHistory({
    kind: 'choice',
    key: state.choiceGate.key,
    value: savedValue,
    chapterPath: getCurrentChapterPathKey(),
    sceneId: state.currentSceneId,
    actionIndex: state.actionIndex,
  });
  useVNStore.getState().pushStoryLog({
    kind: 'choice',
    prompt: state.choiceGate.prompt,
    value: selected.text,
    chapterPath: getCurrentChapterPathKey(),
    sceneId: state.currentSceneId,
    actionIndex: state.actionIndex,
  });
  applyStateSet(selected.set);
  applyStateAdd(selected.add);
  useVNStore.getState().setWaitingInput(false);
  useVNStore.getState().clearInputGate();
  useVNStore.getState().clearChoiceGate();
  useVNStore.getState().setDialog({ speaker: undefined, speakerId: undefined, fullText: '', visibleText: '', typing: false });
  if (selected.gameOver) {
    const authoredAction = state.game?.scenes[state.currentSceneId]?.actions[state.actionIndex];
    const authoredIndex = authoredAction && 'choice' in authoredAction ? authoredAction.choice.options.indexOf(selected) : optionIndex;
    recordStoryMapStop(`:death:${authoredIndex}`);
    triggerGameOver(selected.gameOver);
    return;
  }
  if (selected.goto) {
    const chapterTarget = normalizeGotoChapterTarget(selected.goto);
    if (chapterTarget) {
      void jumpToChapterPath(chapterTarget);
      return;
    }
    setCursor(selected.goto, 0);
  } else {
    incrementCursor();
  }
  runToNextPause();
}

export function submitInputAnswer(rawAnswer: string) {
  const state = useVNStore.getState();
  if (storyClock.paused || !state.game || state.busy || !state.waitingInput || !state.inputGate.active) {
    return;
  }

  const typed = normalizeInputAnswer(rawAnswer);
  const matchedRoute = state.inputGate.routes.find((route) => normalizeInputAnswer(route.equals) === typed);
  if (matchedRoute) {
    completeInputSuccess(typed, matchedRoute);
    return;
  }

  if (state.inputGate.correct === undefined) {
    // Free text: keep the player's spelling and spacing, only trimming and collapsing runs of spaces.
    const limit = state.inputGate.maxLength ?? 12;
    const value = Array.from(rawAnswer.trim().replace(/\s+/g, ' ')).slice(0, limit).join('').trim()
      || state.inputGate.defaultValue
      || '';
    if (value) {
      completeInputSuccess(value);
      return;
    }
  } else if (typed === normalizeInputAnswer(state.inputGate.correct)) {
    completeInputSuccess(typed);
    return;
  }

  const nextAttempt = state.inputGate.attemptCount + 1;
  const message = getInputErrorMessage(state.inputGate.errors, nextAttempt);
  useVNStore.getState().setInputGate({ attemptCount: nextAttempt });
  useVNStore.getState().setDialog({
    speaker: undefined,
    speakerId: undefined,
    fullText: message,
    visibleText: message,
    typing: false,
  });
}
