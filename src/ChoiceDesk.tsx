import { useState, type MutableRefObject } from 'react';
import type { ChoiceGateState } from './types';
import './choiceDesk.css';

type Props = {
  evidence: Array<{ owned: boolean; name: string; description?: string; imageUrl?: string }>;
  gate: ChoiceGateState;
  desk: NonNullable<ChoiceGateState['desk']>;
  fill: (value: string) => string;
  choose: (index: number) => void;
  refs: MutableRefObject<Array<HTMLButtonElement | null>>;
  previous?: number;
  busy: boolean;
};

const revealReview = (node: HTMLDivElement | null) => node?.scrollIntoView({ block: "nearest" });

const verbs = { rail: '경로 확정', registry: '도장 찍기', verdict: '기록 제출', laundry: '결정하기' };

export function ChoiceDesk({ evidence, gate, desk, fill, choose, refs, previous, busy }: Props) {
  // A restored choice can share the same key, but must never inherit a pending action.
  const [pending, setPending] = useState<{ options: ChoiceGateState['options']; index: number }>();
  const { options, lockedOptionIndexes } = gate;
  const selected = pending?.options === options ? pending.index : -1;
  const item = options[selected];
  const { kind } = desk;
  const notes = desk.notes.map(fill);
  const record = kind === 'verdict' && item
    ? evidence.find(entry => entry.owned && entry.name === fill(item.text))
    : undefined;
  const registry = kind === 'registry';
  const stampStart = options.length - 2;
  const slots = desk.slots ?? [];
  const visible = options.map((option, index) => ({ option, index }));
  // Keep the route and rack in the author's order as visited destinations disappear.
  const cells = [
    ...slots.map(label => visible.find(({ option }) => option.deskLabel === label) ?? { label }),
    ...visible.filter(({ option }) => !option.deskLabel || !slots.includes(option.deskLabel)),
  ];
  const confirm = () => {
    if (!item || busy || lockedOptionIndexes.includes(selected)) return;
    setPending(undefined);
    choose(selected);
  };
  return (
    <section className="choice-desk" data-kind={kind} aria-label={fill(desk.title)}>
      <header>{fill(desk.title)}</header>
      {registry ? (
        <table>
          <thead><tr><th>대조</th><th>명부</th><th>진술</th></tr></thead>
          <tbody>
            <tr><th>이름</th><td>{notes[0]}</td><td>{notes[2]}</td></tr>
            <tr><th>사망일</th><td>{notes[1]}</td><td>{notes[3]}</td></tr>
          </tbody>
        </table>
      ) : (
        <div className="desk-notes">{notes.map((note, i) =>
          kind === 'verdict' && note.includes('｜') ? <details key={i}><summary>{note.split('｜')[0]}</summary>
            {note.slice(note.indexOf('｜') + 1)}</details>
            : <span key={i}>{note}</span>)}</div>
      )}
      <div className="desk-items">
        {cells.map(cell => {
          if ('label' in cell) return (
            <span key={cell.label} className="desk-item desk-empty">
              {cell.label}<small>{kind === 'rail' ? '검표 완료' : '빈 옷걸이'}</small>
            </span>
          );
          const { option, index: i } = cell;
          const locked = lockedOptionIndexes.includes(i);
          const ask = registry && i < stampStart;
          const stamp = registry && !ask;
          const text = fill(option.text);
          const label = option.deskLabel ? fill(option.deskLabel) : text;
          return (
            <button type="button" key={i} ref={el => { refs.current[i] = el; }}
              className={stamp ? 'desk-stamp' : 'desk-item'}
              disabled={busy || locked} aria-pressed={ask ? undefined : selected === i}
              aria-label={[label, label !== text && text, locked && option.lockedText, previous === i && '원인 선택'].filter(Boolean).join(' · ')}
              onClick={() => ask ? choose(i) : setPending({ options, index: i })}>
              {kind === 'laundry' && option.deskLabel && (
                <svg aria-hidden="true" viewBox="0 0 56 24" width="46" height="20" fill="none" stroke="currentColor" strokeWidth="1.8">
                  <path d="M24 5a4 4 0 1 1 5 4l-1 2L4 20q-2 2 2 2h44q4 0 2-2l-24-9"/>
                </svg>
              )}
              {label}
              {locked && <small>{option.lockedText}</small>}
              {previous === i && <small>원인 선택</small>}
              {(option.forgiveOnce ?? gate.forgiveOnceDefault) && !gate.forgivenOptionIndexes.includes(i) && <small>1회 유예</small>}
            </button>
          );
        })}
      </div>
      {item && (
        <div className="desk-review" key={selected} aria-live="polite"
          ref={revealReview}>
          {record?.imageUrl && <img width="52" height="62" src={record.imageUrl} alt="" />}
          <div>{fill(item.text)}{record?.description && <small>{fill(record.description)}</small>}{item.deskDetail && <small>{fill(item.deskDetail)}</small>}</div>
          <button type="button" disabled={busy} onClick={confirm}>{verbs[kind]}</button>
        </div>
      )}
    </section>
  );
}
