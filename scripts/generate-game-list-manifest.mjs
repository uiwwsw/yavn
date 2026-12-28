import { mkdir, readFile, readdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { isStory, RETIRED_IDS } from './story-catalog.mjs';
import { compileScreenplayFolder } from './screenplay-node.mjs';
import { load as parseYaml } from 'js-yaml';

const workspaceRoot = process.cwd();
const publicDir = path.join(workspaceRoot, 'public');
const gameListDir = path.join(workspaceRoot, 'public', 'game-list');
const outputPath = path.join(gameListDir, 'index.json');

const MANIFEST_SCHEMA_VERSION = 5;
const MAX_LAUNCHER_SEO_TITLE_PREVIEW = 8;
const DEFAULT_LAUNCHER_SEO_DESCRIPTION =
  '야븐엔진(YAVN)에서 플레이 가능한 비주얼노벨 게임 목록입니다.';
const toTitle = (slug) =>
  slug
    .split(/[-_\s]+/)
    .filter(Boolean)
    .map((token) => token.charAt(0).toUpperCase() + token.slice(1))
    .join(' ');

const normalizeText = (value) => {
  if (typeof value !== 'string') {
    return undefined;
  }
  const normalized = value.trim();
  return normalized.length > 0 ? normalized : undefined;
};

const isRecord = (value) => Boolean(value) && typeof value === 'object' && !Array.isArray(value);

// Optional per-game display names for tags, e.g. { silla: 신라 }. Tags themselves stay stable IDs.
const normalizeTagLabels = (value, tags) => {
  if (!isRecord(value)) {
    return undefined;
  }
  const labels = {};
  for (const tag of tags) {
    const label = normalizeText(value[tag]);
    if (label) {
      labels[tag] = label;
    }
  }
  return Object.keys(labels).length ? labels : undefined;
};

const normalizeTagList = (value) => {
  if (!Array.isArray(value)) {
    return [];
  }
  const tags = [];
  for (const raw of value) {
    const normalized = normalizeText(raw);
    if (!normalized || tags.includes(normalized)) {
      continue;
    }
    tags.push(normalized);
  }
  return tags;
};

const normalizeNumber = (value, min, max) => {
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    return undefined;
  }
  return Math.min(max, Math.max(min, value));
};

const normalizeHexColor = (value) => {
  const normalized = normalizeText(value);
  return normalized && /^#(?:[0-9a-f]{3}|[0-9a-f]{4}|[0-9a-f]{6}|[0-9a-f]{8})$/i.test(normalized)
    ? normalized
    : undefined;
};

const normalizeLauncherShowcase = (value) => {
  if (!isRecord(value)) {
    return undefined;
  }
  const rawImage = isRecord(value.image) ? value.image : undefined;
  const image = rawImage
    ? {
        positionX: normalizeNumber(rawImage.positionX, 0, 100),
        positionY: normalizeNumber(rawImage.positionY, 0, 100),
        scale: normalizeNumber(rawImage.scale, 0.5, 2),
        offsetX: normalizeNumber(rawImage.offsetX, -50, 50),
        offsetY: normalizeNumber(rawImage.offsetY, -50, 50),
      }
    : undefined;
  const normalizedImage = image && Object.values(image).some((entry) => entry !== undefined) ? image : undefined;
  const showcase = {
    label: normalizeText(value.label)?.slice(0, 48),
    backgroundColor: normalizeHexColor(value.backgroundColor),
    image: normalizedImage,
  };
  return Object.values(showcase).some((entry) => entry !== undefined) ? showcase : undefined;
};

