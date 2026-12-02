import { readFileSync } from 'node:fs';
import { drawnActorWidth, resolveActorHeight } from './characterFit';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import {
  buildImageCharacterRenderKey,
  resolveAutoCharacterPosition,
  resolveLayoutCharacterIds,
  resolveCharacterCameraPanX,
  resolveCharacterFacingScale,
  resolveCharacterFocusPresentation,
  resolveMobileCharacterStageAnchor,
  resolveMobileCharacterCameraPanX,
  resolveCharacterStagePlacement,
  resolveCharacterStageLayout,
  resolveCharacterStageSpacing,
  resolveDialogueVisibleCharacterIds,
} from './characterLayout';

describe('character stage layout', () => {
  it('turns directional art inward while leaving front-facing and solo center art unchanged', () => {
    expect(resolveCharacterFacingScale('left', 'right')).toBe(1);
    expect(resolveCharacterFacingScale('left', 'left')).toBe(-1);
    expect(resolveCharacterFacingScale('right', 'left')).toBe(1);
    expect(resolveCharacterFacingScale('right', 'right')).toBe(-1);
    expect(resolveCharacterFacingScale('front', 'left')).toBe(1);
    expect(resolveCharacterFacingScale('left', 'center')).toBe(1);
    expect(resolveCharacterFacingScale('left', 'center', 'left')).toBe(-1);
    expect(resolveCharacterFacingScale(undefined, 'right')).toBe(1);
  });

  it('places exactly two visible characters in stable left and right halves', () => {
    expect(resolveCharacterStageLayout([
      { id: '란', position: 'left' },
      { id: '아저씨', position: 'right' },
    ])).toEqual({
      mode: 'duo',
      duoSideByPosition: {
        left: 'left',
        right: 'right',
      },
      characterIdByPosition: {
        left: '란',
        right: '아저씨',
      },
    });

    expect(resolveCharacterStageLayout([
      { id: '아저씨', position: 'right' },
      { id: '탐정', position: 'center' },
    ])).toEqual({
      mode: 'duo',
      duoSideByPosition: {
        center: 'left',
        right: 'right',
      },
      characterIdByPosition: {
        center: '탐정',
        right: '아저씨',
      },
    });
  });

  it('uses slot order instead of speaker order so characters never swap sides', () => {
    expect(resolveCharacterStageLayout([
      { id: '탐정', position: 'center' },
      { id: '란', position: 'left' },
    ])).toEqual({
      mode: 'duo',
      duoSideByPosition: {
        left: 'left',
        center: 'right',
      },
      characterIdByPosition: {
        left: '란',
        center: '탐정',
      },
    });
  });

  it('recenters a surviving character instead of leaving a solo actor on a duo edge', () => {
    const duoLayout = resolveCharacterStageLayout([
      { id: '탐정', position: 'center' },
      { id: '아저씨', position: 'right' },
    ]);

    const soloLayout = resolveCharacterStageLayout([
      { id: '아저씨', position: 'right' },
    ], duoLayout);
    expect(soloLayout).toEqual({
      mode: 'default',
      duoSideByPosition: {},
      characterIdByPosition: {
        right: '아저씨',
      },
    });
    expect(resolveCharacterStagePlacement('right', soloLayout)).toEqual({
      anchorX: '50cqw',
      offsetX: '-50%',
    });
  });

  it('does not inherit a duo half when the actor is replaced or changes slots', () => {
    const duoLayout = resolveCharacterStageLayout([
      { id: '탐정', position: 'center' },
      { id: '아저씨', position: 'right' },
    ]);

    expect(resolveCharacterStageLayout([
      { id: '란', position: 'right' },
    ], duoLayout).mode).toBe('default');
    expect(resolveCharacterStageLayout([
      { id: '아저씨', position: 'center' },
    ], duoLayout).mode).toBe('default');
  });

  it('clears the remembered duo placement after the stage becomes empty', () => {
    const duoLayout = resolveCharacterStageLayout([
      { id: '탐정', position: 'center' },
      { id: '아저씨', position: 'right' },
    ]);
    const emptyLayout = resolveCharacterStageLayout([], duoLayout);

    expect(emptyLayout.mode).toBe('default');
    expect(resolveCharacterStageLayout([
      { id: '아저씨', position: 'right' },
    ], emptyLayout).mode).toBe('default');
  });

  it('uses a dedicated trio layout and records the visible solo actor', () => {
    expect(resolveCharacterStageLayout([]).mode).toBe('default');
    expect(resolveCharacterStageLayout([
      { id: '탐정', position: 'center' },
    ])).toMatchObject({
      mode: 'default',
      characterIdByPosition: { center: '탐정' },
    });
    expect(resolveCharacterStageLayout([
      { id: '란', position: 'left' },
      { id: '탐정', position: 'center' },
      { id: '아저씨', position: 'right' },
    ])).toMatchObject({
      mode: 'trio',
      characterIdByPosition: {
        left: '란',
        center: '탐정',
        right: '아저씨',
      },
    });
  });

  it('caps desktop ensemble gaps and lets asset calibration tune the footprint', () => {
    const trio = resolveCharacterStageLayout([
      { id: '아진', position: 'left' },
      { id: '덕만', position: 'center' },
      { id: '월명', position: 'right' },
    ]);

    expect(resolveCharacterStagePlacement('left', trio, 0.9)).toEqual({
      anchorX: 'calc(50cqw - min(22.5cqw, 234px))',
      offsetX: '-50%',
    });
    expect(resolveCharacterStagePlacement('right', trio, 1.15)).toEqual({
      anchorX: 'calc(50cqw + min(28.75cqw, 299px))',
      offsetX: '-50%',
    });
  });

  it('uses one clamped average gap so mixed asset spacing cannot tilt an ensemble', () => {
    expect(resolveCharacterStageSpacing([])).toBe(1);
    expect(resolveCharacterStageSpacing([0.92])).toBe(1);
    expect(resolveCharacterStageSpacing([0.92, 0.98])).toBeCloseTo(0.95);
    expect(resolveCharacterStageSpacing([0.5, 1.5, 1])).toBe(1);
  });

  it('uses a wider capped gap for a desktop duo and centers every solo slot', () => {
    const duo = resolveCharacterStageLayout([
      { id: '덕만', position: 'center' },
      { id: '진평왕', position: 'right' },
    ]);
    expect(resolveCharacterStagePlacement('center', duo)).toEqual({
      anchorX: 'calc(50cqw - min(25cqw, 260px))',
      offsetX: '-50%',
    });
    expect(resolveCharacterStagePlacement('left', resolveCharacterStageLayout([
      { id: '덕만', position: 'left' },
    ]))).toEqual({
      anchorX: '50cqw',
      offsetX: '-50%',
    });
    expect(resolveCharacterStagePlacement('right', resolveCharacterStageLayout([
      { id: '진평왕', position: 'right' },
    ]))).toEqual({
      anchorX: '50cqw',
      offsetX: '-50%',
    });
  });

  it('returns fixed mobile composition anchors and matching camera translations', () => {
    const duo = resolveCharacterStageLayout([
      { id: '덕만', position: 'center' },
      { id: '진평왕', position: 'right' },
    ]);
    const trio = resolveCharacterStageLayout([
      { id: '덕만', position: 'left' },
      { id: '천명', position: 'center' },
      { id: '진평왕', position: 'right' },
    ]);
    expect(resolveMobileCharacterStageAnchor('center', duo)).toBe('25cqw');
    expect(resolveMobileCharacterStageAnchor('right', duo)).toBe('75cqw');
    expect(resolveMobileCharacterStageAnchor('left', trio)).toBe('25cqw');
    expect(resolveMobileCharacterStageAnchor('right', trio)).toBe('75cqw');
    expect(resolveMobileCharacterStageAnchor('left', resolveCharacterStageLayout([
      { id: '덕만', position: 'left' },
    ]))).toBe('50cqw');
    expect(resolveCharacterCameraPanX('center', duo)).toBe('min(25cqw, 260px)');
    expect(resolveCharacterCameraPanX('right', duo)).toBe('calc(0px - min(25cqw, 260px))');
    expect(resolveCharacterCameraPanX('left', trio, 0.9)).toBe('min(22.5cqw, 234px)');
    expect(resolveCharacterCameraPanX('right', trio, 1.15)).toBe('calc(0px - min(28.75cqw, 299px))');
    expect(resolveMobileCharacterCameraPanX('center', duo)).toBe('25cqw');
    expect(resolveMobileCharacterCameraPanX('right', duo)).toBe('-25cqw');
    expect(resolveMobileCharacterCameraPanX('left', resolveCharacterStageLayout([
      { id: '덕만', position: 'left' },
    ]))).toBe('0cqw');
  });

  it('keeps an image character mounted across emotion and position changes', () => {
    expect(buildImageCharacterRenderKey('란')).toBe('character-란');
    expect(buildImageCharacterRenderKey('란')).not.toContain('left');
    expect(buildImageCharacterRenderKey('란')).not.toContain('.webp');
  });

  it('marks camera focus without assigning a visual intensity to listeners', () => {
    expect(resolveCharacterFocusPresentation(true, true)).toEqual({
      depthClass: 'is-camera-focus',
    });
    expect(resolveCharacterFocusPresentation(false, true)).toEqual({
      depthClass: 'is-camera-listener',
    });
    expect(resolveCharacterFocusPresentation(false, false)).toEqual({
      depthClass: 'is-neutral',
    });
  });

  it('keeps the staged ensemble visible until the script explicitly narrows the shot', () => {
    expect(resolveDialogueVisibleCharacterIds(
      ['덕만', '아진', '칠숙'],
      '덕만',
      undefined,
    )).toEqual(['덕만', '아진', '칠숙']);

    expect(resolveDialogueVisibleCharacterIds(
      ['덕만', '아진', '칠숙'],
      '덕만',
      ['아진'],
    )).toEqual(['덕만', '아진']);

    expect(resolveDialogueVisibleCharacterIds(
      ['덕만', '아진', '칠숙'],
      '덕만',
      [],
    )).toEqual(['덕만']);
  });

  it('lets narration establish the full cast or deliberately clear the stage', () => {
    expect(resolveDialogueVisibleCharacterIds(['덕만', '진평왕'], undefined, undefined))
      .toEqual(['덕만', '진평왕']);
    expect(resolveDialogueVisibleCharacterIds(['덕만', '진평왕'], undefined, []))
      .toEqual([]);
  });
});


