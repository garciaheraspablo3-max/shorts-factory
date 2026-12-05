import { z } from 'zod';

export const VideoPersonalitySchema = z.enum([
  'high-energy',
  'gameplay-pro',
  'storytelling',
  'cinematic',
  'clean-viral',
]);

export type VideoPersonality = z.infer<typeof VideoPersonalitySchema>;

export const TransitionTypeSchema = z.enum([
  'none',
  'zoom-in',
  'zoom-out',
  'whip-left',
  'whip-right',
  'whip-up',
  'whip-down',
  'flash',
  'glitch',
  'slide',
  'wipe',
  'fade',
]);

export type TransitionType = z.infer<typeof TransitionTypeSchema>;

export const CameraKeyframeSchema = z.object({
  /** Normalized time within clip: 0.0 to 1.0 */
  at: z.number().min(0).max(1),
  scale: z.number().min(0.5).max(3).default(1),
  x: z.number().default(0),
  y: z.number().default(0),
  rotate: z.number().default(0),
  blur: z.number().min(0).max(20).default(0),
});

export type CameraKeyframe = z.infer<typeof CameraKeyframeSchema>;

export const SpeedRampPointSchema = z.object({
  at: z.number().min(0).max(1),
  rate: z.number().min(0.25).max(4),
});

export type SpeedRampPoint = z.infer<typeof SpeedRampPointSchema>;

export const ClipEffectsSchema = z.object({
  cameraShake: z
    .object({
      intensity: z.number().min(0).max(1),
      frequency: z.number().min(0.1).max(10).default(2.5),
      startAt: z.number().min(0).max(1).default(0),
      endAt: z.number().min(0).max(1).default(1),
    })
    .optional(),
  flashImpact: z
    .object({
      at: z.number().min(0).max(1),
      durationFrames: z.number().int().min(2).max(24).default(8),
      color: z.string().default('#ffffff'),
      intensity: z.number().min(0).max(1).default(0.85),
    })
    .optional(),
  glitch: z
    .object({
      startAt: z.number().min(0).max(1),
      endAt: z.number().min(0).max(1),
      intensity: z.number().min(0).max(1).default(0.6),
    })
    .optional(),
  motionBlur: z.boolean().default(false),
  vignette: z.number().min(0).max(1).default(0.25),
  chromaticAberration: z.number().min(0).max(1).default(0),
  spotlightMask: z
    .object({
      x: z.number().min(0).max(1).default(0.5),
      y: z.number().min(0).max(1).default(0.5),
      radius: z.number().min(0.1).max(1).default(0.45),
      backdropBlur: z.number().min(0).max(20).default(8),
    })
    .optional(),
});

export type ClipEffects = z.infer<typeof ClipEffectsSchema>;

export const ColorGradeSchema = z.object({
  contrast: z.number().min(0.5).max(2).default(1.06),
  saturate: z.number().min(0).max(2).default(1.12),
  brightness: z.number().min(0.5).max(1.5).default(1.0),
});

export type ColorGrade = z.infer<typeof ColorGradeSchema>;

export const FocalRegionSchema = z.enum(['top', 'center', 'bottom']);
export type FocalRegion = z.infer<typeof FocalRegionSchema>;

export const VideoClipSchema = z.object({
  id: z.string(),
  src: z.string(),
  label: z.string().optional(),
  durationFrames: z.number().int().positive(),
  trimStartSec: z.number().min(0).default(0),
  playbackRate: z.number().min(0.25).max(4).default(1),
  speedRamps: z.array(SpeedRampPointSchema).default([]),
  importance: z.enum(['calm', 'normal', 'high', 'peak']).default('normal'),
  focalRegion: FocalRegionSchema.default('center'),
  keyframes: z.array(CameraKeyframeSchema).default([]),
  transitionOut: z
    .object({
      type: TransitionTypeSchema.default('none'),
      durationFrames: z.number().int().min(0).max(30).default(12),
    })
    .default({ type: 'none', durationFrames: 12 }),
  effects: ClipEffectsSchema.prefault({}),
  colorGrade: ColorGradeSchema.prefault({}),
});

export type VideoClip = z.infer<typeof VideoClipSchema>;

export const WordTokenSchema = z.object({
  text: z.string(),
  startMs: z.number().min(0),
  endMs: z.number().min(0),
  importance: z.enum(['normal', 'emphasis', 'impact']).default('normal'),
  color: z.string().optional(),
});

export type WordToken = z.infer<typeof WordTokenSchema>;

export const CaptionStylePresetSchema = z.enum([
  'capcut-bold',
  'neon-pop',
  'beast-impact',
  'clean-minimal',
]);

export type CaptionStylePreset = z.infer<typeof CaptionStylePresetSchema>;

export const CaptionPositionPresetSchema = z.enum([
  'bottom-safe',
  'center-dynamic',
  'top-safe',
]);

export type CaptionPositionPreset = z.infer<typeof CaptionPositionPresetSchema>;

export const CaptionConfigSchema = z.object({
  style: CaptionStylePresetSchema.default('capcut-bold'),
  fontFamily: z.enum(['Montserrat', 'Anton', 'Poppins', 'BebasNeue']).default('Montserrat'),
  highlightColor: z.string().default('#FFE600'),
  impactColor: z.string().default('#FF3B5C'),
  baseColor: z.string().default('#FFFFFF'),
  maxWordsPerPage: z.number().int().min(1).max(6).default(3),
  words: z.array(WordTokenSchema).default([]),
});

export type CaptionConfig = z.infer<typeof CaptionConfigSchema>;

export const SfxTypeSchema = z.enum([
  'whoosh',
  'boom',
  'pop',
  'riser',
  'glitch-hit',
]);

export type SfxType = z.infer<typeof SfxTypeSchema>;

export const SfxCueSchema = z.object({
  id: z.string(),
  type: SfxTypeSchema,
  src: z.string().optional(),
  frame: z.number().int().min(0),
  volume: z.number().min(0).max(1.5).default(0.8),
});

export type SfxCue = z.infer<typeof SfxCueSchema>;

export const AudioConfigSchema = z.object({
  narrationSrc: z.string().optional(),
  narrationVolume: z.number().min(0).max(2).default(1.0),
  musicSrc: z.string().optional(),
  musicVolume: z.number().min(0).max(1).default(0.35),
  duckingAmount: z.number().min(0).max(0.95).default(0.68),
  sfx: z.array(SfxCueSchema).default([]),
});

export type AudioConfig = z.infer<typeof AudioConfigSchema>;

export const OverlayBadgeSchema = z.object({
  id: z.string(),
  text: z.string(),
  subtext: z.string().optional(),
  startFrame: z.number().int().min(0),
  durationFrames: z.number().int().positive(),
  position: z.enum(['top-left', 'top-center', 'bottom-badge']).default('top-center'),
  accentColor: z.string().default('#FFE600'),
});

export type OverlayBadge = z.infer<typeof OverlayBadgeSchema>;

export const ShortProjectSchema = z.object({
  id: z.string(),
  title: z.string(),
  personality: VideoPersonalitySchema.default('high-energy'),
  fps: z.number().int().min(24).max(60).default(60),
  width: z.number().int().default(1080),
  height: z.number().int().default(1920),
  showProgressBar: z.boolean().default(true),
  clips: z.array(VideoClipSchema).min(1),
  captions: CaptionConfigSchema.prefault({}),
  audio: AudioConfigSchema.prefault({}),
  overlays: z.array(OverlayBadgeSchema).default([]),
});

export type ShortProject = z.infer<typeof ShortProjectSchema>;
