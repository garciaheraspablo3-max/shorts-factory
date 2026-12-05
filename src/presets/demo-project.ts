import { planSmartEdit } from '../engine/smart-editor';
import { ShortProjectSchema, type ShortProject } from '../types/timeline';

export function createDemoProject(): ShortProject {
  const raw = ShortProjectSchema.parse({
    id: 'capcut-pro-demo',
    title: 'CapCut Pro Engine Demo Short',
    personality: 'high-energy',
    fps: 60,
    width: 1080,
    height: 1920,
    showProgressBar: true,
    clips: [
      {
        id: 'scene-hook',
        src: 'clips/clip-1.mp4',
        label: 'Hook',
        durationFrames: 150, // 2.5s
        importance: 'high',
        focalRegion: 'center',
      },
      {
        id: 'scene-impact',
        src: 'clips/clip-2.mp4',
        label: 'Peak Impact',
        durationFrames: 165, // 2.75s
        importance: 'peak',
        focalRegion: 'bottom',
        playbackRate: 0.9,
      },
      {
        id: 'scene-detail',
        src: 'clips/clip-3.mp4',
        label: 'Clean Detail',
        durationFrames: 150, // 2.5s
        importance: 'calm',
        focalRegion: 'center',
        effects: {
          spotlightMask: {
            x: 0.5,
            y: 0.48,
            radius: 0.42,
            backdropBlur: 6,
          },
        },
      },
      {
        id: 'scene-climax',
        src: 'clips/clip-4.mp4',
        label: 'Climax',
        durationFrames: 150, // 2.5s
        importance: 'peak',
        focalRegion: 'center',
        effects: {
          glitch: {
            startAt: 0.15,
            endAt: 0.35,
            intensity: 0.75,
          },
        },
      },
    ],
    captions: {
      style: 'capcut-bold',
      fontFamily: 'Montserrat',
      highlightColor: '#FFE600',
      impactColor: '#FF3B5C',
      baseColor: '#FFFFFF',
      maxWordsPerPage: 3,
      words: [
        { text: 'WATCH', startMs: 120, endMs: 420, importance: 'emphasis' },
        { text: 'THIS', startMs: 430, endMs: 700, importance: 'normal' },
        { text: 'INSANE', startMs: 720, endMs: 1250, importance: 'impact' },
        { text: 'EDIT', startMs: 1260, endMs: 1650, importance: 'emphasis' },
        { text: 'ENGINE', startMs: 1680, endMs: 2200, importance: 'normal' },

        { text: 'BOOM!', startMs: 2450, endMs: 3000, importance: 'impact' },
        { text: 'DYNAMIC', startMs: 3050, endMs: 3550, importance: 'emphasis' },
        { text: 'CAMERA', startMs: 3580, endMs: 4100, importance: 'normal' },
        { text: 'SHAKE', startMs: 4120, endMs: 4750, importance: 'impact' },

        { text: 'CLEAN', startMs: 5100, endMs: 5550, importance: 'normal' },
        { text: 'PACING', startMs: 5580, endMs: 6150, importance: 'emphasis' },
        { text: 'WHEN', startMs: 6180, endMs: 6500, importance: 'normal' },
        { text: 'IT', startMs: 6520, endMs: 6750, importance: 'normal' },
        { text: 'MATTERS', startMs: 6780, endMs: 7350, importance: 'emphasis' },

        { text: 'CAPCUT', startMs: 7600, endMs: 8150, importance: 'emphasis' },
        { text: 'PRO', startMs: 8180, endMs: 8650, importance: 'impact' },
        { text: 'QUALITY', startMs: 8680, endMs: 9350, importance: 'impact' },
      ],
    },
    audio: {
      musicSrc: 'audio/bg-beat.wav',
      musicVolume: 0.42,
      duckingAmount: 0.65,
      sfx: [
        { id: 'intro-riser', type: 'riser', frame: 85, volume: 0.6 },
        { id: 'pop-badge', type: 'pop', frame: 20, volume: 0.75 },
      ],
    },
    overlays: [
      {
        id: 'badge-1',
        text: 'SHORTS FACTORY v2',
        subtext: '1080×1920 • 60 FPS',
        startFrame: 18,
        durationFrames: 110,
        position: 'top-center',
        accentColor: '#FFE600',
      },
      {
        id: 'badge-2',
        text: 'PEAK IMPACT',
        subtext: 'AUTO-SYNCED SFX',
        startFrame: 155,
        durationFrames: 95,
        position: 'top-center',
        accentColor: '#FF3B5C',
      },
    ],
  });

  return planSmartEdit(raw);
}
