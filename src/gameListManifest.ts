// The library manifest (/game-list/index.json): read defensively, since it is fetched at runtime.
import { parseGameIdFromPath } from './bootPresentation';
import { gameContentPath } from './gameRoute';
import { normalizeLauncherShowcase, type LauncherShowcase } from './launcherPresentation';
import type { LegalNotice } from './types';
import { normalizeGameLanguages } from './uiLanguage';

export type GameListSeoEntry = {
  title?: string;
  description?: string;
  keywords: string[];
  image?: string;
  imageAlt?: string;
};

export type GameListManifestSeo = {
  title?: string;
  description?: string;
  keywords: string[];
  gameTitles: string[];
  gameCount?: number;
};

export type GameListManifestEntry = {
  id: string;
  name: string;
  path: string;
  author?: string;
  version?: string;
  summary?: string;
  summaryEn?: string;
  tagline?: string;
  taglineEn?: string;
  thumbnail?: string;
  tags: string[];
  tagLabels?: Record<string, string>;
  languages: string[];
  showcase?: LauncherShowcase;
  legalNotices: LegalNotice[];
  chapterCount?: number;
  endingCount?: number;
  seo?: GameListSeoEntry;
};

export type GameListManifest = {
  schemaVersion?: number;
  generatedAt?: string;
  games: GameListManifestEntry[];
  seo?: GameListManifestSeo;
};

export function isObjectRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

export function normalizeText(value: unknown): string | undefined {
  if (typeof value !== 'string') {
    return undefined;
  }
  const normalized = value.trim();
  return normalized.length > 0 ? normalized : undefined;
}

export function normalizeTags(value: unknown): string[] {
  if (!Array.isArray(value)) {
    return [];
  }
  const tags: string[] = [];
  for (const rawTag of value) {
    const normalized = normalizeText(rawTag);
    if (!normalized || tags.includes(normalized)) {
      continue;
    }
    tags.push(normalized);
  }
  return tags;
}

export function normalizeLegalNotices(value: unknown): LegalNotice[] {
  if (!Array.isArray(value)) {
    return [];
  }

  const notices: LegalNotice[] = [];
  const ids = new Set<string>();
  for (const rawNotice of value) {
    if (!isObjectRecord(rawNotice) || notices.length >= 12) {
      continue;
    }
    const id = normalizeText(rawNotice.id)?.slice(0, 64);
    const title = normalizeText(rawNotice.title)?.slice(0, 120);
    const noticeText = normalizeText(rawNotice.text)?.slice(0, 2000);
    if (!id || !/^[A-Za-z0-9][A-Za-z0-9._-]*$/.test(id) || !title || !noticeText || ids.has(id)) {
      continue;
    }

    const links: NonNullable<LegalNotice['links']> = [];
    if (Array.isArray(rawNotice.links)) {
      for (const rawLink of rawNotice.links) {
        if (!isObjectRecord(rawLink) || links.length >= 8) {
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
      text: noticeText,
      ...(normalizeText(rawNotice.copyright)
        ? { copyright: normalizeText(rawNotice.copyright)?.slice(0, 240) }
        : {}),
      ...(links.length > 0 ? { links } : {}),
    });
  }
  return notices;
}

export function normalizeGameListSeoEntry(value: unknown, fallbackTitle?: string): GameListSeoEntry | undefined {
  if (!isObjectRecord(value)) {
    return fallbackTitle
      ? {
          title: fallbackTitle,
          keywords: [],
        }
      : undefined;
  }

  const keywords = normalizeTags(value.keywords);
  return {
    title: normalizeText(value.title) ?? fallbackTitle,
    description: normalizeText(value.description),
    keywords,
    image: normalizeText(value.image),
    imageAlt: normalizeText(value.imageAlt),
  };
}

export function normalizeGameListManifestSeo(value: unknown): GameListManifestSeo | undefined {
  if (!isObjectRecord(value)) {
    return undefined;
  }

  return {
    title: normalizeText(value.title),
    description: normalizeText(value.description),
    keywords: normalizeTags(value.keywords),
    gameTitles: normalizeTags(value.gameTitles),
    gameCount: normalizeChapterCount(value.gameCount),
  };
}

export function normalizeChapterCount(value: unknown): number | undefined {
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    return undefined;
  }
  const normalized = Math.max(0, Math.floor(value));
  return normalized;
}

export function normalizeGameListEntry(value: unknown, index: number): GameListManifestEntry | undefined {
  if (!isObjectRecord(value)) {
    return undefined;
  }
  const rawPath = normalizeText(value.path);
  const rawId = normalizeText(value.id);
  const id = rawId ?? (rawPath ? parseGameIdFromPath(rawPath) : undefined) ?? `game-${index + 1}`;
  const path = rawPath ?? gameContentPath(id);
  const name = normalizeText(value.name) ?? id;
  const seo = normalizeGameListSeoEntry(value.seo, name);
  return {
    id,
    name,
    path,
    author: normalizeText(value.author),
    version: normalizeText(value.version),
    summary: normalizeText(value.summary),
    summaryEn: normalizeText(value.summaryEn),
    tagline: normalizeText(value.tagline),
    taglineEn: normalizeText(value.taglineEn),
    thumbnail: normalizeText(value.thumbnail),
    tags: normalizeTags(value.tags),
    tagLabels: normalizeTagLabels(value.tagLabels),
    languages: normalizeGameLanguages(value.languages),
    showcase: normalizeLauncherShowcase(value.showcase),
    legalNotices: normalizeLegalNotices(value.legalNotices),
    chapterCount: normalizeChapterCount(value.chapterCount),
    endingCount: normalizeChapterCount(value.endingCount),
    seo,
  };
}

export function normalizeTagLabels(value: unknown): Record<string, string> | undefined {
  if (!isObjectRecord(value)) return undefined;
  const labels = Object.fromEntries(
    Object.entries(value)
      .map(([tag, label]) => [tag, normalizeText(label)] as const)
      .filter((pair): pair is readonly [string, string] => Boolean(pair[1])),
  );
  return Object.keys(labels).length ? labels : undefined;
}

// Tags are stable IDs such as "political-thriller". Korean screens use the game's own label when it
// provides one; otherwise both languages read the ID as words ("Political thriller").
export function launcherTagLabel(tag: string, labels: Record<string, string> | undefined, uiLanguage: string): string {
  const own = uiLanguage === 'en' ? undefined : labels?.[tag];
  if (own) return own;
  const words = tag.replace(/[-_]+/g, ' ').trim();
  return /^[a-z0-9 ]+$/.test(words) ? words.charAt(0).toUpperCase() + words.slice(1) : tag;
}

export function parseGameListManifest(raw: unknown): GameListManifest {
  if (!isObjectRecord(raw)) {
    return { games: [] };
  }
  const games = Array.isArray(raw.games)
    ? raw.games
      // An unlisted entry is a fixture, not a work: it ships, it opens by its own address,
      // and the update check still finds its version here, but the library does not offer it.
      .filter((entry) => !(isObjectRecord(entry) && entry.unlisted === true))
      .map((entry, index) => normalizeGameListEntry(entry, index))
      .filter((entry): entry is GameListManifestEntry => Boolean(entry))
    : [];
  return {
    schemaVersion: typeof raw.schemaVersion === 'number' && Number.isFinite(raw.schemaVersion) ? raw.schemaVersion : undefined,
    generatedAt: normalizeText(raw.generatedAt),
    games,
    seo: normalizeGameListManifestSeo(raw.seo),
  };
}
