import { z } from 'zod';
import { UI_TEMPLATE_IDS } from './uiTemplates';
import { CHARACTER_MOTION_IDS, MAX_MOTION_REPEAT } from './characterEmotes';
import { MAX_PHONE_UNREAD } from './phoneThread';

export const routeVarValueSchema = z.union([z.boolean(), z.number(), z.string()]);
export const stateSetMapSchema = z.record(routeVarValueSchema);
export const stateAddMapSchema = z.record(z.number());

export const dialogueDeliverySchema = z.enum([
  'neutral',
  'calm',
  'nervous',
  'angry',
  'whisper',
  'shout',
  'sad',
  'deduction',
]);
/** A photo or clip on a message line: the path alone, or the path with its details. */
export const phoneMediaSchema = z.union([
  z.string().trim().min(1),
  z.object({
    src: z.string().trim().min(1),
    kind: z.enum(['image', 'video']).optional(),
    alt: z.string().trim().min(1).max(160).optional(),
  }).strict(),
]);

/** A message's unread count: `true` for the one person on the other end, or a group's count. */
export const phoneUnreadSchema = z.union([
  z.boolean(),
  z.number().int().nonnegative().max(MAX_PHONE_UNREAD),
]);

export const dialogueChannelSchema = z.enum(['dialogue', 'narration', 'record', 'system', 'thought', 'action', 'message', 'card']);

export const characterMotionSchema = z.enum(CHARACTER_MOTION_IDS);

export const cameraShotSchema = z.enum(['wide', 'medium', 'close', 'reaction']);
export const cameraTransitionSchema = z.enum(['cut', 'push', 'pan']);
export const cameraDirectiveSchema = z.union([
  cameraShotSchema.transform((shot) => ({ shot })),
  z
    .object({
      shot: cameraShotSchema,
      target: z.string().min(1).optional(),
      transition: cameraTransitionSchema.optional(),
      duration: z.number().int().nonnegative().max(3000).optional(),
    })
    .strict(),
]);

export const conditionSchema: z.ZodType = z.lazy(() =>
  z.union([
    z.object({
      var: z.string().min(1),
      op: z.enum(['eq', 'ne', 'gt', 'gte', 'lt', 'lte', 'in']),
      value: z.union([routeVarValueSchema, z.array(routeVarValueSchema).min(1)]),
    }),
    z.object({ all: z.array(conditionSchema).min(1) }),
    z.object({ any: z.array(conditionSchema).min(1) }),
    z.object({ not: conditionSchema }),
  ]),
);

const screenEffectNameSchema = z
  .string()
  .trim()
  .min(1)
  .max(64)
  .regex(/^[A-Za-z][A-Za-z0-9_-]*$/, 'effect name must be a CSS-safe identifier');

const promptHeightSchema = z.number().int().min(120).max(600);

const inputRouteSchema = z.object({
  equals: z.string().min(1),
  set: stateSetMapSchema.optional(),
  add: stateAddMapSchema.optional(),
  goto: z.string().min(1).optional(),
});

const inputActionSchema = z.object({
  prompt: z.string().min(1),
  char: z.string().min(1).optional(),
  with: z.array(z.string().min(1)).optional(),
  framing: z.string().min(1).optional(),
  camera: cameraDirectiveSchema.optional(),
  promptHeight: promptHeightSchema.optional(),
  correct: z.string().min(1).optional(),
  errors: z.array(z.string().min(1)).min(1).optional(),
  saveAs: z.string().min(1).optional(),
  routes: z.array(inputRouteSchema).optional(),
  maxLength: z.number().int().min(1).max(40).optional(),
  defaultValue: z.string().trim().min(1).max(40).optional(),
  motion: characterMotionSchema.optional(),
}).refine((input) => input.correct !== undefined || input.saveAs !== undefined, {
  message: 'input.saveAs is required when input.correct is omitted (free text input)',
});

const gameOverSchema = z
  .object({
    title: z.string().min(1).optional(),
    message: z.string().min(1).optional(),
    recoverToChoice: z.string().min(1).optional(),
  })
  .strict();

const scenePointSchema = z.object({ x: z.number().min(0).max(100), y: z.number().min(0).max(100) }).strict();

