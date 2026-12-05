import React from 'react';
import { AbsoluteFill, interpolate, useCurrentFrame } from 'remotion';
import { noise2D } from '@remotion/noise';
import type { ClipEffects, ColorGrade } from '../types/timeline';

interface ImpactEffectsProps {
  durationFrames: number;
  effects: ClipEffects;
  colorGrade: ColorGrade;
  clipId: string;
}

export const ImpactEffects: React.FC<ImpactEffectsProps> = ({
  durationFrames,
  effects,
  colorGrade,
  clipId,
}) => {
  const frame = useCurrentFrame();
  const progress = Math.min(1, Math.max(0, frame / Math.max(1, durationFrames - 1)));

  // Flash impact
  let flashOpacity = 0;
  if (effects.flashImpact) {
    const centerFrame = effects.flashImpact.at * durationFrames;
    const half = effects.flashImpact.durationFrames / 2;
    flashOpacity = interpolate(
      frame,
      [centerFrame - 2, centerFrame, centerFrame + half * 2],
      [0, effects.flashImpact.intensity, 0],
      { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' }
    );
  }

  // Glitch bars
  const isGlitchActive =
    effects.glitch && progress >= effects.glitch.startAt && progress <= effects.glitch.endAt;

  const glitchSlices = isGlitchActive
    ? [0, 1, 2, 3].map((idx) => {
        const offset = noise2D(`${clipId}-gl-${idx}`, frame * 0.9, idx * 3.1) * 45 * (effects.glitch?.intensity ?? 0.6);
        const topPct = ((idx * 23 + Math.abs(noise2D(`${clipId}-top`, frame, idx)) * 20) % 85);
        const heightPct = 4 + (idx % 3) * 3;
        return { offset, topPct, heightPct };
      })
    : [];

  return (
    <>
      {/* Color grade & subtle vignette */}
      <AbsoluteFill
        style={{
          pointerEvents: 'none',
          backdropFilter: `contrast(${colorGrade.contrast}) saturate(${colorGrade.saturate}) brightness(${colorGrade.brightness})`,
        }}
      />

      {effects.vignette > 0 && (
        <AbsoluteFill
          style={{
            pointerEvents: 'none',
            background: `radial-gradient(circle at 50% 50%, transparent 52%, rgba(0, 0, 0, ${effects.vignette}) 100%)`,
          }}
        />
      )}

      {/* Spotlight / Focus Mask */}
      {effects.spotlightMask && (
        <AbsoluteFill
          style={{
            pointerEvents: 'none',
            backdropFilter: `blur(${effects.spotlightMask.backdropBlur}px)`,
            WebkitMaskImage: `radial-gradient(circle at ${effects.spotlightMask.x * 100}% ${effects.spotlightMask.y * 100}%, transparent ${effects.spotlightMask.radius * 55}%, black ${effects.spotlightMask.radius * 100}%)`,
            maskImage: `radial-gradient(circle at ${effects.spotlightMask.x * 100}% ${effects.spotlightMask.y * 100}%, transparent ${effects.spotlightMask.radius * 55}%, black ${effects.spotlightMask.radius * 100}%)`,
          }}
        />
      )}

      {/* Chromatic aberration edge glow */}
      {effects.chromaticAberration > 0 && (
        <AbsoluteFill
          style={{
            pointerEvents: 'none',
            boxShadow: `inset ${6 * effects.chromaticAberration}px 0 18px rgba(255,0,80,${0.22 * effects.chromaticAberration}), inset ${-6 * effects.chromaticAberration}px 0 18px rgba(0,220,255,${0.22 * effects.chromaticAberration})`,
          }}
        />
      )}

      {/* Glitch slice overlays */}
      {isGlitchActive && (
        <AbsoluteFill style={{ pointerEvents: 'none', overflow: 'hidden' }}>
          {glitchSlices.map((s, idx) => (
            <div
              key={idx}
              style={{
                position: 'absolute',
                left: 0,
                right: 0,
                top: `${s.topPct}%`,
                height: `${s.heightPct}%`,
                transform: `translateX(${s.offset}px)`,
                background:
                  idx % 2 === 0
                    ? 'rgba(0, 255, 240, 0.22)'
                    : 'rgba(255, 0, 110, 0.22)',
                mixBlendMode: 'screen',
              }}
            />
          ))}
        </AbsoluteFill>
      )}

      {/* Flash impact */}
      {flashOpacity > 0.01 && (
        <AbsoluteFill
          style={{
            pointerEvents: 'none',
            backgroundColor: effects.flashImpact?.color ?? '#ffffff',
            opacity: flashOpacity,
            mixBlendMode: 'screen',
          }}
        />
      )}
    </>
  );
};
