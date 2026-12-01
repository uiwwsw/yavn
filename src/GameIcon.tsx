import type { CSSProperties } from 'react';

const paths = {
  log: 'M5 3h12a2 2 0 0 1 2 2v16H7a2 2 0 0 1-2-2V3Zm0 14h14M9 7h6M9 11h6',
  bag: 'M5 8h14l1 12H4L5 8Zm4 0V6a3 3 0 0 1 6 0v2M9 12v1m6-1v1',
  menu: 'M4 6h16M4 12h16M4 18h16M9 4v4m6 2v4m-6 2v4',
  close: 'm6 6 12 12M18 6 6 18',
  play: 'm8 5 11 7-11 7V5Z',
  skip: 'm5 6 7 6-7 6V6Zm7 0 7 6-7 6V6Z',
  pause: 'M8 5v14M16 5v14',
  eye: 'M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7Zm7 0a3 3 0 1 0 6 0 3 3 0 0 0-6 0',
  arrow: 'M4 12h15m-6-6 6 6-6 6',
  bookmark: 'M6 3h12v18l-6-4-6 4V3Z',
  map: 'M9 4 3 6v14l6-2 6 2 6-2V4l-6 2-6-2Zm0 0v14m6-12v14',
  prev: 'm15 5-7 7 7 7',
  next: 'm9 5 7 7-7 7',
  lock: 'M7 11V8a5 5 0 0 1 10 0v3M6 11h12v9H6z',
  image: 'M4 5h16v14H4V5Zm0 10 4.5-4.5 4 4 2.5-2.5L20 17M15 9.5h.01',
  meter: 'M4 19V11m5.3 8V5m5.4 14v-9M20 19v-5',
} as const;

export function GameIcon({ name, className = '', style }: { name: keyof typeof paths; className?: string; style?: CSSProperties }) {
  return <svg className={`game-icon ${className}`} style={style} width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false"><path d={paths[name]} /></svg>;
}
