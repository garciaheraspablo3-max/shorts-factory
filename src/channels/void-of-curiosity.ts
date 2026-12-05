import { ChannelProfileSchema, type ChannelProfile } from './types';

export const VOID_OF_CURIOSITY_PROFILE: ChannelProfile = ChannelProfileSchema.parse({
  id: 'void-of-curiosity',
  name: 'VOID OF CURIOSITY',
  driveOutputFolder: 'VOID OF CURIOSITY',
  language: 'en',
  topics: ['f1', 'cars', 'technology', 'science', 'sports', 'gaming', 'curiosity', 'engineering'],
  contentMode: 'curiosities-narrated',
  colors: {
    primary: '#FFFFFF',
    secondary: '#38BDF8', // Electric blue
    accent: '#A855F7',    // Premium purple
    impact: '#38BDF8',
    badgeBg: 'rgba(7, 7, 17, 0.92)',
    progressStart: '#A855F7',
    progressEnd: '#38BDF8',
  },
  typography: {
    fontFamily: 'Poppins',
    captionStyle: 'capcut-bold',
    maxWordsPerPage: 3,
    uppercase: false,
  },
  narration: {
    enabled: true,
    provider: 'elevenlabs',
    voiceId: 'en-US-Documentary-Pro',
    voiceStyle: 'curious-premium',
    speed: 1.0,
    pitch: 0,
  },
  audio: {
    musicTrack: 'audio/bg-beat.wav',
    musicVolume: 0.32,
    narrationVolume: 1.12,
    duckingAmount: 0.74,
    sfxVolume: 0.75,
    muteOriginalGameplayAudio: false,
  },
  editing: {
    personality: 'storytelling',
    preferredTransitions: ['fade', 'zoom-in', 'wipe', 'whip-right', 'zoom-out'],
    cutFrequencySec: 3.2,
    targetDurationSec: 38,
    minDurationSec: 18,
    maxDurationSec: 59,
    zoomIntensity: 0.65,
    allowShake: false,
    allowGlitch: false,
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
