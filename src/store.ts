import { create } from 'zustand';
import { DEFAULT_BACKGROUND_PRESENTATION } from './cinematic';
import { appendStoryLogEntry } from './history';
import { reconcileSticker } from './assetTransition';
import type {
  AttackPresentation,
  BackgroundPresentation,
  CharacterSlot,
  CharacterStance,
  CharacterMotionState,
  PlaceCaption,
  ChoiceGateState,
  MoodState,
  DialogueChannel,
  DialogueDelivery,
  GameData,
  GameOverDefinition,
  InputGateState,
  Position,
  RouteHistoryEntry,
  RouteVarValue,
  PhoneMedia,
  StoryLogEntry,
  StickerSlot,
  StageCameraState,
  UiTemplateId,
  VNError,
  VideoCutsceneState,
  MeterChange,
} from './types';
import { DEFAULT_STAGE_CAMERA } from './stageCamera';
import { DEFAULT_UI_TEMPLATE } from './uiTemplates';

type DialogState = {
  speaker?: string;
  speakerId?: string;
  cameraTargetId?: string;
  fullText: string;
  visibleText: string;
  typing: boolean;
  unskippable: boolean;
  channel: DialogueChannel;
  side?: 'me' | 'them';
  /** message channel: the speaker's profile picture and the attachment, already resolved. */
  avatar?: string;
  media?: PhoneMedia;
  /** message channel: the unread count printed beside the bubble, 1 or more. */
  unread?: number;
  erase?: boolean;
  continueLabel?: string;
  continueAt?: { x: number; y: number };
  delivery: DialogueDelivery;
};

// Captions can be cleared and replaced in one React batch; keys must still change.
let placeCaptionSequence = 0;

