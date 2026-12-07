import { describe, expect, it } from 'vitest';
import { detectContentVersionChange, findListedGameVersion, hasNewBuild, readGameIdFromPath, shouldAutoApplyBuild } from './updateCheck';
import { formatRelativeSaveTime, formatSaveChapter, needsOverwriteConfirm, resolveSlotIntent, truncateSaveLine } from './saveMeta';

const current = { build: '0.2.0', commit: 'abc1234', builtAt: '2026-11-13T00:00:00.000Z' };

describe('update detection', () => {
  it('reports a new build only when the deployed version or commit differs', () => {
    expect(hasNewBuild(current, { ...current })).toBe(false);
    expect(hasNewBuild(current, { ...current, builtAt: '2026-11-14T00:00:00.000Z' })).toBe(false);
    expect(hasNewBuild(current, { ...current, commit: 'def5678' })).toBe(true);
    expect(hasNewBuild(current, { ...current, build: '0.3.0' })).toBe(true);
  });

  it('ignores malformed manifests and local dev builds', () => {
    expect(hasNewBuild(current, undefined)).toBe(false);
    expect(hasNewBuild(current, '<!doctype html>')).toBe(false);
    expect(hasNewBuild(current, { build: '0.3.0' })).toBe(false);
    expect(hasNewBuild({ ...current, commit: 'dev' }, { ...current, commit: 'def5678' })).toBe(false);
    expect(hasNewBuild(current, { ...current, commit: 'dev' })).toBe(false);
  });

  it('describes a content version change of the current game', () => {
    expect(detectContentVersionChange('1.0.0', '1.1.0')).toEqual({ from: '1.0.0', to: '1.1.0' });
    expect(detectContentVersionChange('1.0.0', ' 1.0.0 ')).toBeUndefined();
    expect(detectContentVersionChange(undefined, '1.1.0')).toBeUndefined();
    expect(detectContentVersionChange('1.0.0', undefined)).toBeUndefined();
  });

  it('reads the listed version and the game id from the route', () => {
    const manifest = { games: [{ id: 'muwon', version: '1.2.0' }, { id: 'unlisted' }] };
    expect(findListedGameVersion(manifest, 'muwon')).toBe('1.2.0');
    expect(findListedGameVersion(manifest, 'unlisted')).toBeUndefined();
    expect(findListedGameVersion({}, 'muwon')).toBeUndefined();
    expect(readGameIdFromPath('/game-list/8bit-heart/')).toBe('8bit-heart');
    expect(readGameIdFromPath('/')).toBeUndefined();
  });
});

describe('shouldAutoApplyBuild', () => {
  const baseState = { buildReady: true, hidden: false, interacted: false, online: true, busy: false, contentChoicePending: false };
  it('applies when visible and not interacted', () => {
    expect(shouldAutoApplyBuild(baseState)).toBe(true);
  });
  it('applies when hidden and interacted', () => {
    expect(shouldAutoApplyBuild({ ...baseState, hidden: true, interacted: true })).toBe(true);
  });
  it('does not apply when visible and interacted', () => {
    expect(shouldAutoApplyBuild({ ...baseState, interacted: true })).toBe(false);
  });
  it('does not apply when offline', () => {
    expect(shouldAutoApplyBuild({ ...baseState, online: false })).toBe(false);
  });
  it('does not apply when busy', () => {
    expect(shouldAutoApplyBuild({ ...baseState, busy: true })).toBe(false);
  });
  it('does not apply when content choice is pending', () => {
    expect(shouldAutoApplyBuild({ ...baseState, contentChoicePending: true })).toBe(false);
  });
  it('does not apply when buildReady is false', () => {
    expect(shouldAutoApplyBuild({ ...baseState, buildReady: false })).toBe(false);
  });
});

