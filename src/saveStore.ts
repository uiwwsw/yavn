// Save slots in localStorage: the stored shape, reading it back safely, and what 이어하기 would load.
// Kept apart from the engine so the library page can show progress without loading the runtime.
import { MAX_STORY_LOG_ENTRIES } from './history';
import { normalizeChapterPathKey, normalizeGotoChapterTarget } from './chapterPaths';
import type { RouteHistoryEntry, RouteVarValue, StoryLogEntry } from './types';

export const LEGACY_AUTOSAVE_KEY = 'vn-engine-autosave';

export const GAME_AUTOSAVE_KEY_PREFIX = 'vn-engine-autosave:game:';

export const SAVE_PROGRESS_SCHEMA_VERSION = 2;

export const MANUAL_SAVE_SUFFIX = ':manual';

export const CHAPTER_SAVE_SUFFIX = ':chapter';

export const QUICK_SAVE_SUFFIX = ':quick';

export type InventoryOwnedMap = Record<string, boolean>;

export type ChoiceAttempt = {
  key: string;
  value: string;
  label?: string;
  optionIndex: number;
  ledToGameOver: boolean;
};

export type SaveProgress = {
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
  sceneLocation?: string;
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

export function saveProgressToKey(key: string, payload: SaveProgress): boolean {
  try {
    localStorage.setItem(key, JSON.stringify(payload));
    return true;
  } catch {
    return false;
  }
}

export function parseSaveProgress(raw: string | null): SaveProgress | undefined {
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
      sceneLocation?: unknown;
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
      ...(typeof parsed.sceneLocation === 'string' && parsed.sceneLocation.trim() ? { sceneLocation: parsed.sceneLocation } : {}),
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

export function loadProgressByKey(key: string): SaveProgress | undefined {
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

export type GameSaveIdentity = {
  title: string;
  version?: string;
};

export function normalizeGameVersion(version: string | undefined): string | undefined {
  const normalized = version?.trim();
  return normalized ? normalized : undefined;
}

export function isSaveCompatibleWithGameIdentity(save: SaveProgress, identity: GameSaveIdentity): boolean {
  if (save.gameTitle && save.gameTitle !== identity.title) {
    return false;
  }
  const savedVersion = normalizeGameVersion(save.gameVersion);
  const currentVersion = normalizeGameVersion(identity.version);
  return !savedVersion || !currentVersion || savedVersion === currentVersion;
}

/** Same game (title), any authored version. Older versions are loadable after the player is told. */
export function isSameGameAsIdentity(save: SaveProgress, identity: Partial<GameSaveIdentity>): boolean {
  return !save.gameTitle || !identity.title || save.gameTitle === identity.title;
}

export function isVersionMismatch(save: SaveProgress, version: string | undefined): boolean {
  const saved = normalizeGameVersion(save.gameVersion);
  const current = normalizeGameVersion(version);
  return Boolean(saved && current && saved !== current);
}

export const RESUME_SLOTS = ['auto', ...MANUAL_SAVE_SLOTS, 'chapter', 'quick'] as const;

export function resolveSaveSlotKeyFor(scopeKey: string, slot: SaveSlotKind): string {
  if (slot === 'manual') return `${scopeKey}${MANUAL_SAVE_SUFFIX}`;
  if (slot === 'manual2' || slot === 'manual3') return `${scopeKey}${MANUAL_SAVE_SUFFIX}-${slot.slice(-1)}`;
  if (slot === 'chapter') return `${scopeKey}${CHAPTER_SAVE_SUFFIX}`;
  if (slot === 'quick') return `${scopeKey}${QUICK_SAVE_SUFFIX}`;
  return scopeKey;
}

export function savedAtTime(save: SaveProgress): number {
  const parsed = Date.parse(save.savedAt ?? '');
  return Number.isFinite(parsed) ? parsed : 0;
}

/**
 * The single rule for 이어하기: the newest save of this game among auto, manual 1–3 and
 * chapter, by savedAt. Ties go to the auto slot, which is written on every step.
 */
export function findLatestProgress(scopeKey: string, identity: Partial<GameSaveIdentity>): { slot: SaveSlotKind; save: SaveProgress } | undefined {
  let best: { slot: SaveSlotKind; save: SaveProgress } | undefined;
  for (const slot of RESUME_SLOTS) {
    const save = loadProgressByKey(resolveSaveSlotKeyFor(scopeKey, slot));
    if (!save || !isSameGameAsIdentity(save, identity)) continue;
    if (!best || savedAtTime(save) > savedAtTime(best.save)) best = { slot, save };
  }
  return best;
}

export function summarizeSave(slot: SaveSlotKind, save: SaveProgress, currentVersion?: string): SaveSlotSummary {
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

export function describeStoredProgress(scopeKey: string, identity: Partial<GameSaveIdentity>): StoredProgressStatus {
  const latest = findLatestProgress(scopeKey, identity)
    ?? (() => {
      const legacy = scopeKey !== LEGACY_AUTOSAVE_KEY && identity.title ? loadProgressByKey(LEGACY_AUTOSAVE_KEY) : undefined;
      return legacy && legacy.gameTitle === identity.title ? { slot: 'auto' as const, save: legacy } : undefined;
    })();
  if (!latest) return { status: 'none', currentVersion: identity.version };
  const slot = summarizeSave(latest.slot, latest.save, identity.version);
  return { status: slot.versionMismatch ? 'older-version' : 'resume', slot, currentVersion: identity.version };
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
