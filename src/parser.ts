import { mapStartSceneAssets } from './startScene';
import { backgroundId } from './cinematic';
import { load, YAMLException } from 'js-yaml';
import { ZodError } from 'zod';
import { baseLayerSchema, chapterSchema, configSchema, gameSchema } from './schema';
import { collectTextVariables } from './textVariables';
import { choiceSaveValue } from './history';
import { getFoleyAsset } from './foley';
import type { Action, CameraDirective, ConditionNode, GameData, RouteVarValue, VNError } from './types';

type ConfigYamlData = {
  title: string;
  author?: GameData['meta']['author'];
  version?: string;
  pov?: string;
  seo?: GameData['meta']['seo'];
  legalNotices?: GameData['meta']['legalNotices'];
  textSpeed: number;
  autoSave?: boolean;
  clickToInstant: boolean;
  sceneLabels?: GameData['settings']['sceneLabels'];
  textUnit?: GameData['settings']['textUnit'];
  chapters?: number;
  endings?: GameData['endings'];
  endingRules?: GameData['endingRules'];
  defaultEnding?: GameData['defaultEnding'];
  startScreen?: GameData['startScreen'];
  endingScreen?: GameData['endingScreen'];
  ui?: GameData['ui'];
  meters?: GameData['meters'];
};

type LayerAssets = {
  backgrounds?: GameData['assets']['backgrounds'];
  backgroundLabels?: GameData['assets']['backgroundLabels'];
  backgroundFocusX?: GameData['assets']['backgroundFocusX'];
  characters?: GameData['assets']['characters'];
  music?: GameData['assets']['music'];
  musicLabels?: GameData['assets']['musicLabels'];
  sfx?: GameData['assets']['sfx'];
};

type LayerInventory = NonNullable<NonNullable<GameData['inventory']>['defaults']>;

type LayerYamlData = {
  assets?: LayerAssets;
  state?: Record<string, RouteVarValue>;
  inventory?: LayerInventory;
};

type ChapterYamlData = LayerYamlData & {
  chapterTitle?: string;
  pov?: string;
  script: GameData['script'];
  scenes: GameData['scenes'];
};

export type ParsedConfigYaml = {
  sourcePath: string;
  sourceDir: string;
  data: ConfigYamlData;
};

export type ParsedBaseYaml = {
  sourcePath: string;
  sourceDir: string;
  data: LayerYamlData;
};

export type ParsedChapterYaml = {
  sourcePath: string;
  sourceDir: string;
  data: ChapterYamlData;
};

type ResolveChapterInput = {
  config: ParsedConfigYaml;
  bases: ParsedBaseYaml[];
  chapter: ParsedChapterYaml;
};

const LEGACY_TOP_LEVEL_KEYS = ['meta', 'settings'] as const;
const CONFIG_ONLY_KEYS = [
  'title',
  'author',
  'version',
  'seo',
  'legalNotices',
  'textSpeed',
  'autoSave',
  'clickToInstant',
  'sceneLabels',
  'textUnit',
  'chapters',
  'endings',
  'endingRules',
  'defaultEnding',
  'startScreen',
  'endingScreen',
  'ui',
  'meters',
] as const;

function parseSpeakerRef(raw: string): { id?: string; emotion?: string; invalid: boolean } {
  const trimmed = raw.trim();
  if (!trimmed) {
    return { invalid: true };
  }
  const parts = trimmed.split('.');
  if (parts.length > 2 || parts.some((part) => part.length === 0)) {
    return { invalid: true };
  }
  return {
    id: parts[0],
    emotion: parts[1],
    invalid: false,
  };
}

function isChapterGotoTarget(target: string): boolean {
  const trimmed = target.trim().replace(/\\/g, '/');
  return trimmed.startsWith('./') || trimmed.startsWith('/');
}

function hasParentTraversal(path: string): boolean {
  const normalized = path.replace(/\\/g, '/');
  const body = normalized.replace(/^(\.\/|\/)+/, '');
  return body.split('/').some((segment) => segment === '..');
}

function isUnsupportedRelativeChapterTarget(target: string): boolean {
  const normalized = target.trim().replace(/\\/g, '/');
  if (normalized === '..' || normalized.startsWith('../')) {
    return true;
  }
  if (isChapterGotoTarget(normalized) && hasParentTraversal(normalized)) {
    return true;
  }
  return false;
}

function validateGotoReference(
  sceneId: string,
  fieldLabel: string,
  target: string,
  scenes: GameData['scenes'],
): VNError | undefined {
  if (isUnsupportedRelativeChapterTarget(target)) {
    return {
      message: `scene '${sceneId}' uses unsupported relative chapter path '${target}' in ${fieldLabel} (use './...' or '/...' from root)`,
    };
  }
  if (isChapterGotoTarget(target)) {
    return undefined;
  }
  if (!scenes[target]) {
    return {
      message: `scene '${sceneId}' has ${fieldLabel} to missing scene '${target}'`,
    };
  }
  return undefined;
}

function hasOwn(obj: Record<string, unknown>, key: string): boolean {
  return Object.prototype.hasOwnProperty.call(obj, key);
}

function isScalar(value: RouteVarValue | RouteVarValue[]): value is RouteVarValue {
  return !Array.isArray(value);
}

function validateCondition(
  sceneId: string,
  fieldLabel: string,
  condition: ConditionNode,
  defaults: Record<string, RouteVarValue>,
  inventoryDefaults: NonNullable<GameData['inventory']>['defaults'],
): VNError | undefined {
  if ('all' in condition) {
    for (let idx = 0; idx < condition.all.length; idx += 1) {
      const error = validateCondition(sceneId, `${fieldLabel}.all[${idx}]`, condition.all[idx], defaults, inventoryDefaults);
      if (error) {
        return error;
      }
    }
    return undefined;
  }

  if ('any' in condition) {
    for (let idx = 0; idx < condition.any.length; idx += 1) {
      const error = validateCondition(sceneId, `${fieldLabel}.any[${idx}]`, condition.any[idx], defaults, inventoryDefaults);
      if (error) {
        return error;
      }
    }
    return undefined;
  }

  if ('not' in condition) {
    return validateCondition(sceneId, `${fieldLabel}.not`, condition.not, defaults, inventoryDefaults);
  }

  const hasStateVar = hasOwn(defaults, condition.var);
  const hasInventoryItem = hasOwn(inventoryDefaults as Record<string, unknown>, condition.var);
  if (!hasStateVar && !hasInventoryItem) {
    return {
      message: `scene '${sceneId}' uses unknown state variable or inventory item '${condition.var}' in ${fieldLabel}`,
    };
  }

  const expectedType = hasStateVar ? typeof defaults[condition.var] : 'boolean';
  const value = condition.value;

  if (condition.op === 'in') {
    if (!Array.isArray(value)) {
      return {
        message: `scene '${sceneId}' uses op 'in' with non-array value in ${fieldLabel}`,
      };
    }
    for (const candidate of value) {
      if (typeof candidate !== expectedType) {
        return {
          message: `scene '${sceneId}' has type mismatch in ${fieldLabel}: variable '${condition.var}' is ${expectedType}`,
        };
      }
    }
    return undefined;
  }

  if (!isScalar(value)) {
    return {
      message: `scene '${sceneId}' uses array value with op '${condition.op}' in ${fieldLabel}`,
    };
  }

  if (typeof value !== expectedType) {
    return {
      message: `scene '${sceneId}' has type mismatch in ${fieldLabel}: variable '${condition.var}' is ${expectedType}`,
    };
  }

  if (['gt', 'gte', 'lt', 'lte'].includes(condition.op) && expectedType !== 'number') {
    return {
      message: `scene '${sceneId}' uses numeric comparison op '${condition.op}' for non-number variable '${condition.var}' in ${fieldLabel}`,
    };
  }

  return undefined;
}