const choiceOptionSchema = z
  .object({
    text: z.string().min(1),
    saveText: z.string().min(1).optional(),
    deskLabel: z.string().trim().min(1).optional(),
    deskDetail: z.string().trim().min(1).optional(),
    at: scenePointSchema.optional(),
    when: conditionSchema.optional(),
    requires: conditionSchema.optional(),
    lockedText: z.string().trim().min(1).max(60).optional(),
    set: stateSetMapSchema.optional(),
    add: stateAddMapSchema.optional(),
    goto: z.string().min(1).optional(),
    gameOver: gameOverSchema.optional(),
    forgiveOnce: z.boolean().optional(),
    forgiveMessage: z.string().min(1).optional(),
    reveal: z.array(z.string().trim().min(1).max(200)).min(1).max(6).optional(),
    mood: screenEffectNameSchema.optional(),
  })
  .refine((option) => !(option.goto && option.gameOver), {
    message: 'choice option cannot declare both goto and gameOver',
  })
  .refine((option) => {
    // If `requires` is present, `lockedText` must also be present
    if (option.requires && !option.lockedText) {
      return false;
    }
    // If `lockedText` is present, `requires` must also be present
    if (option.lockedText && !option.requires) {
      return false;
    }
    return true;
  }, {
    message: 'choice option requires both requires and lockedText when either is present',
  });

const stickerLengthSchema = z.union([z.number(), z.string().min(1)]);
const stickerEnterEffectSchema = z.enum([
  'none',
  'fadeIn',
  'wipeLeft',
  'scaleIn',
  'popIn',
  'slideUp',
  'slideDown',
  'slideLeft',
  'slideRight',
  'wipeCenterX',
  'wipeCenterY',
  'blurIn',
  'rotateIn',
]);
const characterEnterEffectSchema = stickerEnterEffectSchema;
export const characterMoveStyleSchema = z.enum(['approach', 'lunge', 'retreat', 'flinch', 'exit', 'reset']);
const characterEnterSchema = z.union([
  characterEnterEffectSchema,
  z
    .object({
      effect: characterEnterEffectSchema.optional(),
      layout: z.enum(['cut', 'push']).optional(),
      duration: z.number().int().nonnegative().max(3000).optional(),
      easing: z.string().trim().min(1).max(64).optional(),
      delay: z.number().int().nonnegative().max(5000).optional(),
    })
    .strict(),
]);
const stickerLeaveEffectSchema = z.enum(['none', 'fadeOut', 'wipeLeft', 'wipeRight']);
const stickerEnterSchema = z.union([
  stickerEnterEffectSchema,
  z.object({
    effect: stickerEnterEffectSchema.optional(),
    easing: z.string().min(1).max(64).optional(),
    delay: z.number().int().nonnegative().max(5000).optional(),
  }),
]);
const stickerLeaveSchema = z.union([
  stickerLeaveEffectSchema,
  z.object({
    effect: stickerLeaveEffectSchema.optional(),
    easing: z.string().min(1).max(64).optional(),
    delay: z.number().int().nonnegative().max(5000).optional(),
  }),
]);


const placeTextSchema = z.string().trim().min(1).max(60);
const sceneLabelOptionsSchema = z.union([z.boolean(), z.object({
  name: z.union([placeTextSchema, z.literal(false)]).optional(),
  time: z.union([placeTextSchema, z.literal(false)]).optional(),
}).strict()]);
const backgroundLabelsSchema = z.record(z.union([
  placeTextSchema, z.literal(false),
  z.object({ name: placeTextSchema.optional(), time: placeTextSchema.optional() }).strict(),
]));

const backgroundFocusXSchema = z.record(z.number().min(0).max(100)).optional();

