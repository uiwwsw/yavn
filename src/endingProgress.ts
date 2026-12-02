// Endings found per game, kept in this browser so the library card can count them.

export const ENDING_PROGRESS_STORAGE_PREFIX = 'vn-ending-progress:';

export function parseEndingProgress(raw: string | null): string[] {
  if (!raw) {
    return [];
  }
  try {
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) {
      return [];
    }
    return Array.from(new Set(parsed.filter((entry): entry is string => typeof entry === 'string' && entry.length > 0)));
  } catch {
    return [];
  }
}