function validateSetMap(
  sceneId: string,
  fieldLabel: string,
  setMap: Record<string, RouteVarValue>,
  defaults: Record<string, RouteVarValue>,
): VNError | undefined {
  for (const [key, value] of Object.entries(setMap)) {
    if (!hasOwn(defaults, key)) {
      return {
        message: `scene '${sceneId}' sets unknown state variable '${key}' in ${fieldLabel}`,
      };
    }
    if (typeof value !== typeof defaults[key]) {
      return {
        message: `scene '${sceneId}' has type mismatch for state variable '${key}' in ${fieldLabel}`,
      };
    }
  }
  return undefined;
}

function validateAddMap(
  sceneId: string,
  fieldLabel: string,
  addMap: Record<string, number>,
  defaults: Record<string, RouteVarValue>,
): VNError | undefined {
  for (const key of Object.keys(addMap)) {
    if (!hasOwn(defaults, key)) {
      return {
        message: `scene '${sceneId}' adds unknown state variable '${key}' in ${fieldLabel}`,
      };
    }
    if (typeof defaults[key] !== 'number') {
      return {
        message: `scene '${sceneId}' can only use add on number variable '${key}' in ${fieldLabel}`,
      };
    }
  }
  return undefined;
}

function actionAlwaysTransfersControl(action: Action): boolean {
  if ('goto' in action || 'ending' in action || 'gameOver' in action) {
    return true;
  }
  if ('branch' in action) {
    return Boolean(action.branch.default);
  }
  if ('choice' in action) {
    return action.choice.options.every((option) => Boolean(option.goto || option.gameOver));
  }
  if ('input' in action) {
    // Free text input accepts any value, so it never transfers control by itself.
    if (action.input.correct === undefined) return false;
    const correct = action.input.correct.trim();
    const correctRoute = action.input.routes.find((route) => route.equals.trim() === correct);
    return Boolean(correctRoute?.goto) && action.input.routes.every((route) => Boolean(route.goto));
  }
  return false;
}

function normalizePath(rawPath: string): string {
  return rawPath.replace(/\\/g, '/');
}