const actionBodySchema = z.union([
  z.object({ bg: z.union([z.string().min(1), z.object({
    id: z.string().min(1),
    transition: z.enum(['dissolve', 'fade', 'wipeLeft', 'wipeRight', 'cut']).optional(),
    duration: z.number().int().min(0).max(5000).optional(),
    wait: z.boolean().optional(),
    place: placeTextSchema.optional(),
    label: sceneLabelOptionsSchema.optional(),
    keepCast: z.boolean().optional(),
  }).strict()]) }),
  z.object({ attack: z.object({
    attacker: z.string().min(1),
    image: z.string().min(1).optional(),
    target: z.string().min(1).optional(),
    from: z.enum(['left', 'center', 'right']).optional(),
    style: z.enum(['slash', 'strike', 'shot']).optional(),
    strength: z.enum(['light', 'heavy']).optional(),
    anticipation: z.number().int().min(100).max(3000).optional(),
    impact: z.number().int().min(80).max(500).optional(),
    recovery: z.number().int().min(100).max(3000).optional(),
    approachSound: z.string().min(1).optional(),
    sound: z.string().min(1).optional(),
    caption: z.string().min(1).max(160).optional(),
  }).strict() }),
  z.object({
    sticker: z.object({
      id: z.string().min(1),
      image: z.string().min(1),
      x: stickerLengthSchema.optional(),
      y: stickerLengthSchema.optional(),
      width: stickerLengthSchema.optional(),
      height: stickerLengthSchema.optional(),
      anchorX: z.enum(['left', 'center', 'right']).optional(),
      anchorY: z.enum(['top', 'center', 'bottom']).optional(),
      rotate: z.number().optional(),
      opacity: z.number().min(0).max(1).optional(),
      zIndex: z.number().int().optional(),
      enter: stickerEnterSchema.optional(),
      inputLockMs: z.number().int().nonnegative().max(60000).optional(),
    }),
  }),
  z.object({
    clearSticker: z.union([
      z.string().min(1),
      z.object({
        id: z.string().min(1),
        leave: stickerLeaveSchema.optional(),
      }),
    ]),
  }),
  z.object({ music: z.string().nullable() }),
  z.object({ sound: z.string() }),
  z.object({ camera: cameraDirectiveSchema }),
  z.object({
    video: z.object({
      src: z.string().min(1),
      holdToSkipMs: z.number().int().positive().max(5000).optional(),
    }),
  }),
  z.object({
    input: inputActionSchema.transform((input) => ({
      prompt: input.prompt,
      char: input.char,
      with: input.with,
      framing: input.framing,
      camera: input.camera,
      promptHeight: input.promptHeight,
      correct: input.correct,
      errors: input.errors && input.errors.length > 0
        ? input.errors
        : [input.correct === undefined ? '값을 입력해 주세요.' : '정답이 아닙니다.'],
      saveAs: input.saveAs,
      routes: input.routes ?? [],
      maxLength: input.maxLength,
      defaultValue: input.defaultValue,
      motion: input.motion,
    })),
  }),
  z.object({ set: stateSetMapSchema }),
  z.object({ add: stateAddMapSchema }),
  z.object({ get: z.string().min(1) }),
  z.object({ use: z.string().min(1) }),
  z.object({
    choice: z
      .object({
        key: z.string().min(1).optional(),
        presentation: z.enum(['dialogue', 'explore', 'approach']).optional(),
        investigation: z.object({
          width: z.number().positive(),
          height: z.number().positive(),
          image: z.string().trim().min(1).optional(),
        }).optional(),
        clicks: z.number().int().min(2).max(7).optional(),
        evidence: z.union([z.string().min(1), z.array(z.string().min(1)).min(1)]).optional(),
        mood: screenEffectNameSchema.optional(),
        prompt: z.string().min(1),
        char: z.string().min(1).optional(),
        with: z.array(z.string().min(1)).optional(),
        framing: z.string().min(1).optional(),
        camera: cameraDirectiveSchema.optional(),
        promptHeight: promptHeightSchema.optional(),
        forgiveOnceDefault: z.boolean().optional(),
        forgiveMessage: z.string().min(1).optional(),
        timeoutMs: z.number().int().min(1000).max(60000).optional(),
        timeoutOptionIndex: z.number().int().nonnegative().optional(),
        motion: characterMotionSchema.optional(),
        options: z.array(choiceOptionSchema).min(1),
        desk: z.object({
          kind: z.enum(['rail', 'verdict', 'laundry', 'registry']),
          title: z.string().min(1),
          notes: z.array(z.string().min(1)).min(1),
          clock: z.string().trim().min(1).optional(),
          slots: z.array(z.string().trim().min(1)).max(12).optional(),
        }).optional(),
      })
      .superRefine((choice, ctx) => {
        const spatial = choice.presentation === 'explore' || choice.presentation === 'approach';
        if (choice.desk && (spatial || choice.timeoutMs !== undefined)) {
          ctx.addIssue({ code: z.ZodIssueCode.custom, path: ['desk'], message: 'Desk choices require untimed dialogue' });
        }
        if (choice.desk?.kind === 'registry' && (choice.desk.notes.length !== 4 || choice.options.length < 2)) {
          ctx.addIssue({ code: z.ZodIssueCode.custom, path: ['desk'], message: 'Registry needs four fields and two stamp options' });
        }
        if (choice.investigation && !spatial) {
          ctx.addIssue({ code: z.ZodIssueCode.custom, path: ['investigation'], message: 'Image coordinates require presentation: explore or approach' });
        }
        if (!spatial && choice.options.some(option => option.at)) {
          ctx.addIssue({ code: z.ZodIssueCode.custom, path: ['presentation'], message: 'Positioned options require presentation: explore or approach' });
        }
        if (spatial && !choice.options.some(option => option.at)) {
          ctx.addIssue({ code: z.ZodIssueCode.custom, path: ['options'], message: 'Exploration requires at least one positioned option' });
        }
        if (choice.presentation !== 'approach' && choice.options.some(option => option.reveal)) {
          ctx.addIssue({ code: z.ZodIssueCode.custom, path: ['presentation'], message: 'option.reveal requires presentation: approach' });
        }
        if (choice.presentation === 'approach' && !choice.clicks && !choice.options.some(option => option.reveal)) {
          ctx.addIssue({ code: z.ZodIssueCode.custom, path: ['options'], message: 'Approaching needs at least one option with reveal steps' });
        }
        if (choice.clicks !== undefined) {
          if (choice.presentation !== 'approach') {
            ctx.addIssue({ code: z.ZodIssueCode.custom, path: ['clicks'], message: 'clicks requires presentation: approach' });
          }
          if (choice.timeoutMs !== undefined) {
            ctx.addIssue({ code: z.ZodIssueCode.custom, path: ['timeoutMs'], message: 'Timed choices cannot require consecutive clicks' });
          }
        }
        choice.options.forEach((option, index) => {
          if (option.reveal && !option.at) {
            ctx.addIssue({ code: z.ZodIssueCode.custom, path: ['options', index, 'at'], message: 'Reveal steps require a positioned target' });
          }
          if (choice.clicks !== undefined && (option.reveal?.length ?? 0) >= choice.clicks) {
            ctx.addIssue({ code: z.ZodIssueCode.custom, path: ['options', index, 'reveal'], message: 'Leave the last click for committing the option' });
          }
          if (choice.clicks !== undefined && option.at && (option.forgiveOnce ?? choice.forgiveOnceDefault)) {
            ctx.addIssue({ code: z.ZodIssueCode.custom, path: ['options', index, 'forgiveOnce'], message: 'Consecutive clicks already provide a confirmation step' });
          }
        });
        if (
          choice.timeoutOptionIndex !== undefined &&
          choice.timeoutOptionIndex >= choice.options.length
        ) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            path: ['timeoutOptionIndex'],
            message: `timeoutOptionIndex must be between 0 and ${choice.options.length - 1}`,
          });
        }
      }),
  }),
  z.object({
    branch: z.object({
      cases: z
        .array(
          z.object({
            when: conditionSchema,
            goto: z.string().min(1),
          }),
        )
        .min(1),
      default: z.string().min(1).optional(),
    }),
  }),
  z.object({ ending: z.string().min(1) }),
  z.object({ gameOver: gameOverSchema }),
  z.object({ wait: z.number().nonnegative() }),
  z.object({
    move: z.object({
      id: z.string().min(1),
      style: characterMoveStyleSchema.optional(),
      toward: z.string().min(1).optional(),
      wait: z.boolean().optional(),
    }).strict(),
  }).strict(),
  z.object({
    emote: z.object({
      id: z.string().min(1),
      motion: characterMotionSchema,
      repeat: z.number().int().min(1).max(MAX_MOTION_REPEAT).optional(),
      wait: z.boolean().optional(),
    }).strict(),
  }).strict(),
  z.object({ place: z.union([
    placeTextSchema,
    z.object({ text: placeTextSchema, presentation: z.literal('center') }).strict(),
  ]) }).strict(),
  z.object({
    effect: z.union([
      screenEffectNameSchema,
      z
        .object({
          name: screenEffectNameSchema,
          wait: z.boolean().optional(),
        })
        .strict(),
    ]),
  }),
  z.object({
    mood: z.union([
      z.literal('off'),
      z
        .object({
          tone: screenEffectNameSchema,
          level: z.number().int().min(1).max(3).optional(),
          tremor: z.boolean().optional(),
        })
        .strict(),
    ]),
  }),
  z.object({ goto: z.string() }),
  z.object({
    char: z.object({
      id: z.string(),
      position: z.enum(['auto', 'left', 'center', 'right']).optional(),
      emotion: z.string().optional(),
      framing: z.string().min(1).optional(),
      enter: characterEnterSchema.optional(),
    }),
  }),
  z.object({
    say: z.object({
      char: z.string().optional(),
      speakerName: z.string().trim().min(1).max(80).optional(),
      with: z.array(z.string().min(1)).optional(),
      framing: z.string().min(1).optional(),
      camera: cameraDirectiveSchema.optional(),
      channel: dialogueChannelSchema.optional(),
      continueLabel: z.string().trim().min(1).max(60).optional(),
      at: scenePointSchema.optional(),
      when: conditionSchema.optional(),
      sound: z.string().trim().min(1).optional(),
      voice: z.string().trim().min(1).optional(),
      text: z.string().optional(),
      delivery: dialogueDeliverySchema.optional(),
      promptHeight: promptHeightSchema.optional(),
      wait: z.number().int().nonnegative().max(60000).optional(),
      unskippable: z.boolean().optional(),
      side: z.enum(['me', 'them']).optional(),
      thread: z.string().trim().min(1).max(60).optional(),
      media: phoneMediaSchema.optional(),
      unread: phoneUnreadSchema.optional(),
      erase: z.boolean().optional(),
      autoAdvance: z.number().int().positive().max(60000).optional(),
      motion: characterMotionSchema.optional(),
    }).refine(say => !(say.continueLabel && say.autoAdvance), {
      message: 'An explicit player action cannot auto-advance',
      path: ['continueLabel'],
    }).refine(say => !say.at || Boolean(say.continueLabel), {
      message: 'A positioned action requires continueLabel',
      path: ['at'],
    }).refine(say => say.text !== undefined || say.media !== undefined, {
      message: 'a say needs text, unless it sends media',
      path: ['text'],
    }).refine(say => say.thread === undefined || say.channel === 'message', {
      message: 'thread applies to message lines',
      path: ['thread'],
    }).refine(say => say.unread === undefined || say.channel === 'message', {
      message: 'unread applies to message lines',
      path: ['unread'],
    }),
  }),
]);

