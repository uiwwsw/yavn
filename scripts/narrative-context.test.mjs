import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { expect, it } from 'vitest';

const cli = fileURLToPath(new URL('./narrative-context.mjs', import.meta.url));
const run = (...args) => execFileSync(process.execPath, [cli, ...args], { encoding: 'utf8' });

it('keeps the published relationship chart in sync with every story', () => {
  expect(run('--graph')).toBe(readFileSync(new URL('../docs/narrative/relationships.ko.md', import.meta.url), 'utf8'));
});

it('keeps questions optional in the single-chapter story', () => {
  const scene = ['--game', 'samdocheon', '--scene', '0/a3_deny'];
  const unknown = JSON.parse(run(...scene));
  expect(unknown.chapter.beat).toBe('기승전결');
  expect(unknown.branchFacts[0].status).toBe('unknown');
  expect(JSON.parse(run(...scene, '--vars', '{"a3_d":true}')).branchFacts[0].status).toBe('applies');
});

it('shows the separated knock cues and the intervening decision in reading order', () => {
  const text = run('--game', 'makcha', '--read');
  const hold = text.slice(text.indexOf('[4/hold]'), text.indexOf('[4/tap]'));
  expect(hold).toMatch(/door_pair[\s\S]*"key":"again"[\s\S]*\[4\/third\][\s\S]*door_last/);
  expect(hold).not.toContain('door_signal');
});
