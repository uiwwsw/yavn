import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { ChoiceDesk } from './ChoiceDesk';
import { useVNStore } from './store';
import type { ChoiceGateState } from './types';

function render(desk: NonNullable<ChoiceGateState['desk']>, options: ChoiceGateState['options'], locked: number[] = []) {
  return renderToStaticMarkup(createElement(ChoiceDesk, {
    gate: { ...useVNStore.getState().choiceGate, options, lockedOptionIndexes: locked },
    desk, evidence: [], fill: text => text, choose: () => {}, busy: false, refs: { current: [] },
  }));
}

describe('choice desk', () => {
  it.each([['rail', '검표 완료'], ['laundry', '빈 옷걸이']] as const)('keeps cleared %s slots inert and shows the reason for a lock', (kind, status) => {
    const html = render({ kind, title: '기록', notes: ['순서'], slots: ['A', 'B'] },
      [{ text: '두 번째', deskLabel: 'B', lockedText: '시간 부족' }, { text: '돌아가기' }], [0]);
    expect(html).toContain(status);
    expect(html.match(/<button /g)).toHaveLength(2);
    expect(html).toContain('disabled=""');
    expect(html).toContain('시간 부족');
  });

  it('separates the testimony from the ledger and keeps both stamps after questions disappear', () => {
    const html = render({ kind: 'registry', title: '심사', notes: ['홍길동', '오늘', '홍길순', '어제'] },
      [{ text: '통과' }, { text: '반려' }]);
    expect(html).toContain('<td>홍길동</td><td>홍길순</td>');
    expect(html.match(/desk-stamp/g)).toHaveLength(2);
    expect(html).not.toContain('도장 찍기');
  });

  it('hides the observation under the finding title until expanded', () => {
    const html = render({ kind: 'verdict', title: '검안', notes: ['손｜실 한 올'] }, [{ text: '기록' }]);
    expect(html).toContain('<details><summary>손</summary>실 한 올</details>');
  });
});