export const actionSchema = z
  .record(z.unknown())
  .superRefine((action, ctx) => {
    const keys = Object.keys(action);
    if (keys.length !== 1) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: `each action must declare exactly one action key (received: ${keys.join(', ') || 'none'})`,
      });
    }
    // Name the bad motion instead of the union's generic "Invalid input".
    const key = keys[0];
    const body = action[key];
    if (keys.length === 1 && ['emote', 'say', 'choice', 'input'].includes(key) && body && typeof body === 'object') {
      const motion = (body as Record<string, unknown>).motion;
      if ((motion !== undefined || key === 'emote') && !(CHARACTER_MOTION_IDS as readonly unknown[]).includes(motion)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: [key, 'motion'],
          message: `unknown motion '${String(motion)}' (use one of: ${CHARACTER_MOTION_IDS.join(', ')})`,
        });
      }
    }
  })
  .pipe(actionBodySchema);

export const authorContactSchema = z.union([
  z.string(),
  z.object({
    label: z.string().optional(),
    value: z.string(),
    href: z.string().optional(),
  }),
]);

export const authorObjectSchema = z.object({
  name: z.string().optional(),
  contacts: z.array(authorContactSchema).optional(),
});

export const endingDefinitionSchema = z.object({
  title: z.string().min(1),
  message: z.string().optional(),
  epilogue: z.string().optional(),
  background: z.string().min(1).optional(),
  music: z.string().min(1).optional(),
  tone: z.enum(['hopeful', 'tragic', 'mystery']).optional(),
});

