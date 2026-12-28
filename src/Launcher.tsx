// The library page: featured carousel, searchable collection and the ZIP opener. It never loads
// the story runtime; opening a ZIP hands the file to the player (App), loaded only then.
import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
  type CSSProperties,
  type KeyboardEvent as ReactKeyboardEvent,
  type PointerEvent as ReactPointerEvent,
} from 'react';
import useEmblaCarousel from 'embla-carousel-react';
import thirdPartyNoticesUrl from '../THIRD_PARTY_NOTICES.md?url';
import suiteLicenseUrl from '../assets/licenses/fonts/LICENSE?url';
import { ENDING_PROGRESS_STORAGE_PREFIX, parseEndingProgress } from './endingProgress';
import { launcherTagLabel, parseGameListManifest, type GameListManifestEntry, type GameListManifestSeo } from './gameListManifest';
import {
  buildLauncherDemoSharePath,
  clearLauncherDemoSharePath,
  normalizeLauncherDemoLocationPath,
  parseLauncherDemoHash,
  parseLauncherDemoQuery,
  resolveInitialCarouselGameId,
  shuffleCarouselGames,
  wrapCarouselIndex,
} from './launcherCarousel';
import { buildLauncherShowcaseStyle } from './launcherPresentation';
import { LegalNoticeList } from './LegalNoticeList';
import { OfflineNote, OfflinePackControl, offlineCopy } from './pwa/OfflineControls';
import { canOpenGame } from './pwa/offlinePacks';
import { useOfflinePacks, useReachable } from './pwa/useOffline';
import { describeStoredProgressForGame } from './saveStore';
import {
  applySeoMetadata,
  DEFAULT_CANONICAL_URL,
  DEFAULT_SEO_DESCRIPTION,
  DEFAULT_SEO_IMAGE,
  DEFAULT_SEO_IMAGE_ALT,
  DEFAULT_SEO_KEYWORDS,
  DEFAULT_SEO_TITLE,
  mergeUniqueTextList,
  resolveAbsoluteSeoUrl,
  setMetaTagByProperty,
} from './seoMetadata';
import { matchesStorySearch } from './storySearch';
import { gameHref, languageLabel, libraryHref, t, uiLanguage } from './uiLanguage';
import { reloadIntoNewBuild, useUpdateWatch } from './updateCheck';
import { UpdateBanner } from './VersionSaves';
import { YavnLogo } from './YavnLogo';
import './launcher.css';

export const ALL_TAG_FILTER = '__all';

export const DEFAULT_VISIBLE_LAUNCHER_TAGS = 8;

export const LAUNCHER_CAROUSEL_OPTIONS = {
  align: 'start',
  containScroll: false,
  dragFree: false,
  duration: 20,
  loop: true,
  skipSnaps: false,
} as const;

export const DEFAULT_LAUNCHER_SUMMARY = t("당신의 선택으로 이어지는 이야기. 첫 장을 열어보세요.");

export async function copyTextToClipboard(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // Fall back to the temporary textarea path below.
  }

  const textarea = document.createElement('textarea');
  textarea.value = text;
  textarea.readOnly = true;
  textarea.style.position = 'fixed';
  textarea.style.left = '-9999px';
  document.body.appendChild(textarea);
  textarea.select();
  const copied = document.execCommand('copy');
  textarea.remove();
  return copied;
}

export function buildGameSourceUrl(repositoryUrl: string, gameId: string): string {
  return `${repositoryUrl}/tree/main/public/game-list/${encodeURIComponent(gameId)}`;
}

export function buildLauncherJsonLd(games: GameListManifestEntry[]): Record<string, unknown> | undefined {
  if (games.length === 0) {
    return undefined;
  }

  return {
    '@context': 'https://schema.org',
    '@type': 'ItemList',
    name: '야븐엔진 (YAVN) 게임 목록',
    numberOfItems: games.length,
    itemListOrder: 'https://schema.org/ItemListOrderAscending',
    itemListElement: games.slice(0, 100).map((entry, index) => ({
      '@type': 'ListItem',
      position: index + 1,
      name: entry.name,
      url: resolveAbsoluteSeoUrl(entry.path),
      ...(entry.seo?.description ? { description: entry.seo.description } : {}),
    })),
  };
}

// Library cards show what this browser already holds for a game: a resumable save and found endings.
export function readLauncherProgress(
  entry: GameListManifestEntry,
  stored: ReturnType<typeof describeStoredProgressForGame>,
  showResumeLabel = true,
): string[] {
  const labels: string[] = [];
  // Mirrors the loader: the newest save is what 이어하기 opens, so an older-version save says so.
  if (stored.status === 'resume' && showResumeLabel) {
    labels.push(t("이어서 읽을 수 있음"));
  } else if (stored.status === 'older-version') {
    labels.push(uiLanguage === 'en' ? `Save from v${stored.slot?.savedVersion}` : `v${stored.slot?.savedVersion} 기록 있음`);
  }
  if (entry.endingCount) {
    let found = 0;
    try {
      found = parseEndingProgress(localStorage.getItem(`${ENDING_PROGRESS_STORAGE_PREFIX}${entry.id}`)).length;
    } catch {
      found = 0;
    }
    labels.push(uiLanguage === 'en'
      ? `${Math.min(found, entry.endingCount)}/${entry.endingCount} endings found`
      : `결말 ${Math.min(found, entry.endingCount)}/${entry.endingCount} 발견`);
  }
  return labels;
}