describe('automatic and fixed compositions', () => {
  it('allocates stable slots without making omitted positions overwrite the centre actor', () => {
    expect(resolveAutoCharacterPosition({}, 'a')).toBe('left');
    const slots = { left: { id: 'a' }, center: { id: 'b' } };
    expect(resolveAutoCharacterPosition(slots, 'b', 'auto')).toBe('center');
    expect(resolveAutoCharacterPosition(slots, 'c')).toBe('right');
    expect(resolveAutoCharacterPosition({ ...slots, right: { id: 'c' } }, 'd')).toBeUndefined();
    expect(resolveAutoCharacterPosition(slots, 'c', 'left')).toBe('left');
  });

  it('reflows 3→2→1 and retains the final composition through an empty exit', () => {
    const cast = [{ id: 'a', position: 'left' as const }, { id: 'b', position: 'center' as const }, { id: 'c', position: 'right' as const }];
    const pair = resolveLayoutCharacterIds(['a', 'b', 'c'], ['a', 'b'], ['a', 'b', 'c']);
    const layout = resolveCharacterStageLayout(cast.filter(actor => pair.includes(actor.id)));
    expect(resolveMobileCharacterStageAnchor('left', layout)).toBe('25cqw');
    expect(resolveMobileCharacterStageAnchor('center', layout)).toBe('75cqw');
    const solo = resolveLayoutCharacterIds(pair, ['a'], ['a', 'b', 'c']);
    expect(resolveCharacterStagePlacement('left', resolveCharacterStageLayout([cast[0]])).anchorX).toBe('50cqw');
    expect(resolveLayoutCharacterIds(solo, [], ['a', 'b', 'c'])).toEqual(['a']);
    expect(resolveLayoutCharacterIds(solo, [], [])).toEqual([]);
  });

  it('holds the cast for a single narrowed line and re-forms if it persists', () => {
    const staged = ['a', 'b'];
    const held = resolveLayoutCharacterIds(['a', 'b'], ['a'], staged, ['a', 'b']);
    expect(held).toEqual(['a', 'b']);
    expect(resolveLayoutCharacterIds(held, ['a', 'b'], staged, ['a'])).toEqual(['a', 'b']);
    expect(resolveLayoutCharacterIds(held, ['a'], staged, ['a'])).toEqual(['a']);
    expect(resolveLayoutCharacterIds(['a', 'b'], ['a'], ['a'], ['a', 'b'])).toEqual(['a']);
  });

  it('preserves literal left/centre slots and directed camera targets only when fixed is explicit', () => {
    const layout = resolveCharacterStageLayout([{ id: 'a', position: 'left' }, { id: 'b', position: 'center' }], undefined, 'fixed');
    expect(resolveMobileCharacterStageAnchor('left', layout)).toBe('25cqw');
    expect(resolveMobileCharacterStageAnchor('center', layout)).toBe('50cqw');
    const solo = resolveCharacterStageLayout([{ id: 'a', position: 'left' }], undefined, 'fixed');
    expect(resolveCharacterStagePlacement('left', solo).anchorX).toBe('25cqw');
    expect(resolveCharacterCameraPanX('left', solo)).toBe('25cqw');
    expect(resolveMobileCharacterCameraPanX('left', solo)).toBe('25cqw');
  });

  it('uses the same portrait spacing for mobile placement and camera centring', () => {
    const layout = resolveCharacterStageLayout([{ id: 'a', position: 'left' }, { id: 'b', position: 'right' }]);
    expect(resolveMobileCharacterStageAnchor('left', layout, 0.8)).toBe('calc(50cqw - 20cqw)');
    expect(resolveMobileCharacterCameraPanX('left', layout, 0.8)).toBe('calc(50cqw - calc(50cqw - 20cqw))');
  });
});