const normalizeLegalNotices = (value) => {
  if (!Array.isArray(value)) {
    return [];
  }

  const notices = [];
  const ids = new Set();
  for (const rawNotice of value) {
    if (!isRecord(rawNotice) || notices.length >= 12) {
      continue;
    }
    const id = normalizeText(rawNotice.id)?.slice(0, 64);
    const title = normalizeText(rawNotice.title)?.slice(0, 120);
    const text = normalizeText(rawNotice.text)?.slice(0, 2000);
    if (!id || !/^[A-Za-z0-9][A-Za-z0-9._-]*$/.test(id) || !title || !text || ids.has(id)) {
      continue;
    }

    const links = [];
    if (Array.isArray(rawNotice.links)) {
      for (const rawLink of rawNotice.links) {
        if (!isRecord(rawLink) || links.length >= 8) {
          continue;
        }
        const label = normalizeText(rawLink.label)?.slice(0, 80);
        const href = normalizeText(rawLink.href)?.slice(0, 2048);
        if (!label || !href || !/^https?:\/\//i.test(href)) {
          continue;
        }
        try {
          new URL(href);
        } catch {
          continue;
        }
        links.push({ label, href });
      }
    }

    ids.add(id);
    notices.push({
      id,
      title,
      text,
      ...(normalizeText(rawNotice.copyright)
        ? { copyright: normalizeText(rawNotice.copyright).slice(0, 240) }
        : {}),
      ...(links.length > 0 ? { links } : {}),
    });
  }
  return notices;
};

const mergeUniqueTextList = (...values) => {
  const merged = [];
  for (const value of values) {
    if (!Array.isArray(value)) {
      continue;
    }
    for (const raw of value) {
      const normalized = normalizeText(raw);
      if (!normalized || merged.includes(normalized)) {
        continue;
      }
      merged.push(normalized);
    }
  }
  return merged;
};

const isExternalPath = (value) => /^(blob:|data:|https?:|[a-z][a-z0-9+.-]*:)/i.test(value);

