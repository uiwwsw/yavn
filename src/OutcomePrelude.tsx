import { useEffect, useRef } from 'react';
import type { KeyboardEvent, ReactNode } from 'react';
import { ResourceImage } from './ResourceImage';

export function trapOutcomeFocus(event: KeyboardEvent<HTMLElement>): void {
  if (event.key !== 'Tab') return;
  const controls = Array.from(event.currentTarget.querySelectorAll<HTMLElement>(
    'button:not(:disabled), a[href], [tabindex="0"]',
  ));
  const first = controls[0];
  const last = controls[controls.length - 1];
  if ((event.shiftKey && document.activeElement === first) || (!event.shiftKey && document.activeElement === last)) {
    event.preventDefault();
    (event.shiftKey ? last : first)?.focus();
  }
}

type Props = {
  kind: 'ending' | 'gameOver';
  title: string;
  message: string;
  epilogue?: string;
  background?: string;
  focusX?: number;
  tone?: 'hopeful' | 'tragic' | 'mystery';
  onContinue: () => void;
  /** Overrides the primary button label (game over: return to the causing choice). */
  continueLabel?: string;
  continueDetail?: string;
  continueDisabled?: boolean;
  footnote?: string;
  /** Extra actions under the primary button. */
  secondary?: ReactNode;
};

/** The final scene stays underneath this reveal; reading pace belongs to the player. */
export function OutcomePrelude({ kind, title, message, epilogue, background, focusX, tone, onContinue, continueLabel, continueDetail, continueDisabled, footnote, secondary }: Props) {
  const buttonRef = useRef<HTMLButtonElement>(null);
  useEffect(() => { buttonRef.current?.focus({ preventScroll: true }); }, []);
  return (
    <section className="outcome-prelude" data-kind={kind} data-tone={tone ?? (kind === 'gameOver' ? 'tragic' : 'hopeful')}
      role="dialog" aria-modal="true" aria-labelledby="outcome-title" aria-describedby="outcome-message"
      onKeyDown={trapOutcomeFocus}
      onClick={(event) => event.stopPropagation()}>
      {background && <ResourceImage className="outcome-background" src={background} alt="" aria-hidden="true"
        style={focusX === undefined ? undefined : { objectPosition: `${focusX}% 50%` }} />}
      <div className="outcome-shade" aria-hidden="true" />
      <div className="outcome-content">
        <div className="outcome-rule" aria-hidden="true"><i /></div>
        <p className="outcome-kicker">{kind === 'gameOver' ? '여기서 멈춘 이야기' : '당신이 도착한 이야기'}</p>
        <h2 id="outcome-title">{title}</h2>
        <p id="outcome-message" className="outcome-message">{message}</p>
        {epilogue && <p className="outcome-epilogue">{epilogue}</p>}
        <button type="button" className="outcome-continue" ref={buttonRef} onClick={onContinue} disabled={continueDisabled}>
          <span>{continueLabel ?? '이야기 지도 펼치기'}</span>
          {continueDetail && <small className="vs-outcome-detail">{continueDetail}</small>}
        </button>
        {secondary && <div className="vs-outcome-actions">{secondary}</div>}
        <p className="outcome-footnote">{footnote ?? (kind === 'gameOver' ? '지나온 선택에서 이야기를 다시 이어갈 수 있습니다.' : '이야기가 끝났습니다. 지도에서 다시 선택할 장면을 고를 수 있습니다.')}</p>
      </div>
    </section>
  );
}