describe('phone framing uses bounded actor slots', () => {
  const styles = readFileSync(fileURLToPath(new URL('./styles.css', import.meta.url)), 'utf8');

  it('bounds the actor height by its slot, which is what the width is derived from', () => {
    // Capping the wrapper's max-width did nothing: the portrait is absolutely positioned with
    // max-width: none and is zoomed again by the crop transform, so it overflowed anyway.
    expect(styles).toMatch(
      /@media \(max-width: 768px\)[\s\S]*?--char-actor-slot: min\(\s*calc\(2 \* min\(var\(--char-anchor-x\), 100cqw - var\(--char-anchor-x\)\)\),\s*calc\(100cqw \/ var\(--char-cast-size, 1\)\)\s*\);/,
    );
    expect(styles).toMatch(
      /--char-actor-width-budget: calc\(\s*var\(--char-actor-slot\)\s*\* var\(--character-visible-fraction, 1\) \/ var\(--character-source-ratio, 1\)\s*\/ var\(--stage-camera-render-scale, 1\) \* var\(--char-slot-width-scale, 1\)\s*\);/,
    );
    expect(styles).toContain('.char-layer.char-layout-trio .char { --char-cast-size: 3; }');
    // Both placements, because a game that never sets `placement` still lays out at the bottom.
    expect(styles).toContain('--char-image-height: min(52cqh, var(--char-actor-width-budget));');
    expect(styles).toMatch(
      /--char-image-height: min\(var\(--prompt-character-stage-height\), var\(--char-actor-width-budget\)\);/,
    );
    expect(styles).toContain('object-fit: contain');
  });

  it('keeps a phone two-shot inside the screen at the base slot width', () => {
    // The numbers the engine actually produced for 360 at 375px: 800x1000 art, cropBottom 0.3,
    // a duo anchored a quarter in from each edge. The left actor used to be drawn from -235 to
    // 313 and vanished behind the right one.
    const stageWidth = 375;
    // With company on stage a phone no longer zooms, so the shot scale is 1 here.
    const art = { sourceRatio: 0.8, visibleFraction: 0.7, cameraScale: 1 };
    const stageHeight = 488;

    const spans = [0.25, 0.75].map((fraction) => {
      const anchorX = stageWidth * fraction;
      const height = resolveActorHeight({ stageHeight, anchorX, stageWidth, castSize: 2, ...art });
      const width = drawnActorWidth({ height, ...art });
      return { left: anchorX - width / 2, right: anchorX + width / 2 };
    });

    expect(spans[0].left).toBeGreaterThanOrEqual(0);
    expect(spans[1].right).toBeLessThanOrEqual(stageWidth);
    expect(spans[0].right).toBeLessThanOrEqual(spans[1].left);
  });

  it('does not hand a trio centre the whole stage', () => {
    // Twice the distance to the nearest edge is the full width for a centred anchor, so the
    // middle of three used to be drawn across both of the others and hide them.
    const art = { sourceRatio: 0.8, visibleFraction: 0.7, cameraScale: 1 };
    const centre = resolveActorHeight({
      stageHeight: 488, anchorX: 187.5, stageWidth: 375, castSize: 3, ...art,
    });
    const outer = resolveActorHeight({
      stageHeight: 488, anchorX: 93.75, stageWidth: 375, castSize: 3, ...art,
    });

    expect(drawnActorWidth({ height: centre, ...art })).toBeCloseTo(125, 5);
    expect(centre).toBe(outer);
  });

  it('gives a centred solo actor the whole width rather than the whole height', () => {
    // Drawn at the free stage height it would be 558px wide on a 375px screen, so it loses
    // height here too — but it ends up filling the screen exactly instead of running past it.
    const art = { sourceRatio: 0.8, visibleFraction: 0.7, cameraScale: 1 };
    const height = resolveActorHeight({ stageHeight: 488, anchorX: 187.5, stageWidth: 375, ...art });

    expect(drawnActorWidth({ height, ...art })).toBeCloseTo(375, 5);
    expect(height).toBeLessThan(488);
  });

});
