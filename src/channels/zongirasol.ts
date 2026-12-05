import { ChannelProfileSchema, type ChannelProfile } from './types';

export const ZONGIRASOL_PROFILE: ChannelProfile = ChannelProfileSchema.parse({
  id: 'zongirasol',
  name: 'ZONGIRASOL',
  driveOutputFolder: 'ZONGIRASOL',
  language: 'es',
  topics: ['plants vs zombies', 'pvz', 'zombies', 'girasol', 'humor', 'gaming', 'curiosidades pvz'],
  contentMode: 'gameplay-narrated',
  colors: {
    primary: '#FFFFFF',
    secondary: '#4ADE80', // PvZ vibrant lawn green
    accent: '#FACC15',    // Sunflower bright yellow
    impact: '#FB7185',    // Fun punchy coral/pink
    badgeBg: 'rgba(13, 42, 22, 0.88)',
    progressStart: '#4ADE80',
    progressEnd: '#FACC15',
  },
  typography: {
    fontFamily: 'Anton',
    captionStyle: 'beast-impact',
    maxWordsPerPage: 2,
    uppercase: true,
  },
  narration: {
    enabled: true,
    provider: 'loquendo-es',
    voiceId: 'Jorge',
    voiceStyle: 'humorous-expressive',
    speed: 1.06,
    pitch: 0,
  },
  audio: {
    musicTrack: 'audio/bg-beat.wav',
    musicVolume: 0.36,
    narrationVolume: 1.15,
    duckingAmount: 0.7,
    sfxVolume: 0.9,
    muteOriginalGameplayAudio: false,
  },
  editing: {
    personality: 'high-energy',
    preferredTransitions: ['whip-left', 'zoom-in', 'flash', 'whip-up', 'glitch'],
    cutFrequencySec: 2.2,
    targetDurationSec: 28,
    minDurationSec: 14,
    maxDurationSec: 55,
    zoomIntensity: 0.85,
    allowShake: true,
    allowGlitch: true,
    allowFlash: true,
    showProgressBar: true,
  },
  export: {
    width: 1080,
    height: 1920,
    fps: 60,
    crf: 18,
  },
});
