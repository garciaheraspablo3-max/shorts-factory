import { interpolate } from 'remotion';
import type { AudioConfig, WordToken } from '../types/timeline';

export interface SpeechWindow {
  startFrame: number;
  endFrame: number;
}

/**
 * Merges word tokens into continuous speech windows for smooth music ducking.
 */
export function extractSpeechWindows(
  words: WordToken[],
  fps: number,
  mergeGapMs = 350
): SpeechWindow[] {
  if (words.length === 0) return [];
  const sorted = [...words].sort((a, b) => a.startMs - b.startMs);
  const windows: SpeechWindow[] = [];

  let curStartMs = sorted[0].startMs;
  let curEndMs = sorted[0].endMs;

  for (let i = 1; i < sorted.length; i++) {
    const w = sorted[i];
    if (w.startMs - curEndMs <= mergeGapMs) {
      curEndMs = Math.max(curEndMs, w.endMs);
    } else {
      windows.push({
        startFrame: Math.floor((curStartMs / 1000) * fps),
        endFrame: Math.ceil((curEndMs / 1000) * fps),
      });
      curStartMs = w.startMs;
      curEndMs = w.endMs;
    }
  }

  windows.push({
    startFrame: Math.floor((curStartMs / 1000) * fps),
    endFrame: Math.ceil((curEndMs / 1000) * fps),
  });

  return windows;
}

/**
 * Computes background music volume at a given frame with smooth fade-in, fade-out,
 * and automatic ducking during narration windows.
 */
export function computeMusicVolumeAtFrame(
  frame: number,
  fps: number,
  totalFrames: number,
  config: AudioConfig,
  speechWindows: SpeechWindow[]
): number {
  const baseVol = config.musicVolume;
  if (baseVol <= 0) return 0;

  const fadeInFrames = Math.max(1, Math.round(fps * 0.4));
  const fadeOutFrames = Math.max(1, Math.round(fps * 0.8));

  const fadeIn = interpolate(frame, [0, fadeInFrames], [0, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });
  const fadeOut = interpolate(
    frame,
    [Math.max(0, totalFrames - fadeOutFrames), totalFrames],
    [1, 0],
    {
      extrapolateLeft: 'clamp',
      extrapolateRight: 'clamp',
    }
  );

  // Smooth attack/release ducking around speech windows
  const attackFrames = Math.max(2, Math.round(fps * 0.15));
  const releaseFrames = Math.max(2, Math.round(fps * 0.3));
  let duckFactor = 1;

  for (const win of speechWindows) {
    if (frame >= win.startFrame - attackFrames && frame <= win.endFrame + releaseFrames) {
      let localDuck = 1 - config.duckingAmount;
      if (frame < win.startFrame) {
        localDuck = interpolate(
          frame,
          [win.startFrame - attackFrames, win.startFrame],
          [1, 1 - config.duckingAmount],
          { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' }
        );
      } else if (frame > win.endFrame) {
        localDuck = interpolate(
          frame,
          [win.endFrame, win.endFrame + releaseFrames],
          [1 - config.duckingAmount, 1],
          { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' }
        );
      }
      duckFactor = Math.min(duckFactor, localDuck);
    }
  }

  return Math.max(0, baseVol * fadeIn * fadeOut * duckFactor);
}