describe('save slot meta', () => {
  const now = Date.parse('2026-11-13T12:00:00.000Z');
  it('formats a relative save time', () => {
    expect(formatRelativeSaveTime('2026-11-13T11:59:40.000Z', now, 'ko')).toBe('방금');
    expect(formatRelativeSaveTime('2026-11-13T11:48:00.000Z', now, 'ko')).toBe('12분 전');
    expect(formatRelativeSaveTime('2026-11-13T09:00:00.000Z', now, 'ko')).toBe('3시간 전');
    expect(formatRelativeSaveTime('2026-11-12T10:00:00.000Z', now, 'ko')).toBe('어제');
    expect(formatRelativeSaveTime('2026-11-09T12:00:00.000Z', now, 'ko')).toBe('4일 전');
    expect(formatRelativeSaveTime(undefined, now, 'ko')).toBe('시각 모름');
  });

  it('truncates the last line and names the chapter', () => {
    expect(truncateSaveLine('  짧은   대사  ')).toBe('짧은 대사');
    expect(truncateSaveLine('가'.repeat(60), 10)).toBe(`${'가'.repeat(9)}…`);
    expect(truncateSaveLine('')).toBeUndefined();
    expect(formatSaveChapter({ exists: true, chapterIndex: 1, chapterTitle: '비 오는 역' }, 'ko')).toBe('2장 · 비 오는 역');
    expect(formatSaveChapter({ exists: true, chapterIndex: 0 }, 'ko')).toBe('1장');
  });

  it('asks before overwriting, deleting or opening an older-version save', () => {
    const empty = { exists: false };
    const filled = { exists: true, savedAt: '2026-11-13T11:00:00.000Z' };
    const old = { ...filled, versionMismatch: true, savedVersion: '1.0.0' };
    expect(needsOverwriteConfirm(empty)).toBe(false);
    expect(needsOverwriteConfirm(filled)).toBe(true);
    expect(resolveSlotIntent('save', 'manual', empty)).toBeUndefined();
    expect(resolveSlotIntent('save', 'manual', filled)).toEqual({ kind: 'overwrite', slot: 'manual' });
    expect(resolveSlotIntent('delete', 'manual2', filled)).toEqual({ kind: 'delete', slot: 'manual2' });
    expect(resolveSlotIntent('delete', 'manual2', empty)).toBeUndefined();
    expect(resolveSlotIntent('load', 'manual3', filled)).toBeUndefined();
    expect(resolveSlotIntent('load', 'auto', old)).toEqual({ kind: 'load-old', slot: 'auto' });
  });
});

describe('one build prompt for version.json and the service worker', () => {
  it('shows the banner for a newer deployment or a waiting worker, keyed so it can be dismissed', async () => {
    const { resolveBuildPrompt } = await import('./updateCheck');
    const remote = { ...current, commit: 'def5678' };
    expect(resolveBuildPrompt({ buildChanged: true, remoteBuild: remote }, false)).toEqual({ show: true, key: '0.2.0+def5678' });
    expect(resolveBuildPrompt({ buildChanged: true, remoteBuild: remote }, true)).toEqual({ show: true, key: '0.2.0+def5678' });
    expect(resolveBuildPrompt({ buildChanged: false }, true)).toEqual({ show: true, key: 'service-worker' });
    expect(resolveBuildPrompt({ buildChanged: false }, false)).toEqual({ show: false });
  });

  it('keeps the previous answer when version.json cannot be reached offline', async () => {
    const { nextUpdateState } = await import('./updateCheck');
    const remote = { ...current, commit: 'def5678' };
    const shown = nextUpdateState({ buildChanged: false }, remote, undefined, current);
    expect(shown).toEqual({ buildChanged: true, remoteBuild: remote, contentChange: undefined });
    expect(nextUpdateState(shown, undefined, undefined, current)).toEqual(shown);
    expect(nextUpdateState({ buildChanged: false }, undefined, undefined, current)).toEqual({ buildChanged: false, contentChange: undefined });
    expect(nextUpdateState(shown, { ...current }, undefined, current)).toEqual({ buildChanged: false, remoteBuild: undefined, contentChange: undefined });
  });

  it('reloads after handing over to the new worker, even when there is none', async () => {
    const { reloadIntoNewBuild } = await import('./updateCheck');
    let reloaded = 0;
    await reloadIntoNewBuild(() => { reloaded += 1; });
    expect(reloaded).toBe(1);
  });

  it('registers the worker only for production builds on secure origins', async () => {
    const { canUseServiceWorker } = await import('./pwa/register');
    expect(canUseServiceWorker({ isProd: true, secure: true, supported: true })).toBe(true);
    expect(canUseServiceWorker({ isProd: false, secure: true, supported: true })).toBe(false);
    expect(canUseServiceWorker({ isProd: true, secure: false, supported: true })).toBe(false);
    expect(canUseServiceWorker({ isProd: true, secure: true, supported: false })).toBe(false);
  });
});