type VNState = {
  game?: GameData;
  baseUrl: string;
  assetOverrides: Record<string, string>;
  error?: VNError;
  chapterIndex: number;
  chapterTotal: number;
  chapterLoading: boolean;
  chapterLoadingProgress: number;
  chapterLoadingMessage?: string;
  uiTemplate: UiTemplateId;
  currentSceneId: string;
  actionIndex: number;
  background?: string;
  backgroundPresentation: BackgroundPresentation;
  attack?: AttackPresentation;
  characterStances: Record<string, CharacterStance>;
  characterMotions: Record<string, CharacterMotionState>;
  placeCaption?: PlaceCaption;
  sceneTime?: string;
  sceneLocation?: string;
  lastSceneIntro?: string;
  stickers: Record<string, StickerSlot>;
  characters: Partial<Record<Position, CharacterSlot>>;
  speakerOrder: string[];
  visibleCharacterIds: string[];
  camera: StageCameraState;
  currentMusic?: string;
  dialog: DialogState;
  dialogUiHidden: boolean;
  skipReadActive: boolean;
  effect?: string;
  mood?: MoodState;
  videoCutscene: VideoCutsceneState;
  inputGate: InputGateState;
  choiceGate: ChoiceGateState;
  routeVars: Record<string, RouteVarValue>;
  routeHistory: RouteHistoryEntry[];
  storyLog: StoryLogEntry[];
  resolvedEndingId?: string;
  gameOver?: GameOverDefinition;
  /** Set when a save could not resume at its exact spot (an older story version). */
  resumeNotice?: string;
  inventory: Record<string, boolean>;
  /** Presentation only. Restoring inventory never queues a pickup. */
  pickups: string[];
  busy: boolean;
  waitingInput: boolean;
  isFinished: boolean;
  setError: (error?: VNError) => void;
  setChapterMeta: (index: number, total: number) => void;
  setChapterLoading: (loading: boolean, progress?: number, message?: string) => void;
  setUiTemplate: (template: UiTemplateId) => void;
  setGame: (game: GameData, baseUrl: string, assetOverrides?: Record<string, string>) => void;
  setCursor: (sceneId: string, actionIndex: number) => void;
  setBackground: (url: string, presentation?: Omit<BackgroundPresentation, 'revision'>) => void;
  setAttack: (attack?: AttackPresentation) => void;
  setCharacterStance: (id: string, stance?: Omit<CharacterStance, 'revision'>) => void;
  setCharacterMotion: (id: string, motion?: Omit<CharacterMotionState, 'revision'>) => void;
  setPlaceCaption: (text?: string, centered?: boolean, automatic?: boolean) => void;
  setSceneTime: (time?: string) => void;
  setSticker: (sticker: StickerSlot) => void;
  clearSticker: (id: string) => void;
  clearAllStickers: () => void;
  setCharacter: (position: Position, slot: CharacterSlot) => void;
  promoteSpeaker: (speakerId?: string) => void;
  setVisibleCharacters: (ids: string[]) => void;
  setCamera: (camera: StageCameraState) => void;
  setMusic: (url?: string) => void;
  setDialog: (dialog: Partial<DialogState>) => void;
  setDialogUiHidden: (hidden: boolean) => void;
  setSkipReadActive: (active: boolean) => void;
  setEffect: (effect?: string) => void;
  setMood: (mood?: MoodState) => void;
  setVideoCutscene: (video: Partial<VideoCutsceneState>) => void;
  clearVideoCutscene: () => void;
  setInputGate: (inputGate: Partial<InputGateState>) => void;
  clearInputGate: () => void;
  setChoiceGate: (choiceGate: Partial<ChoiceGateState>) => void;
  clearChoiceGate: () => void;
  setRouteVars: (routeVars: Record<string, RouteVarValue>) => void;
  meterChange?: MeterChange;
  setMeterChange: (change?: Omit<MeterChange, 'revision'>) => void;
  patchRouteVars: (routeVars: Record<string, RouteVarValue>) => void;
  addRouteVars: (routeVars: Record<string, number>) => void;
  setInventory: (inventory: Record<string, boolean>) => void;
  patchInventory: (inventory: Record<string, boolean>) => void;
  setInventoryItem: (itemId: string, owned: boolean) => void;
  pushRouteHistory: (entry: RouteHistoryEntry) => void;
  clearRouteHistory: () => void;
  pushStoryLog: (entry: StoryLogEntry) => void;
  clearStoryLog: () => void;
  setResolvedEndingId: (endingId?: string) => void;
  setGameOver: (gameOver?: GameOverDefinition) => void;
  setResumeNotice: (notice?: string) => void;
  setBusy: (busy: boolean) => void;
  setWaitingInput: (waiting: boolean) => void;
  setFinished: (finished: boolean) => void;
  resetPresentation: () => void;
};

const initialDialog: DialogState = {
  speaker: undefined,
  speakerId: undefined,
  cameraTargetId: undefined,
  fullText: '',
  visibleText: '',
  typing: false,
  unskippable: false,
  channel: 'dialogue',
  delivery: 'neutral',
};

function haveSameOrderedIds(left: readonly string[], right: readonly string[]): boolean {
  return left.length === right.length && left.every((id, index) => id === right[index]);
}

function haveSameCamera(left: StageCameraState, right: StageCameraState): boolean {
  return left.shot === right.shot
    && left.target === right.target
    && left.transition === right.transition
    && left.duration === right.duration;
}

function haveSameCharacterSlot(left: CharacterSlot | undefined, right: CharacterSlot): boolean {
  return left?.id === right.id
    && left.kind === right.kind
    && left.source === right.source
    && left.emotion === right.emotion
    && left.facing === right.facing
    && left.placement === right.placement
    && left.framing.name === right.framing.name
    && left.framing.scale === right.framing.scale
    && left.framing.cropBottom === right.framing.cropBottom
    && left.framing.x === right.framing.x
    && left.framing.y === right.framing.y
    && left.calibration.scale === right.calibration.scale
    && left.calibration.x === right.calibration.x
    && left.calibration.y === right.calibration.y
    && left.calibration.spacing === right.calibration.spacing
    && left.enterEffect === right.enterEffect
    && left.enterLayout === right.enterLayout
    && left.enterDuration === right.enterDuration
    && left.enterEasing === right.enterEasing
    && left.enterDelay === right.enterDelay;
}