function collapsePathDots(path: string): string {
  const normalized = normalizePath(path);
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

function normalizeSourcePath(sourcePath: string): string {
  const normalized = normalizePath(sourcePath).replace(/^\.\//, '');
  return normalized.length > 0 ? normalized : 'unknown.yaml';
}

function getSourceDir(sourcePath: string): string {
  const normalized = normalizeSourcePath(sourcePath);
  const idx = normalized.lastIndexOf('/');
  if (idx < 0) {
    return '';
  }
  return normalized.slice(0, idx + 1);
}

function isExternalPath(path: string): boolean {
  return /^(blob:|data:|https?:|[a-z][a-z0-9+.-]*:)/i.test(path);
}

function canonicalizeDeclaredPath(path: string, sourceDir: string): string | undefined {
  const trimmed = path.trim();
  if (!trimmed) {
    return undefined;
  }
  if (isExternalPath(trimmed)) {
    return trimmed;
  }
  const normalized = normalizePath(trimmed);
  const joined = normalized.startsWith('/') ? normalized.slice(1) : `${sourceDir}${normalized}`;
  const collapsed = collapsePathDots(joined);
  return collapsed.length > 0 ? collapsed : undefined;
}

function parseYamlRoot(raw: string): { value?: Record<string, unknown>; error?: VNError } {
  try {
    const parsed = load(raw);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return { error: { message: 'YAML root must be an object map' } };
    }
    return { value: parsed as Record<string, unknown> };
  } catch (err) {
    if (err instanceof YAMLException) {
      return {
        error: {
          message: err.reason || 'Invalid YAML',
          line: err.mark?.line !== undefined ? err.mark.line + 1 : undefined,
          column: err.mark?.column !== undefined ? err.mark.column + 1 : undefined,
          details: err.message,
        },
      };
    }
    return {
      error: {
        message: err instanceof Error ? err.message : 'Unknown parse error',
      },
    };
  }
}

function mapZodError(error: ZodError, sourcePath?: string): VNError {
  const issue = error.issues[0];
  const prefix = sourcePath ? `${sourcePath}: ` : '';
  return {
    message: `${prefix}Schema validation failed at ${issue.path.join('.') || 'root'}: ${issue.message}`,
    details: error.issues.map((v) => `${v.path.join('.') || 'root'}: ${v.message}`).join(' | '),
  };
}

function firstIncludedKey<T extends readonly string[]>(obj: Record<string, unknown>, keys: T): T[number] | undefined {
  return keys.find((key) => hasOwn(obj, key));
}

function canonicalizeLayerAssets(
  assets: LayerAssets | undefined,
  sourceDir: string,
  sourcePath: string,
): { data?: GameData['assets']; error?: VNError } {
  if (!assets) {
    return { data: undefined };
  }

  const result: GameData['assets'] = {
    backgrounds: {},
    characters: {},
    music: {},
    sfx: {},
  };

  if (assets.backgroundLabels) result.backgroundLabels = { ...assets.backgroundLabels };
  if (assets.backgroundFocusX) result.backgroundFocusX = { ...assets.backgroundFocusX };
  if (assets.musicLabels) result.musicLabels = { ...assets.musicLabels };

  for (const [key, value] of Object.entries(assets.backgrounds ?? {})) {
    const normalized = canonicalizeDeclaredPath(value, sourceDir);
    if (!normalized) {
      return {
        error: {
          message: `${sourcePath}: assets.backgrounds.${key} has invalid path '${value}'`,
        },
      };
    }
    result.backgrounds[key] = normalized;
  }

  for (const [charKey, charDef] of Object.entries(assets.characters ?? {})) {
    const base = canonicalizeDeclaredPath(charDef.base, sourceDir);
    if (!base) {
      return {
        error: {
          message: `${sourcePath}: assets.characters.${charKey}.base has invalid path '${charDef.base}'`,
        },
      };
    }
    const avatar = charDef.avatar ? canonicalizeDeclaredPath(charDef.avatar, sourceDir) : undefined;
    if (charDef.avatar && !avatar) {
      return { error: { message: `${sourcePath}: assets.characters.${charKey}.avatar has invalid path '${charDef.avatar}'` } };
    }
    const emotions: Record<string, string> = {};
    for (const [emoKey, emoPath] of Object.entries(charDef.emotions ?? {})) {
      const normalized = canonicalizeDeclaredPath(emoPath, sourceDir);
      if (!normalized) {
        return {
          error: {
            message: `${sourcePath}: assets.characters.${charKey}.emotions.${emoKey} has invalid path '${emoPath}'`,
          },
        };
      }
      emotions[emoKey] = normalized;
    }
    const framings = Object.fromEntries(
      Object.entries(charDef.framings ?? {}).map(([framingKey, framing]) => [
        framingKey,
        {
          scale: framing.scale,
          ...(framing.cropBottom !== undefined ? { cropBottom: framing.cropBottom } : {}),
          ...(framing.x !== undefined ? { x: framing.x } : {}),
          ...(framing.y !== undefined ? { y: framing.y } : {}),
        },
      ]),
    );
    if (charDef.defaultFraming && !framings[charDef.defaultFraming]) {
      return {
        error: {
          message: `${sourcePath}: assets.characters.${charKey}.defaultFraming references missing framing '${charDef.defaultFraming}'`,
        },
      };
    }
    result.characters[charKey] = {
      base,
      ...(avatar ? { avatar } : {}),
      ...(Object.keys(emotions).length > 0 ? { emotions } : {}),
      ...(charDef.facing ? { facing: charDef.facing } : {}),
      ...(charDef.placement ? { placement: charDef.placement } : {}),
      ...(charDef.defaultDelivery ? { defaultDelivery: charDef.defaultDelivery } : {}),
      ...(charDef.defaultFraming ? { defaultFraming: charDef.defaultFraming } : {}),
      ...(Object.keys(framings).length > 0 ? { framings } : {}),
      ...(charDef.calibration ? { calibration: { ...charDef.calibration } } : {}),
      ...(charDef.name ? { name: charDef.name } : {}),
      ...(charDef.emotionMotions && Object.keys(charDef.emotionMotions).length > 0
        ? { emotionMotions: { ...charDef.emotionMotions } } : {}),
    };
  }

  for (const [key, value] of Object.entries(assets.music ?? {})) {
    const normalized = canonicalizeDeclaredPath(value, sourceDir);
    if (!normalized) {
      return {
        error: {
          message: `${sourcePath}: assets.music.${key} has invalid path '${value}'`,
        },
      };
    }
    result.music[key] = normalized;
  }

  for (const [key, value] of Object.entries(assets.sfx ?? {})) {
    const normalized = canonicalizeDeclaredPath(value, sourceDir);
    if (!normalized) {
      return {
        error: {
          message: `${sourcePath}: assets.sfx.${key} has invalid path '${value}'`,
        },
      };
    }
    result.sfx[key] = normalized;
  }

  if (
    Object.keys(result.backgroundLabels ?? {}).length === 0 &&
    Object.keys(result.backgroundFocusX ?? {}).length === 0 &&
    Object.keys(result.musicLabels ?? {}).length === 0 &&
    Object.keys(result.backgrounds).length === 0 &&
    Object.keys(result.characters).length === 0 &&
    Object.keys(result.music).length === 0 &&
    Object.keys(result.sfx).length === 0
  ) {
    return { data: undefined };
  }

  return { data: result };
}

function canonicalizeLayerInventory(
  inventory: LayerInventory | undefined,
  sourceDir: string,
  sourcePath: string,
): { data?: LayerInventory; error?: VNError } {
  if (!inventory) {
    return { data: undefined };
  }

  const result: LayerInventory = {};
  for (const [key, value] of Object.entries(inventory)) {
    let normalizedImage = value.image;
    if (value.image) {
      normalizedImage = canonicalizeDeclaredPath(value.image, sourceDir);
      if (!normalizedImage) {
        return {
          error: {
            message: `${sourcePath}: inventory.${key}.image has invalid path '${value.image}'`,
          },
        };
      }
    }

    result[key] = {
      name: value.name,
      description: value.description,
      image: normalizedImage,
      category: value.category,
      order: value.order,
    };
  }

  return { data: Object.keys(result).length > 0 ? result : undefined };
}

function canonicalizeSceneVideoPaths(
  scenes: GameData['scenes'],
  sourceDir: string,
  sourcePath: string,
): { data?: GameData['scenes']; error?: VNError } {
  const cloned = structuredClone(scenes);
  for (const [sceneId, scene] of Object.entries(cloned)) {
    for (const [actionIndex, action] of scene.actions.entries()) {
      if (!('video' in action)) {
        continue;
      }
      const normalized = canonicalizeDeclaredPath(action.video.src, sourceDir);
      if (!normalized) {
        return {
          error: {
            message: `${sourcePath}: scenes.${sceneId}.actions[${actionIndex}].video.src has invalid path '${action.video.src}'`,
          },
        };
      }
      action.video.src = normalized;
    }
  }
  return { data: cloned };
}

export function parseConfigYaml(raw: string, sourcePath: string): { data?: ParsedConfigYaml; error?: VNError } {
  const normalizedSourcePath = normalizeSourcePath(sourcePath);
  const parsedRoot = parseYamlRoot(raw);
  if (!parsedRoot.value) {
    if (!parsedRoot.error) {
      return { error: { message: `${normalizedSourcePath}: failed to parse YAML` } };
    }
    return { error: { ...parsedRoot.error, message: `${normalizedSourcePath}: ${parsedRoot.error.message}` } };
  }

  const legacyKey = firstIncludedKey(parsedRoot.value, LEGACY_TOP_LEVEL_KEYS);
  if (legacyKey) {
    return {
      error: {
        message: `${normalizedSourcePath}: legacy top-level key '${legacyKey}' is not allowed in YAML V3 (use flattened config keys).`,
      },
    };
  }

  try {
    const parsed = configSchema.parse(parsedRoot.value) as ConfigYamlData;
    const sourceDir = getSourceDir(normalizedSourcePath);
    const normalizedStartScreenImage = parsed.startScreen?.image
      ? canonicalizeDeclaredPath(parsed.startScreen.image, sourceDir)
      : undefined;
    if (parsed.startScreen?.image && !normalizedStartScreenImage) {
      return {
        error: {
          message: `${normalizedSourcePath}: startScreen.image has invalid path '${parsed.startScreen.image}'`,
        },
      };
    }
    const normalizedStartScreenMusic = parsed.startScreen?.music
      ? canonicalizeDeclaredPath(parsed.startScreen.music, sourceDir)
      : undefined;
    if (parsed.startScreen?.music && !normalizedStartScreenMusic) {
      return {
        error: {
          message: `${normalizedSourcePath}: startScreen.music has invalid path '${parsed.startScreen.music}'`,
        },
      };
    }
    const startScreen = parsed.startScreen
      ? {
          ...parsed.startScreen,
          image: normalizedStartScreenImage,
          music: normalizedStartScreenMusic,
          scene: mapStartSceneAssets(parsed.startScreen.scene, (path) => {
            const normalized = canonicalizeDeclaredPath(path, sourceDir);
            if (!normalized) throw new Error(`${normalizedSourcePath}: startScreen.scene has invalid path '${path}'`);
            return normalized;
          }),
        }
      : undefined;

    const normalizedEndingScreenImage = parsed.endingScreen?.image
      ? canonicalizeDeclaredPath(parsed.endingScreen.image, sourceDir)
      : undefined;
    if (parsed.endingScreen?.image && !normalizedEndingScreenImage) {
      return {
        error: {
          message: `${normalizedSourcePath}: endingScreen.image has invalid path '${parsed.endingScreen.image}'`,
        },
      };
    }
    const endingScreen = parsed.endingScreen
      ? {
          ...parsed.endingScreen,
          image: normalizedEndingScreenImage,
        }
      : undefined;

    const seo = parsed.seo
      ? (() => {
          if (!parsed.seo?.image) {
            return parsed.seo;
          }
          const normalizedImage = canonicalizeDeclaredPath(parsed.seo.image, sourceDir);
          if (!normalizedImage) {
            return undefined;
          }
          return {
            ...parsed.seo,
            image: normalizedImage,
          };
        })()
      : undefined;

    if (parsed.seo?.image && !seo) {
      return {
        error: {
          message: `${normalizedSourcePath}: seo.image has invalid path '${parsed.seo.image}'`,
        },
      };
    }

    return {
      data: {
        sourcePath: normalizedSourcePath,
        sourceDir,
        data: {
          ...parsed,
          startScreen,
          endingScreen,
          seo,
        },
      },
    };
  } catch (err) {
    if (err instanceof ZodError) {
      return { error: mapZodError(err, normalizedSourcePath) };
    }
    return { error: { message: err instanceof Error ? err.message : 'Unknown parse error' } };
  }
}

export function parseBaseYaml(raw: string, sourcePath: string): { data?: ParsedBaseYaml; error?: VNError } {
  const normalizedSourcePath = normalizeSourcePath(sourcePath);
  const parsedRoot = parseYamlRoot(raw);
  if (!parsedRoot.value) {
    if (!parsedRoot.error) {
      return { error: { message: `${normalizedSourcePath}: failed to parse YAML` } };
    }
    return { error: { ...parsedRoot.error, message: `${normalizedSourcePath}: ${parsedRoot.error.message}` } };
  }

  if (hasOwn(parsedRoot.value, 'script') || hasOwn(parsedRoot.value, 'scenes')) {
    return {
      error: {
        message: `${normalizedSourcePath}: base.yaml cannot declare script/scenes (only assets, state, and inventory are allowed).`,
      },
    };
  }

  const legacyKey = firstIncludedKey(parsedRoot.value, LEGACY_TOP_LEVEL_KEYS);
  if (legacyKey) {
    return {
      error: {
        message: `${normalizedSourcePath}: '${legacyKey}' is not allowed in base.yaml.`,
      },
    };
  }

  const configOnly = firstIncludedKey(parsedRoot.value, CONFIG_ONLY_KEYS);
  if (configOnly) {
    return {
      error: {
        message: `${normalizedSourcePath}: '${configOnly}' is config.yaml-only and cannot appear in base.yaml.`,
      },
    };
  }

  try {
    const parsed = baseLayerSchema.parse(parsedRoot.value) as LayerYamlData;
    const sourceDir = getSourceDir(normalizedSourcePath);
    const assetsResult = canonicalizeLayerAssets(parsed.assets, sourceDir, normalizedSourcePath);
    if (assetsResult.error) {
      return { error: assetsResult.error };
    }
    const inventoryResult = canonicalizeLayerInventory(parsed.inventory, sourceDir, normalizedSourcePath);
    if (inventoryResult.error) {
      return { error: inventoryResult.error };
    }
    return {
      data: {
        sourcePath: normalizedSourcePath,
        sourceDir,
        data: {
          assets: assetsResult.data,
          state: parsed.state,
          inventory: inventoryResult.data,
        },
      },
    };
  } catch (err) {
    if (err instanceof ZodError) {
      return { error: mapZodError(err, normalizedSourcePath) };
    }
    return { error: { message: err instanceof Error ? err.message : 'Unknown parse error' } };
  }
}

export function parseChapterYaml(raw: string, sourcePath: string): { data?: ParsedChapterYaml; error?: VNError } {
  const normalizedSourcePath = normalizeSourcePath(sourcePath);
  const parsedRoot = parseYamlRoot(raw);
  if (!parsedRoot.value) {
    if (!parsedRoot.error) {
      return { error: { message: `${normalizedSourcePath}: failed to parse YAML` } };
    }
    return { error: { ...parsedRoot.error, message: `${normalizedSourcePath}: ${parsedRoot.error.message}` } };
  }

  const legacyKey = firstIncludedKey(parsedRoot.value, LEGACY_TOP_LEVEL_KEYS);
  if (legacyKey) {
    return {
      error: {
        message: `${normalizedSourcePath}: '${legacyKey}' is not allowed in chapter YAML V3.`,
      },
    };
  }

  const configOnly = firstIncludedKey(parsedRoot.value, CONFIG_ONLY_KEYS);
  if (configOnly) {
    return {
      error: {
        message: `${normalizedSourcePath}: '${configOnly}' is config.yaml-only and cannot appear in chapter YAML.`,
      },
    };
  }

  try {
    const parsed = chapterSchema.parse(parsedRoot.value) as ChapterYamlData;
    const sourceDir = getSourceDir(normalizedSourcePath);
    const assetsResult = canonicalizeLayerAssets(parsed.assets, sourceDir, normalizedSourcePath);
    if (assetsResult.error) {
      return { error: assetsResult.error };
    }
    const inventoryResult = canonicalizeLayerInventory(parsed.inventory, sourceDir, normalizedSourcePath);
    if (inventoryResult.error) {
      return { error: inventoryResult.error };
    }
    const scenesResult = canonicalizeSceneVideoPaths(parsed.scenes, sourceDir, normalizedSourcePath);
    if (scenesResult.error) {
      return { error: scenesResult.error };
    }
    return {
      data: {
        sourcePath: normalizedSourcePath,
        sourceDir,
        data: {
          assets: assetsResult.data,
          state: parsed.state,
          inventory: inventoryResult.data,
          chapterTitle: parsed.chapterTitle,
          pov: parsed.pov,
          script: parsed.script,
          scenes: scenesResult.data ?? parsed.scenes,
        },
      },
    };
  } catch (err) {
    if (err instanceof ZodError) {
      return { error: mapZodError(err, normalizedSourcePath) };
    }
    return { error: { message: err instanceof Error ? err.message : 'Unknown parse error' } };
  }
}

function mergeLayerAssets(target: GameData['assets'], source?: LayerAssets) {
  if (!source) {
    return;
  }
  Object.assign(target.backgrounds, source.backgrounds ?? {});
  if (source.backgroundLabels) {
    target.backgroundLabels = { ...target.backgroundLabels, ...source.backgroundLabels };
  }
  if (source.backgroundFocusX) {
    target.backgroundFocusX = { ...target.backgroundFocusX, ...source.backgroundFocusX };
  }
  Object.assign(target.characters, source.characters ?? {});
  Object.assign(target.music, source.music ?? {});
  if (source.musicLabels) target.musicLabels = { ...target.musicLabels, ...source.musicLabels };
  Object.assign(target.sfx, source.sfx ?? {});
}

function mergeLayerInventory(target: LayerInventory, source?: LayerInventory) {
  if (!source) {
    return;
  }
  Object.assign(target, source);
}

function mergeLayerState(
  targetDefaults: Record<string, RouteVarValue>,
  sourceState: Record<string, RouteVarValue> | undefined,
  sourcePath: string,
  keySource: Map<string, string>,
): VNError | undefined {
  if (!sourceState) {
    return undefined;
  }

  for (const [key, value] of Object.entries(sourceState)) {
    const previous = targetDefaults[key];
    if (hasOwn(targetDefaults as Record<string, unknown>, key) && typeof previous !== typeof value) {
      const previousSource = keySource.get(key) ?? 'unknown';
      return {
        message: `${sourcePath}: state.${key} type '${typeof value}' conflicts with '${typeof previous}' from ${previousSource}.`,
      };
    }
    targetDefaults[key] = value;
    keySource.set(key, sourcePath);
  }

  return undefined;
}

export function resolveChapterGame(input: ResolveChapterInput): { data?: GameData; error?: VNError } {
  const mergedAssets: GameData['assets'] = {
    backgrounds: {},
    characters: {},
    music: {},
    sfx: {},
  };
  const mergedDefaults: Record<string, RouteVarValue> = {};
  const mergedInventory: LayerInventory = {};
  const defaultSourceByKey = new Map<string, string>();

  for (const layer of input.bases) {
    mergeLayerAssets(mergedAssets, layer.data.assets);
    mergeLayerInventory(mergedInventory, layer.data.inventory);
    const stateError = mergeLayerState(mergedDefaults, layer.data.state, layer.sourcePath, defaultSourceByKey);
    if (stateError) {
      return { error: stateError };
    }
  }

  mergeLayerAssets(mergedAssets, input.chapter.data.assets);
  mergeLayerInventory(mergedInventory, input.chapter.data.inventory);
  const chapterStateError = mergeLayerState(
    mergedDefaults,
    input.chapter.data.state,
    input.chapter.sourcePath,
    defaultSourceByKey,
  );
  if (chapterStateError) {
    return { error: chapterStateError };
  }

  const merged: GameData = {
    meta: {
      title: input.config.data.title,
      author: input.config.data.author,
      version: input.config.data.version,
      ...(input.config.data.seo ? { seo: input.config.data.seo } : {}),
      ...(input.config.data.legalNotices ? { legalNotices: input.config.data.legalNotices } : {}),
    },
    settings: {
      textSpeed: input.config.data.textSpeed,
      autoSave: input.config.data.autoSave,
      clickToInstant: input.config.data.clickToInstant,
      sceneLabels: input.config.data.sceneLabels,
      textUnit: input.config.data.textUnit,
    },
    assets: mergedAssets,
    chapterTitle: input.chapter.data.chapterTitle,
    pov: input.chapter.data.pov ?? input.config.data.pov,
    script: input.chapter.data.script,
    scenes: input.chapter.data.scenes,
    ...(Object.keys(mergedDefaults).length > 0 ? { state: { defaults: mergedDefaults } } : {}),
    ...(Object.keys(mergedInventory).length > 0 ? { inventory: { defaults: mergedInventory } } : {}),
    ...(input.config.data.endings ? { endings: input.config.data.endings } : {}),
    ...(input.config.data.endingRules ? { endingRules: input.config.data.endingRules } : {}),
    ...(input.config.data.defaultEnding ? { defaultEnding: input.config.data.defaultEnding } : {}),
    ...(input.config.data.startScreen ? { startScreen: input.config.data.startScreen } : {}),
    ...(input.config.data.endingScreen ? { endingScreen: input.config.data.endingScreen } : {}),
    ...(input.config.data.ui ? { ui: input.config.data.ui } : {}),
    ...(input.config.data.meters ? { meters: input.config.data.meters } : {}),
  };

  return validateGameData(merged);
}

export function validateGameData(data: GameData): { data?: GameData; error?: VNError } {
  try {
    gameSchema.parse(data);

    for (const id of Object.keys(data.assets.backgroundLabels ?? {})) {
      if (!Object.prototype.hasOwnProperty.call(data.assets.backgrounds, id)) {
        return { error: { message: `assets.backgroundLabels references unknown background '${id}'` } };
      }
    }
    for (const id of Object.keys(data.assets.backgroundFocusX ?? {})) {
      if (!Object.prototype.hasOwnProperty.call(data.assets.backgrounds, id)) {
        return { error: { message: `assets.backgroundFocusX references unknown background '${id}'` } };
      }
    }
    for (const id of Object.keys(data.assets.musicLabels ?? {})) {
      if (!Object.prototype.hasOwnProperty.call(data.assets.music, id)) {
        return { error: { message: `assets.musicLabels references unknown music '${id}'` } };
      }
    }
    const defaults = data.state?.defaults ?? {};
    const inventoryDefaults = data.inventory?.defaults ?? {};
    for (const key of Object.keys(inventoryDefaults)) {
      if (!hasOwn(defaults, key)) {
        continue;
      }
      return {
        error: {
          message: `inventory item '${key}' conflicts with state variable '${key}' (rename one of them to use when.var unambiguously)`,
        },
      };
    }

    const scriptSceneOrder = data.script.map((entry) => entry.scene);
    const scriptSceneIds = new Set(scriptSceneOrder);
    if (scriptSceneIds.size !== scriptSceneOrder.length) {
      const seen = new Set<string>();
      const duplicate = scriptSceneOrder.find((sceneId) => {
        if (seen.has(sceneId)) {
          return true;
        }
        seen.add(sceneId);
        return false;
      });
      return {
        error: {
          message: `script contains duplicate scene '${duplicate ?? 'unknown'}' (scene order must be unique)`,
        },
      };
    }
    for (const sceneId of scriptSceneIds) {
      if (!data.scenes[sceneId]) {
        return { error: { message: `script references missing scene: ${sceneId}` } };
      }
    }

    for (const [sceneId, scene] of Object.entries(data.scenes)) {
      for (let actionIndex = 0; actionIndex < scene.actions.length - 1; actionIndex += 1) {
        if (actionAlwaysTransfersControl(scene.actions[actionIndex])) {
          return {
            error: {
              message: `scene '${sceneId}' has unreachable actions after actions[${actionIndex}]`,
            },
          };
        }
      }
      if (scriptSceneIds.has(sceneId)) {
        continue;
      }
      const lastAction = scene.actions.at(-1);
      if (!lastAction || !actionAlwaysTransfersControl(lastAction)) {
        return {
          error: {
            message: `scene '${sceneId}' is outside script and can fall through without goto, ending, or gameOver`,
          },
        };
      }
    }

    const validateCharacterRef = (sceneId: string, fieldLabel: string, value: string): VNError | undefined => {
      const speaker = parseSpeakerRef(value);
      if (speaker.invalid || !speaker.id) {
        return {
          message: `scene '${sceneId}' has invalid ${fieldLabel} '${value}' (use 'characterId' or 'characterId.emotion')`,
        };
      }
      const charDef = data.assets.characters[speaker.id];
      if (!charDef) {
        return {
          message: `scene '${sceneId}' uses missing speaker character '${speaker.id}' in ${fieldLabel}`,
        };
      }
      if (speaker.emotion && !charDef.emotions?.[speaker.emotion]) {
        return {
          message: `scene '${sceneId}' uses missing emotion '${speaker.emotion}' for speaker '${speaker.id}' in ${fieldLabel}`,
        };
      }
      return undefined;
    };

    const validateCharacterFramingRef = (
      sceneId: string,
      fieldLabel: string,
      characterRef: string | undefined,
      framing: string | undefined,
    ): VNError | undefined => {
      if (!framing) {
        return undefined;
      }
      if (!characterRef) {
        return {
          message: `scene '${sceneId}' declares ${fieldLabel} '${framing}' without a character`,
        };
      }
      const speaker = parseSpeakerRef(characterRef);
      const charDef = speaker.id ? data.assets.characters[speaker.id] : undefined;
      if (!charDef?.framings?.[framing]) {
        return {
          message: `scene '${sceneId}' uses missing framing '${framing}' for character '${speaker.id ?? characterRef}' in ${fieldLabel}`,
        };
      }
      return undefined;
    };

    const validateCameraDirective = (
      sceneId: string,
      fieldLabel: string,
      camera: CameraDirective | undefined,
    ): VNError | undefined => {
      if (!camera?.target || camera.target === 'group' || camera.target === 'speaker') {
        return undefined;
      }
      if (!data.assets.characters[camera.target]) {
        return {
          message: `scene '${sceneId}' uses missing camera target '${camera.target}' in ${fieldLabel}`,
        };
      }
      return undefined;
    };

    for (const [meterId, meter] of Object.entries(data.meters ?? {})) {
      if (typeof data.state?.defaults[meterId] !== 'number') {
        return { error: { message: `meter '${meterId}' needs a numeric state variable of the same name` } };
      }
      if (meter.char && !data.assets.characters[meter.char]) {
        return { error: { message: `meter '${meterId}' names missing character '${meter.char}'` } };
      }
    }

    for (const [endingId, ending] of Object.entries(data.endings ?? {})) {
      if (ending.background && !data.assets.backgrounds[ending.background]) {
        return { error: { message: `ending '${endingId}' uses missing background '${ending.background}'` } };
      }
      if (ending.music && !data.assets.music[ending.music]) {
        return { error: { message: `ending '${endingId}' uses missing music '${ending.music}'` } };
      }
    }

    if (data.defaultEnding && !data.endings?.[data.defaultEnding]) {
      return {
        error: {
          message: `defaultEnding '${data.defaultEnding}' is not defined in endings`,
        },
      };
    }

    if (data.endingRules) {
      for (const [index, rule] of data.endingRules.entries()) {
        if (!data.endings?.[rule.ending]) {
          return {
            error: {
              message: `endingRules[${index}] references missing ending '${rule.ending}'`,
            },
          };
        }
        const error = validateCondition('global', `endingRules[${index}].when`, rule.when, defaults, inventoryDefaults);
        if (error) {
          return { error };
        }
      }
    }

    // {{variable}} placeholders must name declared state so a typo is caught at load time.
    const unknownPlaceholder = (text: string | undefined) =>
      collectTextVariables(text).find((key) => !hasOwn(defaults, key));
    const missingPovVariable = unknownPlaceholder(data.pov);
    if (missingPovVariable) {
      return { error: { message: `pov uses unknown variable '{{${missingPovVariable}}}'` } };
    }
    for (const [characterId, character] of Object.entries(data.assets.characters)) {
      for (const emotion of Object.keys(character.emotionMotions ?? {})) {
        if (!character.emotions?.[emotion]) {
          return { error: { message: `character '${characterId}' emotionMotions uses missing emotion '${emotion}'` } };
        }
      }
      const missing = unknownPlaceholder(character.name);
      if (missing) {
        return { error: { message: `character '${characterId}' name uses unknown variable '{{${missing}}}'` } };
      }
    }
    for (const [endingId, ending] of Object.entries(data.endings ?? {})) {
      const missing = unknownPlaceholder(ending.title) ?? unknownPlaceholder(ending.message) ?? unknownPlaceholder(ending.epilogue);
      if (missing) {
        return { error: { message: `ending '${endingId}' uses unknown variable '{{${missing}}}'` } };
      }
    }
    for (const [sceneId, scene] of Object.entries(data.scenes)) {
      const missingPovVariable = unknownPlaceholder(scene.pov);
      if (missingPovVariable) {
        return { error: { message: `scene '${sceneId}' pov uses unknown variable '{{${missingPovVariable}}}'` } };
      }
      for (const [actionIndex, action] of scene.actions.entries()) {
        const texts = 'say' in action ? [action.say.text]
          : 'choice' in action ? [action.choice.prompt, ...action.choice.options.flatMap((option) =>
            [option.text, ...(option.reveal ?? []), option.gameOver?.title, option.gameOver?.message])]
            : 'input' in action ? [action.input.prompt, action.input.defaultValue]
              : 'gameOver' in action ? [action.gameOver.title, action.gameOver.message] : [];
        for (const text of texts) {
          const missing = unknownPlaceholder(text);
          if (missing) {
            return {
              error: { message: `scene '${sceneId}' action ${actionIndex} uses unknown variable '{{${missing}}}'` },
            };
          }
        }
        if ('goto' in action) {
          const gotoError = validateGotoReference(sceneId, 'goto', action.goto, data.scenes);
          if (gotoError) {
            return { error: gotoError };
          }
        }
        if ('bg' in action && !data.assets.backgrounds[backgroundId(action.bg)]) {
          return {
            error: {
              message: `scene '${sceneId}' uses missing background '${backgroundId(action.bg)}'`,
            },
          };
        }
        if ('move' in action) {
          for (const id of [action.move.id, action.move.toward]) {
            if (id && id !== 'camera' && !data.assets.characters[id]) {
              return { error: { message: `scene '${sceneId}' moves missing character '${id}'` } };
            }
          }
          if (action.move.toward === action.move.id) {
            return { error: { message: `scene '${sceneId}' move target must differ from '${action.move.id}'` } };
          }
        }
        if ('emote' in action && !data.assets.characters[action.emote.id]) {
          return { error: { message: `scene '${sceneId}' emote uses missing character '${action.emote.id}'` } };
        }
        {
          // Inline body language plays on the speaker, so a line without one has nobody to move.
          const inline = 'say' in action ? { key: 'say', char: action.say.char, motion: action.say.motion }
            : 'choice' in action ? { key: 'choice', char: action.choice.char, motion: action.choice.motion }
              : 'input' in action ? { key: 'input', char: action.input.char, motion: action.input.motion } : undefined;
          if (inline?.motion && !inline.char) {
            return { error: { message: `scene '${sceneId}' ${inline.key}.motion '${inline.motion}' needs ${inline.key}.char` } };
          }
        }
        if ('attack' in action) {
          const attack = action.attack;
          if (attack.image && !data.assets.backgrounds[attack.image]) {
            return { error: { message: `scene '${sceneId}' uses missing attack image '${attack.image}'` } };
          }
          for (const id of [attack.attacker, attack.target].filter((id): id is string => Boolean(id))) {
            if (id === 'player' && id !== attack.attacker) continue;
            if (!data.assets.characters[id]) {
              return { error: { message: `scene '${sceneId}' uses missing attack character '${id}'` } };
            }
          }
          if (attack.attacker === attack.target) {
            return { error: { message: `scene '${sceneId}' attack target must differ from attacker` } };
          }
          for (const id of [attack.sound, attack.approachSound]) {
            if (id && !data.assets.sfx[id]) {
              return { error: { message: `scene '${sceneId}' uses missing attack sfx '${id}'` } };
            }
          }
        }
        if ('sticker' in action && !data.assets.backgrounds[action.sticker.image]) {
          return {
            error: {
              message: `scene '${sceneId}' uses missing sticker image '${action.sticker.image}'`,
            },
          };
        }
        if ('music' in action && action.music !== null && !data.assets.music[action.music]) {
          return {
            error: {
              message: `scene '${sceneId}' uses missing music '${action.music}'`,
            },
          };
        }
        if ('choice' in action && action.choice.evidence) {
          const evidenceIds = Array.isArray(action.choice.evidence) ? action.choice.evidence : [action.choice.evidence];
          for (const evidenceId of evidenceIds) {
            if (!data.inventory?.defaults[evidenceId]) {
              return {
                error: { message: `scene '${sceneId}' uses missing choice evidence '${evidenceId}'` },
              };
            }
          }
        }
        const sound = 'sound' in action ? action.sound : 'say' in action ? action.say.sound : undefined;
        if (sound && !hasOwn(data.assets.sfx, sound) && !getFoleyAsset(sound)) {
          return {
            error: {
              message: `scene '${sceneId}' uses missing sfx '${sound}'`,
            },
          };
        }
        if ('say' in action && action.say.voice && !data.assets.sfx[action.say.voice]) {
          return { error: { message: `scene '${sceneId}' uses missing voice '${action.say.voice}' (register it under assets.sfx)` } };
        }
        if ('camera' in action) {
          const error = validateCameraDirective(sceneId, 'camera.target', action.camera);
          if (error) {
            return { error };
          }
        }
        if ('char' in action) {
          const charDef = data.assets.characters[action.char.id];
          if (!charDef) {
            return {
              error: {
                message: `scene '${sceneId}' uses missing character '${action.char.id}'`,
              },
            };
          }
          if (action.char.emotion && !charDef.emotions?.[action.char.emotion]) {
            return {
              error: {
                message: `scene '${sceneId}' uses missing emotion '${action.char.emotion}' for character '${action.char.id}'`,
              },
            };
          }
          const framingError = validateCharacterFramingRef(
            sceneId,
            'char.framing',
            action.char.id,
            action.char.framing,
          );
          if (framingError) {
            return { error: framingError };
          }
        }
        if ('say' in action && action.say.char) {
          const error = validateCharacterRef(sceneId, 'say.char', action.say.char);
          if (error) {
            return { error };
          }
        }
        if ('say' in action && Array.isArray(action.say.with)) {
          for (const [index, withChar] of action.say.with.entries()) {
            const error = validateCharacterRef(sceneId, `say.with[${index}]`, withChar);
            if (error) {
              return { error };
            }
          }
        }
        if ('say' in action) {
          const framingError = validateCharacterFramingRef(
            sceneId,
            'say.framing',
            action.say.char,
            action.say.framing,
          );
          if (framingError) {
            return { error: framingError };
          }
          const cameraError = validateCameraDirective(sceneId, 'say.camera.target', action.say.camera);
          if (cameraError) {
            return { error: cameraError };
          }
          if (action.say.when) {
            const conditionError = validateCondition(
              sceneId,
              'say.when',
              action.say.when,
              defaults,
              inventoryDefaults,
            );
            if (conditionError) {
              return { error: conditionError };
            }
          }
        }

        if ('choice' in action && action.choice.char) {
          const error = validateCharacterRef(sceneId, 'choice.char', action.choice.char);
          if (error) {
            return { error };
          }
        }
        if ('choice' in action && Array.isArray(action.choice.with)) {
          for (const [index, withChar] of action.choice.with.entries()) {
            const error = validateCharacterRef(sceneId, `choice.with[${index}]`, withChar);
            if (error) {
              return { error };
            }
          }
        }
        if ('choice' in action) {
          const framingError = validateCharacterFramingRef(
            sceneId,
            'choice.framing',
            action.choice.char,
            action.choice.framing,
          );
          if (framingError) {
            return { error: framingError };
          }
          const cameraError = validateCameraDirective(sceneId, 'choice.camera.target', action.choice.camera);
          if (cameraError) {
            return { error: cameraError };
          }
        }

        if ('input' in action && action.input.char) {
          const error = validateCharacterRef(sceneId, 'input.char', action.input.char);
          if (error) {
            return { error };
          }
        }
        if ('input' in action && Array.isArray(action.input.with)) {
          for (const [index, withChar] of action.input.with.entries()) {
            const error = validateCharacterRef(sceneId, `input.with[${index}]`, withChar);
            if (error) {
              return { error };
            }
          }
        }
        if ('input' in action) {
          const framingError = validateCharacterFramingRef(
            sceneId,
            'input.framing',
            action.input.char,
            action.input.framing,
          );
          if (framingError) {
            return { error: framingError };
          }
          const cameraError = validateCameraDirective(sceneId, 'input.camera.target', action.input.camera);
          if (cameraError) {
            return { error: cameraError };
          }
        }

        if ('set' in action) {
          const error = validateSetMap(sceneId, `actions[${actionIndex}].set`, action.set, defaults);
          if (error) {
            return { error };
          }
        }

        if ('add' in action) {
          const error = validateAddMap(sceneId, `actions[${actionIndex}].add`, action.add, defaults);
          if (error) {
            return { error };
          }
        }

        if ('get' in action && !inventoryDefaults[action.get]) {
          return {
            error: {
              message: `scene '${sceneId}' gets unknown inventory item '${action.get}'`,
            },
          };
        }

        if ('use' in action && !inventoryDefaults[action.use]) {
          return {
            error: {
              message: `scene '${sceneId}' uses unknown inventory item '${action.use}'`,
            },
          };
        }

        if ('choice' in action) {
          const optionTexts = new Set<string>();
          const savedValues = new Set<string>();
          for (const [optionIndex, option] of action.choice.options.entries()) {
            const normalizedText = option.text.trim();
            if (optionTexts.has(normalizedText)) {
              return {
                error: {
                  message: `scene '${sceneId}' has duplicate choice option text '${normalizedText}' in actions[${actionIndex}]`,
                },
              };
            }
            optionTexts.add(normalizedText);
            const savedValue = choiceSaveValue(option);
            if (savedValues.has(savedValue)) {
              return {
                error: {
                  message: `scene '${sceneId}' has duplicate saved choice value '${savedValue}' in actions[${actionIndex}]`,
                },
              };
            }
            savedValues.add(savedValue);
            if (option.when) {
              const error = validateCondition(
                sceneId,
                `actions[${actionIndex}].choice.options[${optionIndex}].when`,
                option.when,
                defaults,
                inventoryDefaults,
              );
              if (error) {
                return { error };
              }
            }
            if (option.requires) {
              const error = validateCondition(
                sceneId,
                `actions[${actionIndex}].choice.options[${optionIndex}].requires`,
                option.requires,
                defaults,
                inventoryDefaults,
              );
              if (error) {
                return { error };
              }
            }
            if (option.goto) {
              const gotoError = validateGotoReference(
                sceneId,
                `choice.options[${optionIndex}].goto`,
                option.goto,
                data.scenes,
              );
              if (gotoError) {
                return { error: gotoError };
              }
            }
            if (option.set) {
              const error = validateSetMap(
                sceneId,
                `actions[${actionIndex}].choice.options[${optionIndex}].set`,
                option.set,
                defaults,
              );
              if (error) {
                return { error };
              }
            }
            if (option.add) {
              const error = validateAddMap(
                sceneId,
                `actions[${actionIndex}].choice.options[${optionIndex}].add`,
                option.add,
                defaults,
              );
              if (error) {
                return { error };
              }
            }
          }
        }

        if ('branch' in action) {
          for (const [caseIndex, branchCase] of action.branch.cases.entries()) {
            const gotoError = validateGotoReference(
              sceneId,
              `branch.cases[${caseIndex}].goto`,
              branchCase.goto,
              data.scenes,
            );
            if (gotoError) {
              return { error: gotoError };
            }
            const error = validateCondition(
              sceneId,
              `actions[${actionIndex}].branch.cases[${caseIndex}].when`,
              branchCase.when,
              defaults,
              inventoryDefaults,
            );
            if (error) {
              return { error };
            }
          }
          if (action.branch.default) {
            const gotoError = validateGotoReference(sceneId, 'branch.default', action.branch.default, data.scenes);
            if (gotoError) {
              return { error: gotoError };
            }
          }
        }

        if ('input' in action) {
          if (action.input.saveAs) {
            if (!hasOwn(defaults, action.input.saveAs)) {
              return {
                error: {
                  message: `scene '${sceneId}' uses unknown input.saveAs variable '${action.input.saveAs}'`,
                },
              };
            }
            if (typeof defaults[action.input.saveAs] !== 'string') {
              return {
                error: {
                  message: `scene '${sceneId}' input.saveAs '${action.input.saveAs}' must target a string variable`,
                },
              };
            }
          }
          const routeAnswers = new Set<string>();
          for (const [routeIndex, route] of action.input.routes.entries()) {
            const normalizedAnswer = route.equals.trim();
            if (routeAnswers.has(normalizedAnswer)) {
              return {
                error: {
                  message: `scene '${sceneId}' has duplicate input route answer '${normalizedAnswer}' in actions[${actionIndex}]`,
                },
              };
            }
            routeAnswers.add(normalizedAnswer);
            if (route.goto) {
              const gotoError = validateGotoReference(
                sceneId,
                `input.routes[${routeIndex}].goto`,
                route.goto,
                data.scenes,
              );
              if (gotoError) {
                return { error: gotoError };
              }
            }
            if (route.set) {
              const error = validateSetMap(sceneId, `actions[${actionIndex}].input.routes[${routeIndex}].set`, route.set, defaults);
              if (error) {
                return { error };
              }
            }
            if (route.add) {
              const error = validateAddMap(sceneId, `actions[${actionIndex}].input.routes[${routeIndex}].add`, route.add, defaults);
              if (error) {
                return { error };
              }
            }
          }
        }

        if ('ending' in action && !data.endings?.[action.ending]) {
          return {
            error: {
              message: `scene '${sceneId}' references missing ending '${action.ending}'`,
            },
          };
        }
      }
    }

    return { data };
  } catch (err) {
    if (err instanceof ZodError) {
      return { error: mapZodError(err) };
    }
    return {
      error: {
        message: err instanceof Error ? err.message : 'Unknown parse error',
      },
    };
  }
}
