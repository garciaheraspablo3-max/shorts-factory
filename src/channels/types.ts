import { z } from 'zod';
import {
  CaptionStylePresetSchema,
  TransitionTypeSchema,
  VideoPersonalitySchema,
} from '../types/timeline';

export const ChannelIdSchema = z.enum([
  'zongirasol',
  'gta-vi-curiosities',
  'gta-comparisons',
  'gta-comparisons-voice',
  'void-of-curiosity',
]);

export type ChannelId = z.infer<typeof ChannelIdSchema>;

export const ChannelProfileSchema = z.object({
  id: ChannelIdSchema,
  name: z.string(),
  driveOutputFolder: z.string(),
  language: z.enum(['es', 'en']),
  topics: z.array(z.string()).min(1),
  contentMode: z.enum([
    'gameplay-narrated',
    'curiosities-narrated',
    'comparison-silent',
    'comparison-voiced',
  ]),
  colors: z.object({
    primary: z.string(),
    secondary: z.string(),
    accent: z.string(),
    impact: z.string(),
    badgeBg: z.string(),
    progressStart: z.string(),
    progressEnd: z.string(),
  }),
  typography: z.object({
    fontFamily: z.enum(['Montserrat', 'Anton', 'Poppins', 'BebasNeue']),
    captionStyle: CaptionStylePresetSchema,
    maxWordsPerPage: z.number().int().min(1).max(6),
    uppercase: z.boolean().default(true),
  }),
  narration: z.object({
    enabled: z.boolean(),
    provider: z.enum(['none', 'loquendo-es', 'elevenlabs', 'openai-tts', 'edge-tts', 'local-synth']),
    voiceId: z.string(),
    voiceStyle: z.string(),
    speed: z.number().min(0.7).max(1.4).default(1.0),
    pitch: z.number().min(-6).max(6).default(0),
  }),
  audio: z.object({
    musicTrack: z.string(),
    musicVolume: z.number().min(0).max(1),
    narrationVolume: z.number().min(0).max(2),
    duckingAmount: z.number().min(0).max(0.95),
    sfxVolume: z.number().min(0).max(1.5),
    muteOriginalGameplayAudio: z.boolean().default(false),
  }),
  editing: z.object({
    personality: VideoPersonalitySchema,
    preferredTransitions: z.array(TransitionTypeSchema).min(1),
    cutFrequencySec: z.number().min(1).max(12),
    targetDurationSec: z.number().min(10).max(60),
    minDurationSec: z.number().min(6).max(45),
    maxDurationSec: z.number().min(15).max(90),
    zoomIntensity: z.number().min(0).max(1),
    allowShake: z.boolean(),
    allowGlitch: z.boolean(),
    allowFlash: z.boolean(),
    showProgressBar: z.boolean().default(true),
  }),
  export: z.object({
    width: z.number().int().default(1080),
    height: z.number().int().default(1920),
    fps: z.number().int().default(60),
    crf: z.number().int().min(14).max(28).default(18),
  }),
});

export type ChannelProfile = z.infer<typeof ChannelProfileSchema>;