export const endingRuleSchema = z.object({
  when: conditionSchema,
  ending: z.string().min(1),
});

const startButtonPositionSchema = z.enum(['auto', 'bottom-center', 'bottom-left', 'bottom-right', 'center']);
const uiTemplateSchema = z.enum(UI_TEMPLATE_IDS);
const uiConfigSchema = z
  .object({
    template: uiTemplateSchema,
    promptHeight: promptHeightSchema.optional(),
    messagePortrait: z.string().trim().min(1).optional(),
  })
  .strict();

const seoConfigSchema = z
  .object({
    description: z.string().min(1).optional(),
    keywords: z.array(z.string().min(1)).optional(),
    image: z.string().min(1).optional(),
    imageAlt: z.string().min(1).optional(),
  })
  .strict()
  .transform((value) => {
    const normalizeOptionalText = (raw?: string): string | undefined => {
      const trimmed = raw?.trim();
      return trimmed ? trimmed : undefined;
    };
    const normalizedKeywords = value.keywords
      ? Array.from(
          new Set(
            value.keywords
              .map((entry) => entry.trim())
              .filter((entry) => entry.length > 0),
          ),
        )
      : undefined;
    return {
      description: normalizeOptionalText(value.description),
      keywords: normalizedKeywords && normalizedKeywords.length > 0 ? normalizedKeywords : undefined,
      image: normalizeOptionalText(value.image),
      imageAlt: normalizeOptionalText(value.imageAlt),
    };
  });