export default function Launcher({ onOpenZip }: { onOpenZip: (file: File) => void }) {
  const [gameList, setGameList] = useState<GameListManifestEntry[]>([]);
  const [carouselGames, setCarouselGames] = useState<GameListManifestEntry[]>([]);
  const [gameListLoading, setGameListLoading] = useState(false);
  const [gameListError, setGameListError] = useState<string | null>(null);
  const [manifestSeo, setManifestSeo] = useState<GameListManifestSeo | null>(null);
  const [selectedGameId, setSelectedGameId] = useState<string | null>(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [activeLanguage, setActiveLanguage] = useState('');
  const [activeTag, setActiveTag] = useState(ALL_TAG_FILTER);
  const [showAllLauncherTags, setShowAllLauncherTags] = useState(false);
  const [launcherShareNotice, setLauncherShareNotice] = useState('');
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string>();
  const [updateBusy, setUpdateBusy] = useState(false);
  const autoApplyRef = useRef<() => void>(() => {});
  const updateWatch = useUpdateWatch({
    autoApply: () => autoApplyRef.current(),
    gameKey: 'launcher',
  });
  // Offline: the launcher reads which games are saved and greys out the rest.
  const siteReachable = useReachable();
  const launcherGameIds = useMemo(() => gameList.map((entry) => entry.id), [gameList]);
  const offlinePacks = useOfflinePacks(launcherGameIds, siteReachable);
  const gameListRequestIdRef = useRef(0);
  const [launcherCarouselRef, launcherCarouselApi] = useEmblaCarousel(LAUNCHER_CAROUSEL_OPTIONS);
  const launcherTagFilterRef = useRef<HTMLDivElement | null>(null);
  const launcherCarouselPositionedRef = useRef(false);
  const launcherShareNoticeTimerRef = useRef<number | null>(null);
  const launcherShareGameIdRef = useRef<string | null>(null);
  const repositoryUrl = 'https://github.com/uiwwsw/yavn';
  const developmentGuideUrl = `${repositoryUrl}/blob/main/docs/DEVELOPMENT_GUIDE.${uiLanguage}.md`;
  const shareByPrUrl = 'https://github.com/uiwwsw/yavn/compare';
  // The library has no story in progress, so every update action is a plain reload into the new build.
  const reloadForUpdate = useCallback(() => {
    setUpdateBusy(true);
    void reloadIntoNewBuild();
  }, []);
  autoApplyRef.current = reloadForUpdate;
  const updateBanner = (_inGame: false) => (
    <UpdateBanner inGame={false} busy={updateBusy}
      onRestartNewVersion={reloadForUpdate}
      onContinueNewVersion={reloadForUpdate}
      onDismissContent={() => { updateWatch.dismissContent(); updateWatch.dismissBuild(); }} />
  );

  const onUploadZip = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) {
      return;
    }
    if (!file.name.toLowerCase().endsWith('.zip')) {
      setUploadError(t("ZIP 파일만 업로드할 수 있습니다."));
      return;
    }
    setUploadError(undefined);
    setUploading(true);
    onOpenZip(file);
  };

  const loadGameListManifest = useCallback(async () => {
    const requestId = gameListRequestIdRef.current + 1;
    gameListRequestIdRef.current = requestId;
    setGameListLoading(true);
    setGameListError(null);
    try {
      const response = await fetch('/game-list/index.json', { cache: 'no-store' });
      if (!response.ok) {
        throw new Error(`게임 목록을 불러오지 못했습니다. (HTTP ${response.status})`);
      }
      const rawManifest = (await response.json()) as unknown;
      const parsed = parseGameListManifest(rawManifest);
      if (requestId !== gameListRequestIdRef.current) {
        return;
      }
      const shuffledGames = shuffleCarouselGames(parsed.games);
      const carouselGameIds = shuffledGames.map((entry) => entry.id);
      setGameList(parsed.games);
      setCarouselGames(shuffledGames);
      setManifestSeo(parsed.seo ?? null);
      setGameListError(null);
      setGameListLoading(false);
      launcherCarouselPositionedRef.current = false;
      const normalizedLocationPath = normalizeLauncherDemoLocationPath(
        window.location.pathname,
        window.location.search,
        window.location.hash,
        carouselGameIds,
      );
      if (normalizedLocationPath) {
        window.history.replaceState(window.history.state, '', normalizedLocationPath);
      }
      setSelectedGameId((prev) =>
        resolveInitialCarouselGameId(
          carouselGameIds,
          prev,
          window.location.search,
          window.location.hash,
        ),
      );
    } catch (error) {
      if (requestId !== gameListRequestIdRef.current) {
        return;
      }
      setGameList([]);
      setCarouselGames([]);
      setManifestSeo(null);
      setSelectedGameId(null);
      launcherCarouselPositionedRef.current = false;
      setGameListError(error instanceof Error ? error.message : t("게임 목록을 불러오지 못했습니다."));
      setGameListLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadGameListManifest();
  }, [loadGameListManifest]);

  const launcherTagLabels = useMemo(
    () => Object.assign({}, ...gameList.map((entry) => entry.tagLabels ?? {})) as Record<string, string>,
    [gameList],
  );

  const allLauncherTags = useMemo(() => {
    const tagCounts = new Map<string, number>();
    for (const entry of gameList) {
      for (const tag of entry.tags) {
        tagCounts.set(tag, (tagCounts.get(tag) ?? 0) + 1);
      }
    }
    return Array.from(tagCounts)
      .sort(([tagA, countA], [tagB, countB]) => countB - countA || tagA.localeCompare(tagB, 'ko'))
      .map(([tag]) => tag);
  }, [gameList]);

  useEffect(() => {
    if (activeTag === ALL_TAG_FILTER) {
      return;
    }
    if (!allLauncherTags.includes(activeTag)) {
      setActiveTag(ALL_TAG_FILTER);
    }
  }, [activeTag, allLauncherTags]);

  const visibleLauncherTags = useMemo(() => {
    if (showAllLauncherTags || allLauncherTags.length <= DEFAULT_VISIBLE_LAUNCHER_TAGS) {
      return allLauncherTags;
    }
    const visible = allLauncherTags.slice(0, DEFAULT_VISIBLE_LAUNCHER_TAGS);
    if (activeTag !== ALL_TAG_FILTER && !visible.includes(activeTag)) {
      visible[visible.length - 1] = activeTag;
    }
    return visible;
  }, [activeTag, allLauncherTags, showAllLauncherTags]);

  const hiddenLauncherTagCount = Math.max(0, allLauncherTags.length - visibleLauncherTags.length);

  const normalizedSearchTerm = searchTerm.normalize('NFKC').trim().toLowerCase();
  const filteredGames = useMemo(() => {
    return gameList.filter((entry) => {
      if (activeLanguage && !entry.languages.includes(activeLanguage)) return false;
      const matchesTag = activeTag === ALL_TAG_FILTER || entry.tags.includes(activeTag);
      if (!matchesTag) {
        return false;
      }
      if (!normalizedSearchTerm) {
        return true;
      }
      return matchesStorySearch([
        entry.id,
        entry.name,
        entry.path,
        entry.author ?? '',
        entry.summary ?? '',
        entry.summaryEn ?? '',
        entry.tagline ?? '',
        entry.taglineEn ?? '',
        entry.tags.join(' '),
        Object.values(entry.tagLabels ?? {}).join(' '),
        entry.languages.map(code => `${code} ${languageLabel(code)}`).join(' '),
      ], normalizedSearchTerm);
    });
  }, [activeTag, activeLanguage, gameList, normalizedSearchTerm]);

  const selectedGame =
    carouselGames.find((entry) => entry.id === selectedGameId) ??
    carouselGames[0] ??
    null;
  const selectedGameIndex = selectedGame
    ? carouselGames.findIndex((entry) => entry.id === selectedGame.id)
    : -1;

  useEffect(() => {
    const nextGameId = selectedGame?.id ?? null;
    if (launcherShareGameIdRef.current && launcherShareGameIdRef.current !== nextGameId) {
      setLauncherShareNotice('');
      if (launcherShareNoticeTimerRef.current !== null) {
        window.clearTimeout(launcherShareNoticeTimerRef.current);
        launcherShareNoticeTimerRef.current = null;
      }
    }
    launcherShareGameIdRef.current = nextGameId;
  }, [selectedGame?.id]);

  const clearLauncherDeepLinkFromAddress = useCallback(() => {
    const hasQuerySelection = Boolean(parseLauncherDemoQuery(window.location.search));
    const hasLegacyHashSelection = Boolean(parseLauncherDemoHash(window.location.hash));
    if (!hasQuerySelection && !hasLegacyHashSelection) {
      return;
    }
    const nextPath = clearLauncherDemoSharePath(window.location.pathname, window.location.search);
    const preservedHash = hasLegacyHashSelection ? '' : window.location.hash;
    window.history.replaceState(window.history.state, '', `${nextPath}${preservedHash}`);
  }, []);

  const copySelectedGameLink = useCallback(async () => {
    if (!selectedGame) {
      return;
    }
    const sharePath = buildLauncherDemoSharePath(
      window.location.pathname,
      window.location.search,
      selectedGame.id,
    );
    const shareUrl = new URL(sharePath, window.location.origin).toString();
    const copied = await copyTextToClipboard(shareUrl);
    setLauncherShareNotice(copied ? t("링크를 복사했습니다.") : t("링크 복사에 실패했습니다."));
    if (launcherShareNoticeTimerRef.current !== null) {
      window.clearTimeout(launcherShareNoticeTimerRef.current);
    }
    launcherShareNoticeTimerRef.current = window.setTimeout(() => {
      launcherShareNoticeTimerRef.current = null;
      setLauncherShareNotice('');
    }, 2400);
  }, [selectedGame]);

  const moveLauncherCarouselToIndex = useCallback((requestedIndex: number, jump = false) => {
    const nextIndex = wrapCarouselIndex(requestedIndex, carouselGames.length);
    if (nextIndex < 0 || !launcherCarouselApi) {
      return;
    }

    clearLauncherDeepLinkFromAddress();
    const jumpImmediately = jump || window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    launcherCarouselApi.scrollTo(nextIndex, jumpImmediately);
    // An instant jump has no running animation to emit a settle event.
    if (jumpImmediately) {
      setSelectedGameId(carouselGames[nextIndex]?.id ?? null);
    }
  }, [clearLauncherDeepLinkFromAddress, carouselGames, launcherCarouselApi]);

  const moveLauncherCarousel = useCallback((direction: -1 | 1) => {
    if (!launcherCarouselApi) {
      return;
    }
    clearLauncherDeepLinkFromAddress();
    const jumpImmediately = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (direction < 0) {
      launcherCarouselApi.scrollPrev(jumpImmediately);
    } else {
      launcherCarouselApi.scrollNext(jumpImmediately);
    }
    if (jumpImmediately) {
      setSelectedGameId(carouselGames[launcherCarouselApi.selectedScrollSnap()]?.id ?? null);
    }
  }, [clearLauncherDeepLinkFromAddress, carouselGames, launcherCarouselApi]);

  const preserveLauncherControlFocus = useCallback((event: ReactPointerEvent<HTMLButtonElement>) => {
    event.preventDefault();
    event.currentTarget.focus({ preventScroll: true });
  }, []);

  const onLauncherCarouselKeyDown = useCallback((event: ReactKeyboardEvent<HTMLDivElement>) => {
    if (event.target !== event.currentTarget) {
      return;
    }
    if (event.key === 'ArrowLeft') {
      event.preventDefault();
      moveLauncherCarousel(-1);
    } else if (event.key === 'ArrowRight') {
      event.preventDefault();
      moveLauncherCarousel(1);
    } else if (event.key === 'Home') {
      event.preventDefault();
      moveLauncherCarouselToIndex(0);
    } else if (event.key === 'End') {
      event.preventDefault();
      moveLauncherCarouselToIndex(carouselGames.length - 1);
    }
  }, [carouselGames.length, moveLauncherCarousel, moveLauncherCarouselToIndex]);

  useEffect(() => {
    if (!launcherCarouselApi) {
      return;
    }
    const commitSettledSnap = () => {
      const selectedIndex = wrapCarouselIndex(launcherCarouselApi.selectedScrollSnap(), carouselGames.length);
      const nextGameId = selectedIndex >= 0 ? carouselGames[selectedIndex]?.id : undefined;
      if (nextGameId) {
        setSelectedGameId((currentGameId) => currentGameId === nextGameId ? currentGameId : nextGameId);
      }
    };
    launcherCarouselApi.on('settle', commitSettledSnap);
    return () => {
      launcherCarouselApi.off('settle', commitSettledSnap);
    };
  }, [carouselGames, launcherCarouselApi]);

  useLayoutEffect(() => {
    if (
      launcherCarouselPositionedRef.current ||
      selectedGameIndex < 0
    ) {
      return;
    }

    const frame = window.requestAnimationFrame(() => {
      if (!launcherCarouselApi) {
        return;
      }
      launcherCarouselApi.scrollTo(selectedGameIndex, true);
      launcherCarouselPositionedRef.current = true;
    });
    return () => window.cancelAnimationFrame(frame);
  }, [carouselGames, launcherCarouselApi, selectedGameIndex]);

  useEffect(() => {
    return () => {
      if (launcherShareNoticeTimerRef.current !== null) {
        window.clearTimeout(launcherShareNoticeTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    const launcherTitles =
      manifestSeo?.gameTitles && manifestSeo.gameTitles.length > 0 ? manifestSeo.gameTitles : gameList.map((entry) => entry.name);
    const launcherKeywords = mergeUniqueTextList(DEFAULT_SEO_KEYWORDS, manifestSeo?.keywords ?? [], launcherTitles);
    const launcherDescription =
      manifestSeo?.description ??
      (launcherTitles.length > 0
        ? `야븐엔진(YAVN)에서 플레이 가능한 게임: ${launcherTitles.slice(0, 8).join(', ')}${launcherTitles.length > 8 ? ` 외 ${launcherTitles.length - 8}개` : ''}.`
        : DEFAULT_SEO_DESCRIPTION);
    document.documentElement.lang = uiLanguage;
    setMetaTagByProperty('og:locale', uiLanguage === 'en' ? 'en_US' : 'ko_KR');
    const launcherImage =
      resolveAbsoluteSeoUrl(selectedGame?.seo?.image ?? selectedGame?.thumbnail) ?? DEFAULT_SEO_IMAGE;
    const launcherImageAlt =
      selectedGame?.seo?.imageAlt ?? (selectedGame ? `${selectedGame.name} 대표 이미지` : DEFAULT_SEO_IMAGE_ALT);
    applySeoMetadata({
      title: DEFAULT_SEO_TITLE,
      description: DEFAULT_SEO_DESCRIPTION,
      keywords: launcherKeywords,
      canonicalUrl: DEFAULT_CANONICAL_URL,
      imageUrl: launcherImage,
      imageAlt: launcherImageAlt,
      jsonLd: buildLauncherJsonLd(gameList),
    });
  }, [
    gameList,
    manifestSeo,
    selectedGame?.id,
    selectedGame?.thumbnail,
    selectedGame?.seo?.image,
    selectedGame?.seo?.imageAlt,
  ]);

  return (
    <div className="launcher">
      {updateBanner(false)}
      <a className="launcher-skip-link" href={gameList.length === 1 ? "#launcher-demo" : "#launcher-library-title"}>{gameList.length === 1 ? (uiLanguage === 'en' ? 'Skip to demo' : '데모로 건너뛰기') : t("게임 목록으로 건너뛰기")}</a>
      <header className="launcher-topbar">
        <a className="launcher-brand" href={libraryHref()} aria-label={t("YAVN 홈")}>
          <YavnLogo />
          <span>{t("이야기가 플레이가 되는 곳")}</span>
        </a>
        <a className="launcher-language-switch" href={uiLanguage === 'en' ? '/' : '/en/'} hrefLang={uiLanguage === 'en' ? 'ko' : 'en'}>{uiLanguage === 'en' ? '한국어' : 'English'}</a>
        <nav className="launcher-nav" aria-label={t("메인 메뉴")}>
          <a className="launcher-nav-library" href={gameList.length === 1 ? '#launcher-demo' : '#launcher-library'}>{gameList.length === 1 ? (uiLanguage === 'en' ? 'Demo' : '데모') : t("이야기 둘러보기")}</a>
          <a className="launcher-nav-guide" href={developmentGuideUrl} target="_blank" rel="noreferrer">{t("만들기 가이드")}<span aria-hidden="true">↗</span>
          </a>
          <a className="launcher-nav-github" href={repositoryUrl} target="_blank" rel="noreferrer">GitHub ↗</a>
          <label className={`launcher-upload${uploading ? ' is-loading' : ''}`}>
            <span aria-hidden="true">＋</span>
            <span>{uploading ? t("불러오는 중") : t("내 게임 열기")}</span>
            <input
              type="file"
              accept=".zip,application/zip"
              aria-label={t("YAVN 게임 ZIP 실행")}
              disabled={uploading}
              onChange={onUploadZip}
            />
          </label>
        </nav>
      </header>
      {!siteReachable && <OfflineNote />}

      <main className="launcher-console">
        {gameList.length === 1 ? (
          <section className="launcher-intro demo-intro" aria-labelledby="launcher-intro-title">
            <div>
              <p className="launcher-eyebrow"><span aria-hidden="true" /> 01 / PLAYABLE DEMO</p>
              <h1 id="launcher-intro-title">{uiLanguage === 'en' ? 'Visual novels in YAML' : 'YAML로 쓰는 비주얼노벨'}</h1>
            </div>
          </section>
        ) : (
          <>
            <section className="launcher-intro" aria-labelledby="launcher-intro-title">
              <div>
                <p className="launcher-eyebrow"><span aria-hidden="true" /> EVERY CHOICE, A NEW STORY</p>
                <h1 id="launcher-intro-title">{t("이야기를 읽다.")}<br /><em>{t("세계를 바꾸다.")}</em></h1>
              </div>
              <div className="launcher-intro-note">
                <p>{t("다음 장면을 결정하는 건, 당신.")}<br />{t("선택으로 완성하는 비주얼 노벨을 만나보세요.")}</p>
                <a href="#launcher-library">{t("당신의 이야기 찾기")}<span aria-hidden="true">↘</span></a>
                <span className="launcher-browser-note">{t("설치 없이, 브라우저에서 바로.")}</span>
              </div>
            </section>
            <div className="launcher-section-label">
              <span><b>01</b> SPOTLIGHT</span>
              <span>{t("지금 펼쳐볼 이야기")}</span>
            </div>
          </>
        )}
        {carouselGames.length > 0 ? (
          <section id="launcher-demo" tabIndex={-1} className="launcher-showcase" aria-label={t("플레이 가능한 데모")}>
            <div
              ref={launcherCarouselRef}
              className="launcher-carousel"
              role="region"
              aria-roledescription="carousel"
              aria-label={t("YAVN 데모 캐러셀")}
              tabIndex={0}
              onKeyDown={onLauncherCarouselKeyDown}
              onPointerDown={(event) => {
                const target = event.target;
                if (!(target instanceof HTMLElement) || !target.closest('a, button, input, label')) {
                  clearLauncherDeepLinkFromAddress();
                }
              }}
            >
              <div className="launcher-carousel-track">
                {carouselGames.map((entry, index) => {
                  const isSelected = selectedGame?.id === entry.id;
                  const entryTags = entry.tags;
                  const chapterLabel =
                    typeof entry.chapterCount === 'number'
                      ? uiLanguage === 'en' ? `${entry.chapterCount} chapters` : `${entry.chapterCount}개 챕터`
                      : t("챕터 정보 없음");
                  const showcaseStyle = buildLauncherShowcaseStyle(entry.showcase) as CSSProperties | undefined;
                  const offlineState = offlinePacks.states[entry.id];
                  const openable = !offlineState || canOpenGame(offlineState.status, siteReachable);
                  const storedProgress = describeStoredProgressForGame(entry.id, entry.version);
                  return (
                    <article
                      key={`showcase-${entry.id}`}
                      className={`launcher-feature ${isSelected ? 'is-selected' : ''}${entry.legalNotices.length > 0 ? ' has-legal-notices' : ''}`}
                      role="group"
                      aria-roledescription="slide"
                      aria-label={`${index + 1} / ${carouselGames.length}: ${entry.name}`}
                      aria-hidden={!isSelected}
                    >
                      <div className="launcher-feature-media" style={showcaseStyle}>
                        {entry.thumbnail ? (
                          <img
                            src={entry.thumbnail}
                            alt={entry.seo?.imageAlt ?? `${entry.name} 대표 이미지`}
                            loading="eager"
                            decoding="async"
                          />
                        ) : (
                          <div className="launcher-feature-fallback">YAVN</div>
                        )}
                        {carouselGames.length > 1 && <span className="launcher-art-caption" aria-hidden="true">
                          <YavnLogo compact />
                          <span>THE YAVN COLLECTION<br /><b>STORY {String(index + 1).padStart(2, '0')}</b></span>
                        </span>}
                      </div>

                      <div className="launcher-feature-copy">
                        <div className="launcher-feature-content">
                          <p className="launcher-feature-kicker">
                            {entry.showcase?.label ?? 'INTERACTIVE STORY'}
                          </p>
                          <h2 id={`launcher-feature-title-${entry.id}`}>{entry.name}</h2>
                          {entry.tagline && <p className="launcher-feature-tagline">{uiLanguage === 'en' ? entry.taglineEn ?? entry.tagline : entry.tagline}</p>}
                          <p className="launcher-feature-summary">{(uiLanguage === 'en' ? entry.summaryEn ?? entry.summary : entry.summary) ?? DEFAULT_LAUNCHER_SUMMARY}</p>
                          {openable ? (
                            <a className="launcher-command launcher-command-primary launcher-feature-play"
                              href={gameHref(entry.path, entry.languages)}
                              tabIndex={isSelected ? undefined : -1}>
                              {storedProgress.status === 'resume' ? t("이어서 읽기") : t("이야기 시작하기")}<span aria-hidden="true">↗</span>
                            </a>
                          ) : (
                            <span className="launcher-command launcher-command-primary launcher-feature-play is-unavailable" aria-disabled="true">
                              {offlineCopy.unavailable}
                            </span>
                          )}

                          <div className="inspector-tag-row">
                            {entryTags.map((tag) => (
                              <span key={`inspect-${entry.id}-${tag}`}>{launcherTagLabel(tag, entry.tagLabels, uiLanguage)}</span>
                            ))}
                          </div>

                          <p className="launcher-game-languages">{uiLanguage === 'en' ? 'Game language: ' : '지원 언어: '}{entry.languages.length ? entry.languages.map(languageLabel).join(', ') : (uiLanguage === 'en' ? 'Not specified' : '미등록')}</p>
                          <p className="launcher-feature-meta">
                            <span>by {entry.author ?? 'YAVN creator'}</span><span>{chapterLabel}</span>
                            {readLauncherProgress(entry, storedProgress, false).map((label) => <span key={label} className="launcher-progress">{label}</span>)}
                          </p>

                          {offlineState && (
                            <OfflinePackControl
                              state={offlineState}
                              reachable={siteReachable}
                              tabIndex={isSelected ? undefined : -1}
                              onSave={() => void offlinePacks.save(entry.id)}
                              onRemove={() => void offlinePacks.remove(entry.id)}
                            />
                          )}

                          <div className="inspector-actions">
                            <a
                              className="launcher-command launcher-command-source"
                              href={buildGameSourceUrl(repositoryUrl, entry.id)}
                              target="_blank"
                              rel="noreferrer"
                              tabIndex={isSelected ? undefined : -1}
                            >{t("작품 소스 ↗")}</a>
                            <button
                              type="button"
                              className="launcher-command launcher-command-ghost"
                              tabIndex={isSelected ? undefined : -1}
                              onClick={() => void copySelectedGameLink()}
                            >
                              {launcherShareNotice ? t("링크 복사됨") : t("선택 링크 복사")}
                            </button>
                            {entry.version && <span className="launcher-feature-version">v{entry.version}</span>}
                          </div>
                          <p
                            className="launcher-share-status"
                            role={isSelected ? 'status' : undefined}
                            aria-live={isSelected ? 'polite' : 'off'}
                          >
                            {isSelected ? launcherShareNotice : ''}
                          </p>
                          {entry.legalNotices.length > 0 && (
                            <LegalNoticeList
                              notices={entry.legalNotices}
                              className="launcher-feature-legal-notices"
                              linkTabIndex={isSelected ? undefined : -1}
                            />
                          )}
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            </div>

            {carouselGames.length > 1 && <div className="launcher-carousel-controls">
              <button
                type="button"
                className="launcher-carousel-arrow launcher-carousel-arrow-prev"
                aria-label={t("이전 데모")}
                onPointerDown={preserveLauncherControlFocus}
                onClick={() => moveLauncherCarousel(-1)}
                disabled={carouselGames.length < 2}
              >
                <span aria-hidden="true">←</span>
              </button>

              <div className="launcher-carousel-pagination">
                <div className="launcher-carousel-dots" role="group" aria-label={t("데모 선택")}>
                  {carouselGames.map((entry, index) => {
                    const isSelected = selectedGame?.id === entry.id;
                    return (
                      <button
                        key={`carousel-dot-${entry.id}`}
                        type="button"
                        aria-label={`${entry.name} ${t("보기")}`}
                        aria-current={isSelected ? 'true' : undefined}
                        aria-pressed={isSelected}
                        className={isSelected ? 'is-active' : ''}
                        onPointerDown={preserveLauncherControlFocus}
                        onClick={() => moveLauncherCarouselToIndex(index)}
                      />
                    );
                  })}
                </div>
                <span aria-live="polite" aria-atomic="true">
                  <b>{selectedGame?.name}</b>
                  <small>
                    {String(Math.max(1, selectedGameIndex + 1)).padStart(2, '0')}
                    {' / '}
                    {String(Math.max(1, carouselGames.length)).padStart(2, '0')}
                  </small>
                </span>
              </div>

              <button
                type="button"
                className="launcher-carousel-arrow launcher-carousel-arrow-next"
                aria-label={t("다음 데모")}
                onPointerDown={preserveLauncherControlFocus}
                onClick={() => moveLauncherCarousel(1)}
                disabled={carouselGames.length < 2}
              >
                <span aria-hidden="true">→</span>
              </button>
            </div>}
          </section>
        ) : (
          <div
            className={`launcher-diagnostic ${gameListLoading ? 'launcher-diagnostic-loading' : ''}`}
            role={gameListError ? 'alert' : 'status'}
            aria-live={gameListError ? 'assertive' : 'polite'}
          >
            <strong>
              {gameListLoading ? t("이야기를 준비하고 있어요") : gameListError ? t("이야기를 불러오지 못했어요") : t("새로운 이야기를 기다리고 있어요")}
            </strong>
            <p>
              {gameListLoading
                ? t("잠시만 기다려주세요. 곧 첫 장이 열립니다.")
                : gameListError ?? t("등록된 게임이 아직 없습니다.")}
            </p>
            {!gameListLoading && gameListError && (
              <button type="button" onClick={() => void loadGameListManifest()}>{t("다시 불러오기")}</button>
            )}
          </div>
        )}

        {gameList.length > 0 && (
          <>
        {gameList.length > 1 && <section id="launcher-library" className="launcher-library" aria-labelledby="launcher-library-title">
          <div className="launcher-library-heading">
            <div>
              <p className="launcher-eyebrow">02 / THE COLLECTION</p>
              <h2 id="launcher-library-title" tabIndex={-1}>{t("어떤 세계로 떠나볼까요?")}</h2>
              <p className="launcher-section-description">{t("마음에 드는 이야기의 첫 장을 열어보세요.")}</p>
            </div>
            <span className="launcher-library-count" role="status">
              <b>{String(filteredGames.length).padStart(2, '0')}</b> / {String(gameList.length).padStart(2, '0')} STORIES
            </span>
          </div>

          <div className="launcher-library-controls">
            <div className="launcher-search-box">
              <label htmlFor="launcher-search-input">{t("게임 검색")}</label>
              <div className="launcher-search-field">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6.5" /><path d="m16 16 5 5" /></svg>
                <input
                  id="launcher-search-input"
                  type="search"
                  placeholder={uiLanguage === 'en' ? 'Title, genre, author or language' : '제목, 장르, 작가, 언어로 찾기'}
                  value={searchTerm}
                  aria-controls="launcher-game-grid"
                  onChange={(event) => setSearchTerm(event.target.value)}
                  onKeyDown={(event) => {
                    if (event.key === 'Escape' && searchTerm) {
                      event.preventDefault();
                      setSearchTerm('');
                    }
                  }}
                />
                {searchTerm && (
                  <button type="button" aria-label={t("게임 검색어 지우기")} onClick={() => setSearchTerm('')}>
                    ×
                  </button>
                )}
              </div>
            </div>

            <label className="launcher-language-filter">{uiLanguage === 'en' ? 'Game language' : '게임 지원 언어'}
              <select value={activeLanguage} onChange={event => setActiveLanguage(event.target.value)} aria-controls="launcher-game-grid">
                <option value="">{uiLanguage === 'en' ? 'All languages' : '모든 언어'}</option>
                {[...new Set(gameList.flatMap(entry => entry.languages))].sort().map(code => <option key={code} value={code}>{languageLabel(code)}</option>)}
              </select>
            </label>
            <div
              ref={launcherTagFilterRef}
              className="launcher-tag-filter"
              role="group"
              aria-label={t("게임 태그 필터")}
            >
              <button
                type="button"
                className={`launcher-tag-button ${activeTag === ALL_TAG_FILTER ? 'is-active' : ''}`}
                aria-pressed={activeTag === ALL_TAG_FILTER}
                onClick={() => setActiveTag(ALL_TAG_FILTER)}
              >{t("전체")}</button>
              {visibleLauncherTags.map((tag) => (
                <button
                  key={tag}
                  type="button"
                  className={`launcher-tag-button ${activeTag === tag ? 'is-active' : ''}`}
                  aria-pressed={activeTag === tag}
                  onClick={() => setActiveTag(tag)}
                >
                  {launcherTagLabel(tag, launcherTagLabels, uiLanguage)}
                </button>
              ))}
              {allLauncherTags.length > DEFAULT_VISIBLE_LAUNCHER_TAGS && (
                <button
                  type="button"
                  className="launcher-tag-button launcher-tag-toggle"
                  aria-expanded={showAllLauncherTags}
                  onClick={() => {
                    setShowAllLauncherTags((current) => !current);
                    window.requestAnimationFrame(() => {
                      launcherTagFilterRef.current?.scrollTo({
                        left: 0,
                        behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth',
                      });
                    });
                  }}
                >
                  {showAllLauncherTags ? t("태그 접기") : `${uiLanguage === 'en' ? 'More' : '더보기'} +${hiddenLauncherTagCount}`}
                </button>
              )}
            </div>
          </div>

          {filteredGames.length === 0 && (
            <div className="launcher-diagnostic">
              <strong>{t("아직 찾는 이야기가 없네요")}</strong>
              <p>{t("검색 조건과 일치하는 게임이 없습니다.")}</p>
              <button
                type="button"
                onClick={() => {
                  setSearchTerm('');
                  setActiveLanguage('');
                  setActiveTag(ALL_TAG_FILTER);
                }}
              >{t("검색 조건 초기화")}</button>
            </div>
          )}

          {filteredGames.length > 0 && (
            <div id="launcher-game-grid" className="workspace-grid" aria-live="polite">
              {filteredGames.map((entry) => {
                const buildNumber = Math.max(1, gameList.findIndex((gameEntry) => gameEntry.id === entry.id) + 1);
                const chapterLabel =
                  typeof entry.chapterCount === 'number'
                    ? uiLanguage === 'en' ? `${entry.chapterCount} chapters` : `${entry.chapterCount}개 챕터`
                    : t("챕터 정보 없음");
                const offlineState = offlinePacks.states[entry.id];
                const openable = !offlineState || canOpenGame(offlineState.status, siteReachable);
                const savedOffline = offlineState?.status === 'saved' || offlineState?.status === 'outdated';
                const storedProgress = describeStoredProgressForGame(entry.id, entry.version);
                const hasResume = storedProgress.status === 'resume';
                return (
                  <article
                    key={entry.id}
                    className={`workspace-game-card${openable ? '' : ' is-offline-unavailable'}`}
                  >
                    <a
                      className="workspace-game-select"
                      href={openable ? gameHref(entry.path, entry.languages) : undefined}
                      aria-disabled={openable ? undefined : true}
                      aria-label={openable ? `${entry.name} ${hasResume ? t("이어서 읽기") : t("플레이")}` : `${entry.name} · ${offlineCopy.unavailable}`}
                    >
                      <span className="workspace-game-cover">
                        {entry.thumbnail ? (
                          <img src={entry.thumbnail} alt="" loading="lazy" decoding="async" />
                        ) : (
                          <span className="workspace-game-cover-fallback">YAVN</span>
                        )}
                        <span className="workspace-cover-number">{String(buildNumber).padStart(2, '0')}</span>
                        <span className="workspace-cover-play" aria-hidden="true">{hasResume ? `${t("이어서 읽기")} ↗` : t("이야기 시작 ↗")}</span>
                      </span>
                      <span className="workspace-game-body">
                        <span className="workspace-game-category">{entry.tags.slice(0, 2).map((tag) => launcherTagLabel(tag, entry.tagLabels, uiLanguage)).join(' / ') || 'VISUAL NOVEL'}</span>
                        <span className="workspace-game-header">
                          <strong>{entry.name}</strong>
                        </span>
                        {entry.tagline && <span className="workspace-game-tagline">{uiLanguage === 'en' ? entry.taglineEn ?? entry.tagline : entry.tagline}</span>}
                        <span className="workspace-game-summary">{(uiLanguage === 'en' ? entry.summaryEn ?? entry.summary : entry.summary) ?? DEFAULT_LAUNCHER_SUMMARY}</span>
                        {entry.legalNotices.length > 0 && (
                          <span className="workspace-game-legal-badge">{entry.legalNotices[0].title}</span>
                        )}
                        <span className="launcher-game-languages">{uiLanguage === 'en' ? 'Game language: ' : '지원 언어: '}{entry.languages.length ? entry.languages.map(languageLabel).join(', ') : (uiLanguage === 'en' ? 'Not specified' : '미등록')}</span>
                        <span className="workspace-game-meta">
                          {entry.author ?? 'UNKNOWN'} · {chapterLabel}
                          {readLauncherProgress(entry, storedProgress).map((label) => <b key={label} className="launcher-progress">{label}</b>)}
                        </span>
                        {!openable && <span className="workspace-game-offline is-unavailable">{offlineCopy.unavailable}</span>}
                        {openable && savedOffline && <span className="workspace-game-offline">{offlineCopy.saved}</span>}
                      </span>
                      <span className="workspace-game-launch" aria-hidden="true">
                        ↗
                      </span>
                    </a>
                  </article>
                );
              })}
            </div>
          )}
        </section>}
        <section className="launcher-engine-overview" aria-labelledby="launcher-engine-overview-title">
          <div className="launcher-engine-overview-copy">
            <p className="launcher-eyebrow">{gameList.length === 1 ? '02' : '03'} / FOR THE STORYTELLERS</p>
            <h2 id="launcher-engine-overview-title">{t("이번엔 당신의")}<br />{t("이야기를 들려주세요.")}</h2>
            <p>{uiLanguage === 'en' ? 'Make a visual novel or story RPG for the web. Write YAML scenes, dialogue, branching choices and inventory; this is a narrative engine, not a 3D combat editor.' : '웹게임 만들기, 비주얼노벨 제작, 선택형 스토리 RPG 만들기를 시작하세요. YAML로 대사·분기·아이템을 구성하는 이야기 엔진입니다.'}</p>
            <a href={uiLanguage === 'en' ? '/en/create/' : '/create/'}>{uiLanguage === 'en' ? 'How to make a web game →' : '웹게임·RPG 만들기 안내 →'}</a>
            <p className="launcher-creator-lead">{t("코드보다 이야기에 집중하세요.")}</p>
            <p>{t("장면과 대사, 선택과 결말.")}<br />{t("상상 속 이야기를 플레이할 수 있는 작품으로 만드세요.")}</p>
            <div className="launcher-engine-overview-actions">
              <a href={developmentGuideUrl} target="_blank" rel="noreferrer">{t("제작 가이드 시작")}<span aria-hidden="true">↗</span></a>
              <a href={`${repositoryUrl}/blob/main/sample.yaml`} target="_blank" rel="noreferrer">{t("샘플 YAML 보기 ↗")}</a>
            </div>
          </div>
          <div className="launcher-story-sheet" aria-hidden="true">
            <div className="launcher-sheet-heading"><YavnLogo compact /><span>YOUR NEXT STORY</span><span>01 —</span></div>
            <p className="launcher-sheet-chapter">CHAPTER 01</p>
            <p className="launcher-sheet-title">{t("모든 이야기는")}<br />{t("작은 선택에서 시작된다.")}</p>
            <p className="launcher-sheet-line">{t("낯선 편지 한 통이 도착했다.")}<br />{t("봉투에는 아직 쓰지 않은 내 이름이 적혀 있었다.")}</p>
            <div className="launcher-sheet-choices"><span>{t("편지를 열어본다")}<b>↗</b></span><span>{t("보낸 사람을 찾아간다")}<b>↗</b></span></div>
            <div className="launcher-sheet-ending"><span /> THE REST IS YOURS.</div>
          </div>
          <dl className="launcher-engine-capabilities">
            <div><dt>01 / WRITE</dt><dd><strong>{t("이야기를 쓰고")}</strong><span>{t("YAML로 장면과 선택지 구성")}</span></dd></div>
            <div><dt>02 / DIRECT</dt><dd><strong>{t("장면에 숨을 불어넣고")}</strong><span>{t("캐릭터·음악·영상으로 연출")}</span></dd></div>
            <div><dt>03 / PLAY</dt><dd><strong>{t("하나의 세계로 완성")}</strong><span>{t("ZIP을 열어 브라우저에서 플레이")}</span></dd></div>
          </dl>
        </section>
          </>
        )}
      </main>

      <footer className="launcher-footer">
        <div className="launcher-footer-brand">
          <a href={libraryHref()} aria-label={t("YAVN 홈")}><YavnLogo /></a>
          <p>Type your story. Play your novel.<br /><span>{t("당신의 선택이, 하나의 이야기가 되도록.")}</span></p>
        </div>
        <nav aria-label={t("프로젝트 및 법적 고지")}>
          <a href={repositoryUrl} target="_blank" rel="noreferrer">GitHub ↗</a>
          <a href={shareByPrUrl} target="_blank" rel="noreferrer">{t("작품 기여하기 ↗")}</a>
          <a href={thirdPartyNoticesUrl} target="_blank" rel="noreferrer">{t("제3자 고지")}</a>
          <a href={suiteLicenseUrl} target="_blank" rel="noreferrer">{t("SUITE 라이선스")}</a>
        </nav>
        <p className="launcher-footer-colophon">MADE FOR STORIES. OPEN TO EVERYONE.<span>YAVN · VISUAL NOVEL ENGINE</span></p>
      </footer>

      {uploadError && <div className="launcher-error">{uploadError}</div>}
    </div>
  );
}
