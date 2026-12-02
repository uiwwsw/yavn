// Page title, description, Open Graph and JSON-LD, rewritten as the page moves between library, start screen and game.
import { uiLanguage } from './uiLanguage';

export const DEFAULT_SEO_TITLE = uiLanguage === 'en' ? 'YAVN — Visual Novel & Story RPG Game Maker' : '야븐 YAVN — 비주얼노벨·스토리 RPG 게임 만들기';

export const DEFAULT_SEO_DESCRIPTION =
  uiLanguage === 'en' ? 'Make browser visual novels and choice-driven story RPGs with YAML scenes, dialogue, branching choices, inventory and Live2D. Play free web game demos.' : '야븐으로 비주얼노벨·선택형 스토리 RPG 웹게임을 만들어 보세요. YAML 장면·대사·분기·아이템·Live2D로 게임 만들기부터 브라우저 데모 플레이까지 지원합니다.';

export const DEFAULT_SEO_KEYWORDS = [
  'RPG 만들기', '게임 만들기', '웹게임 만들기', '비주얼노벨 만들기', 'RPG game maker', 'make a game', 'web game maker', 'visual novel maker',
  '야븐엔진',
  '야븐 엔진',
  '야븐',
  'YAVN',
  '비주얼노벨 게임',
  '대사게임',
  'YAML 게임엔진',
  'typing novel engine',
  'visual novel engine',
  'dialogue game',
  'YouTube 게임 에셋',
  '유튜브 영상 씬',
  '유튜브 배경음악',
  'Live2D 엔진',
  'Live2D 비주얼노벨',
];

export const DEFAULT_SEO_IMAGE = 'https://yavn.vercel.app/favicon.svg';

export const DEFAULT_SEO_IMAGE_ALT = 'YAVN (야븐) 로고';

export const DEFAULT_CANONICAL_URL = `https://yavn.vercel.app/${uiLanguage === 'en' ? 'en/' : ''}`;

export const DYNAMIC_JSON_LD_SCRIPT_ID = 'yavn-dynamic-jsonld';

export function mergeUniqueTextList(...values: string[][]): string[] {
  const merged: string[] = [];
  for (const value of values) {
    for (const entry of value) {
      if (!entry || merged.includes(entry)) {
        continue;
      }
      merged.push(entry);
    }
  }
  return merged;
}

export function setMetaTagByName(name: string, content: string): void {
  const element = document.head.querySelector<HTMLMetaElement>(`meta[name="${name}"]`);
  if (element) {
    element.setAttribute('content', content);
  }
}

export function setMetaTagByProperty(property: string, content: string): void {
  const element = document.head.querySelector<HTMLMetaElement>(`meta[property="${property}"]`);
  if (element) {
    element.setAttribute('content', content);
  }
}

export function setCanonicalUrl(url: string): void {
  const canonical = document.head.querySelector<HTMLLinkElement>('link[rel="canonical"]');
  if (canonical) {
    canonical.setAttribute('href', url);
  }
}

export function setDynamicJsonLd(value?: Record<string, unknown>): void {
  const existing = document.getElementById(DYNAMIC_JSON_LD_SCRIPT_ID);
  if (!value) {
    existing?.remove();
    return;
  }

  const script =
    existing instanceof HTMLScriptElement
      ? existing
      : (() => {
          const created = document.createElement('script');
          created.type = 'application/ld+json';
          created.id = DYNAMIC_JSON_LD_SCRIPT_ID;
          document.head.appendChild(created);
          return created;
        })();

  script.text = JSON.stringify(value);
}

export function resolveAbsoluteSeoUrl(rawPath: string | undefined, baseUrl: string = window.location.origin): string | undefined {
  if (!rawPath) {
    return undefined;
  }
  try {
    return new URL(rawPath, baseUrl).toString();
  } catch {
    return undefined;
  }
}

export function applySeoMetadata(input: {
  title: string;
  description: string;
  keywords: string[];
  canonicalUrl: string;
  imageUrl: string;
  imageAlt: string;
  jsonLd?: Record<string, unknown>;
}): void {
  document.title = input.title;
  setMetaTagByName('description', input.description);
  setMetaTagByName('keywords', input.keywords.join(', '));
  setMetaTagByProperty('og:title', input.title);
  setMetaTagByProperty('og:description', input.description);
  setMetaTagByProperty('og:url', input.canonicalUrl);
  setMetaTagByProperty('og:image', input.imageUrl);
  setMetaTagByProperty('og:image:alt', input.imageAlt);
  setMetaTagByName('twitter:title', input.title);
  setMetaTagByName('twitter:description', input.description);
  setMetaTagByName('twitter:image', input.imageUrl);
  setMetaTagByName('twitter:image:alt', input.imageAlt);
  setCanonicalUrl(input.canonicalUrl);
  setDynamicJsonLd(input.jsonLd);
}