const legalNoticeLinkSchema = z
  .object({
    label: z.string().trim().min(1).max(80),
    href: z
      .string()
      .trim()
      .url()
      .max(2048)
      .refine((value) => /^https?:\/\//i.test(value), 'legal notice links must use http or https'),
  })
  .strict();

const legalNoticeSchema = z
  .object({
    id: z.string().trim().min(1).max(64).regex(/^[A-Za-z0-9][A-Za-z0-9._-]*$/),
    title: z.string().trim().min(1).max(120),
    text: z.string().trim().min(1).max(2000),
    copyright: z.string().trim().min(1).max(240).optional(),
    links: z.array(legalNoticeLinkSchema).max(8).optional(),
  })
  .strict();

const legalNoticesSchema = z
  .array(legalNoticeSchema)
  .max(12)
  .superRefine((notices, ctx) => {
    const ids = new Set<string>();
    for (const [index, notice] of notices.entries()) {
      if (ids.has(notice.id)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: [index, 'id'],
          message: `duplicate legal notice id '${notice.id}'`,
        });
      }
      ids.add(notice.id);
    }
  });

const startScenePlacementSchema = z.object({
  x: z.number().min(-50).max(150).optional(),
  y: z.number().min(-50).max(150).optional(),
  width: z.number().min(1).max(250).optional(),
  height: z.number().min(1).max(250).optional(),
  opacity: z.number().min(0).max(1).optional(),
}).strict();

