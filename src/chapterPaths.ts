// Chapter path keys, shared by the loader and save storage. Pure string helpers.

export function normalizeAssetKey(path: string): string {
  const normalized = path.replace(/\\/g, '/').replace(/^(\.\/|\/)+/, '');
  try {
    return decodeURIComponent(normalized);
  } catch {
    return normalized;
  }
}

export function collapsePathDots(path: string): string {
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

export function normalizeChapterPathKey(rawPath: string): string {
  const normalized = collapsePathDots(rawPath.replace(/^(\.\/|\/)+/, ''));
  return `./${normalized}`;
}

export function normalizeGotoChapterTarget(rawTarget: string): string | undefined {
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