const normalizePathSegment = (rawPath) => rawPath.replace(/\\/g, '/').replace(/^\.?\//, '');

const toGameAssetPath = (gameId, rawPath) => {
  const normalized = normalizeText(rawPath);
  if (!normalized) {
    return undefined;
  }
  if (isExternalPath(normalized) || normalized.startsWith('/')) {
    return normalized;
  }
  return `/game-list/${encodeURIComponent(gameId)}/${normalizePathSegment(normalized)}`;
};

const pickRepresentativeYaml = (yamlPaths) => {
  const numbered = yamlPaths
    .map((name) => {
      const baseName = path.basename(name);
      const match = baseName.match(/^(\d+)\.ya?ml$/i);
      return match ? { name, order: Number(match[1]) } : null;
    })
    .filter((value) => value !== null)
    .sort((a, b) => (a.order !== b.order ? a.order - b.order : a.name.localeCompare(b.name)));
  if (numbered.length > 0) {
    return numbered[0].name;
  }

  const sampleYaml = yamlPaths.find((name) => /^sample\.ya?ml$/i.test(path.basename(name)));
  if (sampleYaml) {
    return sampleYaml;
  }

  return [...yamlPaths].sort((a, b) => a.localeCompare(b))[0];
};

async function collectYamlPaths(targetDirPath, relativeDir = '') {
  const entries = await readdir(targetDirPath, { withFileTypes: true });
  const yamlPaths = [];
  for (const entry of entries) {
    if (entry.isDirectory()) {
      const nestedDir = relativeDir ? `${relativeDir}/${entry.name}` : entry.name;
      const nestedPaths = await collectYamlPaths(path.join(targetDirPath, entry.name), nestedDir);
      yamlPaths.push(...nestedPaths);
      continue;
    }
    if (!entry.isFile() || !/\.ya?ml$/i.test(entry.name)) {
      continue;
    }
    const relativePath = relativeDir ? `${relativeDir}/${entry.name}` : entry.name;
    yamlPaths.push(relativePath);
  }
  return yamlPaths;
}

async function readYamlObject(filePath, logLabel) {
  try {
    const fileText = await readFile(filePath, 'utf8');
    const parsed = parseYaml(fileText);
    return isRecord(parsed) ? parsed : undefined;
  } catch (error) {
    console.warn(`[game-list] Failed to parse ${logLabel}:`, error);
    return undefined;
  }
}

function resolveAuthorName(authorField) {
  if (typeof authorField === 'string') {
    return normalizeText(authorField);
  }
  if (!isRecord(authorField)) {
    return undefined;
  }
  return normalizeText(authorField.name);
}

async function resolveGameMetadata(gameDirPath, gameId, chapterYamlPaths, screenplay) {
  const configPath = path.join(gameDirPath, 'config.yaml');
  // A screenplay game has no YAML on disk: its config and card come from compiling story.txt.
  // A launcher.yaml beside the screenplay still wins, field by field.
  const config = screenplay ? screenplay.config : await readYamlObject(configPath, `${gameId}/config.yaml`);
  const launcherPath = path.join(gameDirPath, 'launcher.yaml');
  let launcher;
  try {
    const launcherText = await readFile(launcherPath, 'utf8');
    const parsedLauncher = parseYaml(launcherText);
    if (isRecord(parsedLauncher)) {
      launcher = parsedLauncher;
    }
  } catch (error) {
    if (!(error && typeof error === 'object' && 'code' in error && error.code === 'ENOENT')) {
      console.warn(`[game-list] Failed to parse ${gameId}/launcher.yaml:`, error);
    }
    launcher = undefined;
  }
  if (screenplay) launcher = { ...screenplay.launcher, ...(launcher ?? {}) };

  let displayName = normalizeText(config?.title);

  if (!displayName) {
    const selectedYaml = pickRepresentativeYaml(chapterYamlPaths);
    if (selectedYaml) {
      const chapter = await readYamlObject(path.join(gameDirPath, selectedYaml), `${gameId}/${selectedYaml}`);
      const legacyMeta = chapter?.meta;
      if (isRecord(legacyMeta)) {
        const legacyTitle = normalizeText(legacyMeta.title);
        if (legacyTitle) {
          displayName = legacyTitle;
        }
      }
    }
  }

  const startScreen = isRecord(config?.startScreen) ? config.startScreen : undefined;
  const seo = isRecord(config?.seo) ? config.seo : undefined;
  const startScreenImage = normalizeText(startScreen?.image);
  const launcherThumbnail = normalizeText(launcher?.thumbnail);
  // A stand-in drawn by the screenplay compiler is an inline picture; a link preview needs a real file.
  const shareable = (value) => (value && !value.startsWith('data:') ? value : undefined);
  const seoImage = toGameAssetPath(gameId, shareable(normalizeText(seo?.image)) ?? shareable(launcherThumbnail) ?? shareable(startScreenImage));
  const seoKeywords = mergeUniqueTextList(normalizeTagList(seo?.keywords), normalizeTagList(launcher?.tags));
  const resolvedName = displayName ?? toTitle(gameId);

  return {
    name: resolvedName,
    author: resolveAuthorName(config?.author),
    version: normalizeText(config?.version),
    summary: normalizeText(launcher?.summary),
    summaryEn: normalizeText(launcher?.translations?.en?.summary),
    // The one line that says what kind of story this is; the start screen shows the same line.
    tagline: normalizeText(startScreen?.tagline),
    taglineEn: normalizeText(launcher?.translations?.en?.tagline),
    thumbnail: toGameAssetPath(gameId, launcherThumbnail ?? startScreenImage),
    tags: normalizeTagList(launcher?.tags),
    tagLabels: normalizeTagLabels(launcher?.tagLabels, normalizeTagList(launcher?.tags)),
    languages: normalizeTagList(launcher?.languages).filter(code => /^[a-z]{2,3}(?:-[A-Za-z0-9]{2,8})*$/.test(code)),
    showcase: normalizeLauncherShowcase(launcher?.showcase),
    legalNotices: normalizeLegalNotices(config?.legalNotices),
    chapterCount: screenplay ? screenplay.chapterCount : chapterYamlPaths.length,
    endingCount: config?.endings && typeof config.endings === 'object' ? Object.keys(config.endings).length : 0,
    seo: {
      title: resolvedName,
      description: normalizeText(seo?.description) ?? normalizeText(launcher?.summary),
      keywords: seoKeywords,
      image: seoImage,
      imageAlt: normalizeText(seo?.imageAlt),
    },
  };
}

function buildLauncherSeoSummary(games) {
  const gameTitles = mergeUniqueTextList(games.map((game) => game.name));
  const preview = gameTitles.slice(0, MAX_LAUNCHER_SEO_TITLE_PREVIEW);
  const overflowCount = Math.max(0, gameTitles.length - preview.length);
  const description =
    preview.length > 0
      ? `야븐엔진(YAVN)에서 플레이 가능한 게임: ${preview.join(', ')}${overflowCount > 0 ? ` 외 ${overflowCount}개` : ''}.`
      : DEFAULT_LAUNCHER_SEO_DESCRIPTION;

  return {
    title: '야븐엔진 (YAVN) 게임 목록',
    description,
    keywords: mergeUniqueTextList(
      gameTitles,
      games.flatMap((game) => game.tags),
      games.flatMap((game) => game.seo?.keywords ?? []),
    ),
    gameTitles,
    gameCount: gameTitles.length,
  };
}

async function collectGameFolders() {
  await mkdir(gameListDir, { recursive: true });
  const entries = await readdir(gameListDir, { withFileTypes: true });
  const folders = entries.filter((entry) => entry.isDirectory());

  const games = [];
  for (const folder of folders) {
    // Skip retired games in manifest generation
    if (RETIRED_IDS.includes(folder.name)) {
      continue;
    }
    const gameDirPath = path.join(gameListDir, folder.name);
    const yamlPaths = await collectYamlPaths(gameDirPath);
    const chapterYamlPaths = yamlPaths.filter((yamlPath) => !/^(config|base|launcher)\.ya?ml$/i.test(path.basename(yamlPath)));
    const screenplay = chapterYamlPaths.length === 0 ? await compileScreenplayFolder(gameDirPath) : undefined;
    if (chapterYamlPaths.length === 0 && !screenplay) {
      continue;
    }
    for (const warning of screenplay?.warnings ?? []) console.warn(`[game-list] ${folder.name}/${screenplay.file}: ${warning}`);
    const metadata = await resolveGameMetadata(gameDirPath, folder.name, chapterYamlPaths, screenplay);
    games.push({
      id: folder.name,
      name: metadata.name,
      path: `/game-list/${encodeURIComponent(folder.name)}/`,
      // A fixture still ships and still opens by its own address; it is simply not one of
      // the works the library offers. story-catalog.mjs is where that is decided.
      ...(isStory({ id: folder.name }) ? {} : { unlisted: true }),
      author: metadata.author,
      version: metadata.version,
      summary: metadata.summary,
      summaryEn: metadata.summaryEn,
      ...(metadata.tagline ? { tagline: metadata.tagline } : {}),
      ...(metadata.taglineEn ? { taglineEn: metadata.taglineEn } : {}),
      thumbnail: metadata.thumbnail,
      tags: metadata.tags,
      ...(metadata.tagLabels ? { tagLabels: metadata.tagLabels } : {}),
      languages: metadata.languages,
      showcase: metadata.showcase,
      legalNotices: metadata.legalNotices,
      chapterCount: metadata.chapterCount,
      ...(metadata.endingCount > 0 ? { endingCount: metadata.endingCount } : {}),
      seo: metadata.seo,
    });
  }

  games.sort((a, b) => a.name.localeCompare(b.name, 'ko'));
  return games;
}

const games = await collectGameFolders();
const manifest = {
  schemaVersion: MANIFEST_SCHEMA_VERSION,
  generatedAt: new Date().toISOString(),
  games,
  seo: buildLauncherSeoSummary(games),
};
await writeFile(outputPath, `${JSON.stringify(manifest, null, 2)}\n`, 'utf8');
console.log(`Generated ${outputPath} with ${games.length} game(s).`);