const startSceneSchema = z.object({
  layout: z.enum(['split', 'centered']).default('split'),
  motion: z.enum(['none', 'drift', 'push']).default('drift'),
  duration: z.number().min(8000).max(90000).default(24000),
  parallax: z.number().min(0).max(30).default(12),
  particles: z.enum(['none', 'dust', 'embers', 'rain', 'snow', 'fireflies']).default('dust'),
  intensity: z.number().min(0).max(1).default(0.55),
  fog: z.boolean().default(true),
  light: z.enum(['none', 'breathe', 'lightning']).default('breathe'),
  accent: z.string().regex(/^#(?:[0-9a-f]{3}|[0-9a-f]{6})$/i).optional(),
  video: z.string().trim().min(1).optional(),
  layers: z.array(z.object({
    image: z.string().trim().min(1),
    x: z.number().min(-50).max(150).default(50),
    y: z.number().min(-50).max(150).default(50),
    width: z.number().min(1).max(250).default(100),
    height: z.number().min(1).max(250).default(100),
    depth: z.number().min(0).max(3).default(1),
    opacity: z.number().min(0).max(1).default(1),
    fit: z.enum(['contain', 'cover']).default('contain'),
    blend: z.enum(['normal', 'screen', 'multiply']).default('normal'),
    motion: z.enum(['none', 'float', 'sway']).default('none'),
    mobile: startScenePlacementSchema.optional(),
  }).strict()).max(6).default([]),
  transition: z.object({
    type: z.enum(['fade', 'iris', 'curtain']).default('fade'),
    duration: z.number().min(200).max(2400).default(1000),
  }).strict().default({}),
}).strict();

const startScreenSchema = z
  .object({
    enabled: z.boolean().optional(),
    image: z.string().min(1).optional(),
    imagePosition: z.string().min(1).max(80).optional(),
    mobileImagePosition: z.string().min(1).max(80).optional(),
    music: z.string().min(1).optional(),
    showTitle: z.boolean().optional(),
    titleColor: z.string().min(1).max(80).optional(),
    eyebrow: z.string().trim().min(1).max(120).optional(),
    subtitle: z.string().trim().min(1).max(300).optional(),
    // One line that says what kind of story this is, shown large under the title.
    tagline: z.string().trim().min(1).max(60).optional(),
    // Who the player is, shown with an optional portrait before the story starts.
    lead: z.object({
      label: z.string().trim().min(1).max(60),
      image: z.string().trim().min(1).optional(),
    }).strict().optional(),
    scene: startSceneSchema.optional(),
    startButtonText: z.string().min(1).optional(),
    buttonPosition: startButtonPositionSchema.optional(),
  })
  .strict()
  .transform((value) => {
    const normalizeOptionalText = (raw?: string): string | undefined => {
      const trimmed = raw?.trim();
      return trimmed ? trimmed : undefined;
    };
    return {
      enabled: value.enabled ?? true,
      image: normalizeOptionalText(value.image),
      imagePosition: normalizeOptionalText(value.imagePosition),
      mobileImagePosition: normalizeOptionalText(value.mobileImagePosition),
      music: normalizeOptionalText(value.music),
      showTitle: value.showTitle ?? true,
      titleColor: normalizeOptionalText(value.titleColor),
      eyebrow: value.eyebrow,
      subtitle: value.subtitle,
      tagline: value.tagline,
      lead: value.lead,
      scene: value.scene,
      startButtonText: value.startButtonText?.trim() || '시작하기',
      buttonPosition: value.buttonPosition ?? 'auto',
    };
  });

const endingScreenSchema = z
  .object({
    image: z.string().min(1).optional(),
  })
  .strict()
  .transform((value) => {
    const trimmed = value.image?.trim();
    return {
      image: trimmed ? trimmed : undefined,
    };
  });

const characterFramingPresetSchema = z
  .object({
    cropBottom: z.number().min(0).max(0.65).optional(),
    scale: z.number().min(0.5).max(3),
    x: z.number().min(-100).max(100).optional(),
    y: z.number().min(-100).max(100).optional(),
  })
  .strict();

const characterCalibrationSchema = z
  .object({
    scale: z.number().min(0.5).max(2).optional(),
    x: z.number().min(-30).max(30).optional(),
    y: z.number().min(-30).max(30).optional(),
    spacing: z.number().min(0.75).max(1.25).optional(),
  })
  .strict();

const characterAssetsSchema = z.record(
  z
    .object({
      base: z.string(),
      avatar: z.string().trim().min(1).optional(),
      emotions: z.record(z.string()).optional(),
      facing: z.enum(['left', 'right', 'front']).optional(),
      placement: z.enum(['stage-bottom', 'prompt-top', 'offstage']).optional(),
      defaultDelivery: dialogueDeliverySchema.optional(),
      defaultFraming: z.string().min(1).optional(),
      framings: z.record(characterFramingPresetSchema).optional(),
      calibration: characterCalibrationSchema.optional(),
      name: z.string().trim().min(1).max(40).optional(),
      emotionMotions: z.record(characterMotionSchema).optional(),
    })
    .strict(),
);

const inventoryItemSchema = z
  .object({
    name: z.string().min(1),
    description: z.string().min(1).optional(),
    image: z.string().min(1).optional(),
    category: z.string().min(1).optional(),
    order: z.number().int().nonnegative().optional(),
  })
  .strict()
  .transform((value) => {
    const normalizeOptionalText = (raw?: string): string | undefined => {
      const trimmed = raw?.trim();
      return trimmed ? trimmed : undefined;
    };
    return {
      name: value.name.trim(),
      description: normalizeOptionalText(value.description),
      image: normalizeOptionalText(value.image),
      category: normalizeOptionalText(value.category),
      order: value.order,
    };
  });

const fullAssetsSchema = z.object({
  backgrounds: z.record(z.string()),
  backgroundLabels: backgroundLabelsSchema.optional(),
  backgroundFocusX: backgroundFocusXSchema,
  characters: characterAssetsSchema,
  music: z.record(z.string()),
  /** Titles for the gallery's music list; keys are music ids. */
  musicLabels: z.record(z.string().trim().min(1).max(60)).optional(),
  sfx: z.record(z.string()),
});

export const layerAssetsSchema = z
  .object({
    backgrounds: z.record(z.string()).optional(),
    backgroundLabels: backgroundLabelsSchema.optional(),
    backgroundFocusX: backgroundFocusXSchema,
    characters: characterAssetsSchema.optional(),
    music: z.record(z.string()).optional(),
    musicLabels: z.record(z.string().trim().min(1).max(60)).optional(),
    sfx: z.record(z.string()).optional(),
  })
  .strict();

export const layerStateSchema = z.record(routeVarValueSchema);
export const layerInventorySchema = z.record(inventoryItemSchema);
export const runtimeStateSchema = z.object({
  defaults: z.record(routeVarValueSchema),
});
export const runtimeInventorySchema = z.object({
  defaults: z.record(inventoryItemSchema),
});

const povSchema = z.string().trim().min(1).max(120).optional();

/**
 * A number the player can watch: how much someone trusts the protagonist, how many lights are
 * left. It names a numeric state variable; the menu shows its value and the stage shows changes.
 */
export const meterSchema = z
  .object({
    name: z.string().trim().min(1).max(40),
    /** Character whose portrait stands beside the meter. */
    char: z.string().min(1).optional(),
    min: z.number().int().optional(),
    max: z.number().int(),
    /** Shown beside the meter, e.g. what it opens later. */
    note: z.string().trim().min(1).max(120).optional(),
  })
  .strict()
  .refine((meter) => meter.max > (meter.min ?? 0), { message: 'meter.max must be greater than min', path: ['max'] });

export const configSchema = z
  .object({
    title: z.string().min(1),
    author: z.union([z.string(), authorObjectSchema]).optional(),
    version: z.string().optional(),
    pov: povSchema,
    seo: seoConfigSchema.optional(),
    legalNotices: legalNoticesSchema.optional(),
    textSpeed: z.number().positive(),
    autoSave: z.boolean().optional(),
    clickToInstant: z.boolean(),
    sceneLabels: z.union([z.boolean(), z.literal('intro')]).optional(),
    textUnit: z.enum(['grapheme', 'word']).optional(),
    /** How many numbered chapter files the game ships; stated so the loader never probes past the end. */
    chapters: z.number().int().positive().optional(),
    endings: z.record(endingDefinitionSchema).optional(),
    endingRules: z.array(endingRuleSchema).optional(),
    defaultEnding: z.string().min(1).optional(),
    startScreen: startScreenSchema.optional(),
    endingScreen: endingScreenSchema.optional(),
    ui: uiConfigSchema.optional(),
    meters: z.record(meterSchema).optional(),
  })
  .strict();

export const baseLayerSchema = z
  .object({
    assets: layerAssetsSchema.optional(),
    state: layerStateSchema.optional(),
    inventory: layerInventorySchema.optional(),
  })
  .strict();

export const chapterSchema = z
  .object({
    assets: layerAssetsSchema.optional(),
    state: layerStateSchema.optional(),
    inventory: layerInventorySchema.optional(),
    chapterTitle: z.string().trim().min(1).max(100).optional(),
    pov: povSchema,
    script: z.array(z.object({ scene: z.string() })).min(1),
    scenes: z.record(
      z.object({
        title: z.string().trim().min(1).max(120).optional(),
        pov: povSchema,
        time: placeTextSchema.optional(),
        layout: z.enum(['auto', 'fixed']).optional(),
        actions: z.array(actionSchema),
      }),
    ),
  })
  .strict();

export const gameSchema = z.object({
  meta: z.object({
    title: z.string(),
    author: z.union([z.string(), authorObjectSchema]).optional(),
    version: z.string().optional(),
    seo: seoConfigSchema.optional(),
    legalNotices: legalNoticesSchema.optional(),
  }),
  settings: z.object({
    textSpeed: z.number().positive(),
    autoSave: z.boolean().optional(),
    clickToInstant: z.boolean(),
    sceneLabels: z.union([z.boolean(), z.literal('intro')]).optional(),
    textUnit: z.enum(['grapheme', 'word']).optional(),
  }),
  assets: fullAssetsSchema,
  state: runtimeStateSchema.optional(),
  inventory: runtimeInventorySchema.optional(),
  meters: z.record(meterSchema).optional(),
  endings: z.record(endingDefinitionSchema).optional(),
  endingRules: z.array(endingRuleSchema).optional(),
  defaultEnding: z.string().min(1).optional(),
  startScreen: startScreenSchema.optional(),
  endingScreen: endingScreenSchema.optional(),
  ui: uiConfigSchema.optional(),
  chapterTitle: z.string().trim().min(1).max(100).optional(),
  pov: povSchema,
  script: z.array(z.object({ scene: z.string() })).min(1),
  scenes: z.record(
    z.object({
      title: z.string().trim().min(1).max(120).optional(),
      pov: povSchema,
      time: placeTextSchema.optional(),
      layout: z.enum(['auto', 'fixed']).optional(),
      actions: z.array(actionSchema),
    }),
  ),
});