const initialVideoCutscene: VideoCutsceneState = {
  active: false,
  src: undefined,
  youtubeId: undefined,
  holdToSkipMs: 800,
  guideVisible: false,
  skipProgress: 0,
};

const initialInputGate: InputGateState = {
  active: false,
  prompt: '',
  correct: undefined,
  maxLength: undefined,
  defaultValue: undefined,
  errors: [],
  attemptCount: 0,
  saveAs: undefined,
  routes: [],
};

const initialChoiceGate: ChoiceGateState = {
  active: false,
  presentation: 'dialogue',
  key: '',
  prompt: '',
  forgiveOnceDefault: false,
  forgiveMessage: undefined,
  forgivenOptionIndexes: [],
  timeoutMs: undefined,
  timeoutOptionIndex: undefined,
  approachSteps: [],
  mood: undefined,
  lockedOptionIndexes: [],
  options: [],
};

// Monotonic across characters and clears, so a re-requested motion never reuses a key.
let characterMotionRevision = 0;

export const useVNStore = create<VNState>((set) => ({
  backgroundPresentation: DEFAULT_BACKGROUND_PRESENTATION,
  baseUrl: '/',
  assetOverrides: {},
  chapterIndex: 0,
  chapterTotal: 0,
  chapterLoading: false,
  chapterLoadingProgress: 0,
  chapterLoadingMessage: undefined,
  uiTemplate: DEFAULT_UI_TEMPLATE,
  currentSceneId: '',
  actionIndex: 0,
  stickers: {},
  characterStances: {},
  characterMotions: {},
  characters: {},
  speakerOrder: [],
  visibleCharacterIds: [],
  camera: DEFAULT_STAGE_CAMERA,
  dialog: initialDialog,
  dialogUiHidden: false,
  skipReadActive: false,
  videoCutscene: initialVideoCutscene,
  inputGate: initialInputGate,
  choiceGate: initialChoiceGate,
  routeVars: {},
  inventory: {},
  pickups: [],
  routeHistory: [],
  storyLog: [],
  resolvedEndingId: undefined,
  gameOver: undefined,
  busy: false,
  waitingInput: false,
  isFinished: false,
  setError: (error) => set({ error }),
  setChapterMeta: (chapterIndex, chapterTotal) => set({ chapterIndex, chapterTotal }),
  setChapterLoading: (chapterLoading, chapterLoadingProgress = 0, chapterLoadingMessage) =>
    set({ chapterLoading, chapterLoadingProgress, chapterLoadingMessage }),
  setUiTemplate: (uiTemplate) => set({ uiTemplate }),
  setGame: (game, baseUrl, assetOverrides = {}) =>
    set((state) => ({
      game,
      baseUrl,
      assetOverrides,
      error: undefined,
      currentSceneId: game.script[0].scene,
      actionIndex: 0,
      background: undefined,
      backgroundPresentation: { ...DEFAULT_BACKGROUND_PRESENTATION, revision: state.backgroundPresentation.revision + 1 },
      stickers: {},
      characters: {},
      speakerOrder: [],
      visibleCharacterIds: [],
      camera: DEFAULT_STAGE_CAMERA,
      currentMusic: undefined,
      dialog: initialDialog,
      dialogUiHidden: false,
      skipReadActive: false,
      videoCutscene: initialVideoCutscene,
      inputGate: initialInputGate,
      choiceGate: initialChoiceGate,
      routeVars: state.routeVars,
      inventory: state.inventory,
      routeHistory: state.routeHistory,
      storyLog: state.storyLog,
      resolvedEndingId: state.resolvedEndingId,
      gameOver: undefined,
      attack: undefined,
      characterStances: {},
      characterMotions: {},
      placeCaption: undefined,
      sceneLocation: undefined,
      lastSceneIntro: undefined,
      sceneTime: game.scenes[game.script[0].scene]?.time,
      effect: undefined,
      mood: undefined,
      busy: false,
      waitingInput: false,
      isFinished: false,
      pickups: [],
    })),
  setCursor: (sceneId, actionIndex) => set({ currentSceneId: sceneId, actionIndex }),
  setBackground: (url, presentation = DEFAULT_BACKGROUND_PRESENTATION) => set((state) => ({
    background: url,
    backgroundPresentation: { ...presentation, revision: state.backgroundPresentation.revision + 1 },
  })),
  setAttack: (attack) => set({ attack }),
  setCharacterStance: (id, stance) => set((state) => {
    if (!stance) {
      if (!state.characterStances[id]) return state;
      const next = { ...state.characterStances };
      delete next[id];
      return { characterStances: next };
    }
    const revision = (state.characterStances[id]?.revision ?? 0) + 1;
    return { characterStances: { ...state.characterStances, [id]: { ...stance, revision } } };
  }),
  setCharacterMotion: (id, motion) => set((state) => {
    if (!motion) {
      if (!state.characterMotions[id]) return state;
      const next = { ...state.characterMotions };
      delete next[id];
      return { characterMotions: next };
    }
    const previous = state.characterMotions[id];
    // Settling a hold keeps its revision; every new request gets a fresh one so it replays.
    const revision = motion.settled && previous?.motion === motion.motion ? previous.revision : ++characterMotionRevision;
    return { characterMotions: { ...state.characterMotions, [id]: { ...motion, revision } } };
  }),
  setResumeNotice: (resumeNotice) => set({ resumeNotice }),
  setSceneTime: (sceneTime) => set({ sceneTime }),
  setPlaceCaption: (text, centered = false, automatic = false) => set({
    placeCaption: text ? { text, centered, automatic, revision: ++placeCaptionSequence } : undefined,
  }),
  setSticker: (sticker) =>
    set((state) => {
      const next = reconcileSticker(state.stickers[sticker.id], sticker);
      if (next === state.stickers[sticker.id]) return state;
      return { stickers: { ...state.stickers, [sticker.id]: next } };
    }),
  clearSticker: (id) =>
    set((state) => {
      if (!(id in state.stickers)) {
        return state;
      }
      const next = { ...state.stickers };
      delete next[id];
      return { stickers: next };
    }),
  clearAllStickers: () => set({ stickers: {} }),
  setCharacter: (position, slot) =>
    set((state) => {
      const positions: Position[] = ['left', 'center', 'right'];
      const duplicatePosition = positions.find(
        (existingPosition) => existingPosition !== position
          && state.characters[existingPosition]?.id === slot.id,
      );
      if (!duplicatePosition && haveSameCharacterSlot(state.characters[position], slot)) {
        return state;
      }

      const characters = { ...state.characters };

      for (const existingPosition of positions) {
        if (existingPosition !== position && characters[existingPosition]?.id === slot.id) {
          delete characters[existingPosition];
        }
      }

      characters[position] = slot;
      return { characters };
    }),
  promoteSpeaker: (speakerId) =>
    set((state) => {
      if (!speakerId || state.speakerOrder[0] === speakerId) {
        return state;
      }
      const next = state.speakerOrder.filter((id) => id !== speakerId);
      next.unshift(speakerId);
      return { speakerOrder: next };
    }),
  setVisibleCharacters: (ids) => {
    const unique = Array.from(
      new Set(
        ids
          .map((id) => id.trim())
          .filter((id) => id.length > 0),
      ),
    );
    set((state) => haveSameOrderedIds(state.visibleCharacterIds, unique)
      ? state
      : { visibleCharacterIds: unique });
  },
  setCamera: (camera) => set((state) => haveSameCamera(state.camera, camera)
    ? state
    : { camera }),
  setMusic: (url) => set({ currentMusic: url }),
  setDialog: (dialog) => set((state) => ({
    dialog: {
      ...state.dialog,
      ...dialog,
      // A line with no text is the box being cleared — unless it is carrying a photo, which
      // on the phone is a message in its own right and must keep its channel to stay in the
      // thread. Clearing drops the attachment with it, so it cannot outlive its message.
      ...(dialog.fullText === '' && dialog.media === undefined
        ? { channel: 'dialogue' as const, continueLabel: undefined, continueAt: undefined, avatar: undefined, media: undefined, unread: undefined }
        : {}),
      // The lock exists only while glyphs are still being revealed.
      ...(dialog.typing === false ? { unskippable: false } : {}),
    },
  })),
  setDialogUiHidden: (dialogUiHidden) => set({ dialogUiHidden }),
  setSkipReadActive: (skipReadActive) => set({ skipReadActive }),
  setEffect: (effect) => set({ effect }),
  setMood: (mood) => set({ mood }),
  setVideoCutscene: (video) => set((state) => ({ videoCutscene: { ...state.videoCutscene, ...video } })),
  clearVideoCutscene: () => set({ videoCutscene: initialVideoCutscene }),
  setInputGate: (inputGate) => set((state) => ({ inputGate: { ...state.inputGate, ...inputGate } })),
  clearInputGate: () => set({ inputGate: initialInputGate }),
  setChoiceGate: (choiceGate) => set((state) => ({ choiceGate: { ...state.choiceGate, ...choiceGate } })),
  clearChoiceGate: () => set({ choiceGate: initialChoiceGate }),
  setRouteVars: (routeVars) => set({ routeVars }),
  setMeterChange: (change) =>
    set((state) => ({ meterChange: change ? { ...change, revision: (state.meterChange?.revision ?? 0) + 1 } : undefined })),
  patchRouteVars: (routeVars) =>
    set((state) => ({
      routeVars: {
        ...state.routeVars,
        ...routeVars,
      },
    })),
  addRouteVars: (routeVars) =>
    set((state) => {
      const next = { ...state.routeVars };
      for (const [key, delta] of Object.entries(routeVars)) {
        const current = next[key];
        if (typeof current !== 'number') {
          continue;
        }
        next[key] = current + delta;
      }
      return { routeVars: next };
    }),
  setInventory: (inventory) => set({ inventory }),
  patchInventory: (inventory) =>
    set((state) => ({
      inventory: {
        ...state.inventory,
        ...inventory,
      },
    })),
  setInventoryItem: (itemId, owned) =>
    set((state) => ({
      inventory: {
        ...state.inventory,
        [itemId]: owned,
      },
    })),
  pushRouteHistory: (entry) => set((state) => ({ routeHistory: [...state.routeHistory, entry] })),
  clearRouteHistory: () => set({ routeHistory: [] }),
  pushStoryLog: (entry) =>
    set((state) => ({
      storyLog: appendStoryLogEntry(state.storyLog, entry),
    })),
  clearStoryLog: () => set({ storyLog: [] }),
  setResolvedEndingId: (resolvedEndingId) => set({ resolvedEndingId }),
  setGameOver: (gameOver) => set({ gameOver }),
  setBusy: (busy) => set({ busy }),
  setWaitingInput: (waitingInput) => set({ waitingInput }),
  setFinished: (isFinished) => set({ isFinished }),
  resetPresentation: () =>
    set((state) => ({
      background: undefined,
      backgroundPresentation: { ...DEFAULT_BACKGROUND_PRESENTATION, revision: state.backgroundPresentation.revision + 1 },
      stickers: {},
      characters: {},
      speakerOrder: [],
      visibleCharacterIds: [],
      camera: DEFAULT_STAGE_CAMERA,
      currentMusic: undefined,
      dialog: initialDialog,
      dialogUiHidden: false,
      skipReadActive: false,
      videoCutscene: initialVideoCutscene,
      inputGate: initialInputGate,
      choiceGate: initialChoiceGate,
      routeVars: {},
      inventory: {},
      routeHistory: [],
      storyLog: [],
      resolvedEndingId: undefined,
      gameOver: undefined,
      attack: undefined,
      characterStances: {},
      characterMotions: {},
      placeCaption: undefined,
      sceneLocation: undefined,
      lastSceneIntro: undefined,
      sceneTime: undefined,
      effect: undefined,
      mood: undefined,
      busy: false,
      waitingInput: false,
      isFinished: false,
      pickups: [],
      chapterLoading: false,
      chapterLoadingProgress: 0,
      chapterLoadingMessage: undefined,
      uiTemplate: DEFAULT_UI_TEMPLATE,
      resumeNotice: undefined,
    })),
}));
