import { ChannelProfileSchema, type ChannelProfile } from './types';

export const GTA_VI_CURIOSITIES_PROFILE: ChannelProfile = ChannelProfileSchema.parse({
  id: 'gta-vi-curiosities',
  name: 'GTA VI CURIOSITIES',
  driveOutputFolder: 'GTA VI CURIOSITIES',
  language: 'en',
  topics: ['gta 6', 'gta vi', 'vice city', 'rockstar', 'easter egg', 'secret', 'detail', 'curiosities'],
  contentMode: 'curiosities-narrated',
  colors: {
    primary: '#FFFFFF',
    secondary: '#E4E4E7',
    accent: '#EF4444',    // Crimson red detail
    impact: '#F97316',    // Vice sunset orange/red
    badgeBg: 'rgba(10, 10, 14, 0.9)',
    progressStart: '#EF4444',
    progressEnd: '#FFFFFF',
  },
  typography: {
    fontFamily: 'Montserrat',
    captionStyle: 'capcut-bold',
    maxWordsPerPage: 3,
    uppercase: true,
  },
  narration: {
    enabled: true,
    provider: 'elevenlabs',
    voiceId: 'en-US-Cinematic-Narrator',
    voiceStyle: 'natural-engaging',
    speed: 1.02,
    pitch: -1,
  },
  audio: {
    musicTrack: 'audio/bg-beat.wav',
    musicVolume: 0.34,
    narrationVolume: 1.1,
    duckingAmount: 0.72,
    sfxVolume: 0.8,
    muteOriginalGameplayAudio: false,
  },
  editing: {
    personality: 'cinematic',
    preferredTransitions: ['zoom-in', 'flash', 'fade', 'whip-right', 'zoom-out'],
    cutFrequencySec: 3.0,
    targetDurationSec: 35,
    minDurationSec: 16,
    maxDurationSec: 58,
    zoomIntensity: 0.75,
    allowShake: true,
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
