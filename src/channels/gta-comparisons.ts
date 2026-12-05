import { ChannelProfileSchema, type ChannelProfile } from './types';

export const GTA_COMPARISONS_PROFILE: ChannelProfile = ChannelProfileSchema.parse({
  id: 'gta-comparisons',
  name: 'GTA COMPARISONS',
  driveOutputFolder: 'GTA COMPARISONS',
  language: 'en',
  topics: ['gta comparison', 'gta 3', 'gta 4', 'gta 5', 'gta 6', 'san andreas', 'evolution', 'physics'],
  contentMode: 'comparison-silent',
  colors: {
    primary: '#FFFFFF',
    secondary: '#D4D4D8',
    accent: '#FACC15',    // Minimalist tech yellow
    impact: '#FACC15',
    badgeBg: 'rgba(8, 8, 10, 0.92)',
    progressStart: '#FACC15',
    progressEnd: '#FFFFFF',
  },
  typography: {
    fontFamily: 'BebasNeue',
    captionStyle: 'clean-minimal',
    maxWordsPerPage: 2,
    uppercase: true,
  },
  narration: {
    enabled: false,
    provider: 'none',
    voiceId: 'none',
    voiceStyle: 'silent',
    speed: 1.0,
    pitch: 0,
  },
  audio: {
    musicTrack: 'audio/bg-beat.wav',
    musicVolume: 0.78, // Music takes center stage
    narrationVolume: 0,
    duckingAmount: 0,
    sfxVolume: 0.75,
    muteOriginalGameplayAudio: true,
  },
  editing: {
    personality: 'clean-viral',
    preferredTransitions: ['whip-left', 'slide', 'wipe', 'whip-right', 'zoom-in'],
    cutFrequencySec: 1.8,
    targetDurationSec: 24,
    minDurationSec: 12,
    maxDurationSec: 50,
    zoomIntensity: 0.55,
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
