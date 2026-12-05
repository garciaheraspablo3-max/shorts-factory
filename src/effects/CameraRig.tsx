import React from 'react';
import { Easing, interpolate, useCurrentFrame, useVideoConfig } from 'remotion';
import { noise2D } from '@remotion/noise';
import type { CameraKeyframe, ClipEffects } from '../types/timeline';

interface CameraRigProps {
  keyframes: CameraKeyframe[];
  durationFrames: number;
  effects: ClipEffects;
  seed?: string;
  children: React.ReactNode;
}

function interpolateKeyframes(
  keyframes: CameraKeyframe[],
  progress: number
): { scale: number; x: number; y: number; rotate: number; blur: number } {
  if (keyframes.length === 0) {
    return { scale: 1, x: 0, y: 0, rotate: 0, blur: 0 };
  }
  const sorted = [...keyframes].sort((a, b) => a.at - b.at);
  if (progress <= sorted[0].at) return sorted[0];
  if (progress >= sorted[sorted.length - 1].at) return sorted[sorted.length - 1];

  for (let i = 0; i < sorted.length - 1; i++) {
    const a = sorted[i];
    const b = sorted[i + 1];
    if (progress >= a.at && progress <= b.at) {
      const span = Math.max(0.0001, b.at - a.at);
      const localT = Easing.inOut(Easing.cubic)((progress - a.at) / span);
      return {
        scale: a.scale + (b.scale - a.scale) * localT,
        x: a.x + (b.x - a.x) * localT,
        y: a.y + (b.y - a.y) * localT,
        rotate: a.rotate + (b.rotate - a.rotate) * localT,
        blur: a.blur + (b.blur - a.blur) * localT,
      };
    }
  }
  return sorted[sorted.length - 1];
}

export const CameraRig: React.FC<CameraRigProps> = ({
  keyframes,
  durationFrames,
  effects,
  seed = 'cam',
  children,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const progress = Math.min(1, Math.max(0, frame / Math.max(1, durationFrames - 1)));

  const base = interpolateKeyframes(keyframes, progress);

  // Organic camera shake using @remotion/noise
  let shakeX = 0;
  let shakeY = 0;
  let shakeRot = 0;

  if (effects.cameraShake) {
    const { intensity, frequency, startAt, endAt } = effects.cameraShake;
    if (progress >= startAt && progress <= endAt) {
      const fade = interpolate(
        progress,
        [startAt, Math.min(endAt, startAt + 0.05), Math.max(startAt, endAt - 0.08), endAt],
        [0, 1, 1, 0],
        { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' }
      );
      const t = (frame / fps) * frequency * 8;
      shakeX = noise2D(`${seed}-x`, t, 0) * 26 * intensity * fade;
      shakeY = noise2D(`${seed}-y`, 0, t) * 26 * intensity * fade;
      shakeRot = noise2D(`${seed}-r`, t, t) * 2.2 * intensity * fade;
    }
  }

  const totalScale = base.scale + (effects.cameraShake ? 0.04 * effects.cameraShake.intensity : 0);

  return (
    <div
      style={{
        width: '100%',
        height: '100%',
        transform: `translate3d(${base.x + shakeX}px, ${base.y + shakeY}px, 0) scale(${totalScale}) rotate(${base.rotate + shakeRot}deg)`,
        filter: base.blur > 0.1 ? `blur(${base.blur}px)` : undefined,
        transformOrigin: 'center center',
        willChange: 'transform',
      }}
    >
      {children}
    </div>
  );
};
