import React from 'react';
import { AbsoluteFill, interpolate, spring, useCurrentFrame, useVideoConfig } from 'remotion';
import { Star } from '@remotion/shapes';
import { loadFont as loadMontserrat } from '@remotion/google-fonts/Montserrat';
import type { OverlayBadge } from '../types/timeline';

const montserrat = loadMontserrat('normal', { weights: ['700', '900'], subsets: ['latin'] });

interface OverlayElementsProps {
  showProgressBar: boolean;
  totalFrames: number;
  overlays: OverlayBadge[];
}

export const OverlayElements: React.FC<OverlayElementsProps> = ({
  showProgressBar,
  totalFrames,
  overlays,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const progressPct = Math.min(100, Math.max(0, (frame / Math.max(1, totalFrames - 1)) * 100));

  return (
    <AbsoluteFill style={{ pointerEvents: 'none' }}>
      {showProgressBar && (
        <div
          style={{
            position: 'absolute',
            top: 28,
            left: 36,
            right: 36,
            height: 7,
            borderRadius: 999,
            backgroundColor: 'rgba(255,255,255,0.2)',
            overflow: 'hidden',
          }}
        >
          <div
            style={{
              width: `${progressPct}%`,
              height: '100%',
              borderRadius: 999,
              background: 'linear-gradient(90deg, #FFE600 0%, #FF3B5C 100%)',
              boxShadow: '0 0 12px rgba(255, 230, 0, 0.7)',
            }}
          />
        </div>
      )}

      {overlays.map((badge) => {
        const endFrame = badge.startFrame + badge.durationFrames;
        if (frame < badge.startFrame || frame > endFrame) return null;

        const enter = spring({
          frame: frame - badge.startFrame,
          fps,
          config: { damping: 13, stiffness: 240, mass: 0.6 },
        });
        const exit = interpolate(
          frame,
          [Math.max(badge.startFrame, endFrame - 8), endFrame],
          [1, 0],
          { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' }
        );

        const opacity = Math.min(enter, exit);
        const translateY = (1 - enter) * -32;

        const posStyle: React.CSSProperties =
          badge.position === 'top-left'
            ? { top: 82, left: 42 }
            : badge.position === 'bottom-badge'
              ? { bottom: 130, left: '50%', transform: `translateX(-50%) translateY(${translateY}px) scale(${0.9 + 0.1 * enter})` }
              : { top: 82, left: '50%', transform: `translateX(-50%) translateY(${translateY}px) scale(${0.9 + 0.1 * enter})` };

        return (
          <div
            key={badge.id}
            style={{
              position: 'absolute',
              display: 'flex',
              alignItems: 'center',
              gap: 12,
              padding: '12px 22px',
              borderRadius: 999,
              backgroundColor: 'rgba(12, 12, 18, 0.82)',
              border: `2px solid ${badge.accentColor}`,
              boxShadow: `0 10px 28px rgba(0,0,0,0.55), 0 0 18px ${badge.accentColor}44`,
              opacity,
              transform:
                badge.position === 'top-left'
                  ? `translateY(${translateY}px) scale(${0.9 + 0.1 * enter})`
                  : undefined,
              ...posStyle,
            }}
          >
            <Star points={4} innerRadius={6} outerRadius={14} fill={badge.accentColor} />
            <div style={{ display: 'flex', flexDirection: 'column' }}>
              <span
                style={{
                  fontFamily: montserrat.fontFamily,
                  fontWeight: 900,
                  fontSize: 28,
                  color: '#FFFFFF',
                  letterSpacing: '0.02em',
                  lineHeight: 1.1,
                }}
              >
                {badge.text}
              </span>
              {badge.subtext && (
                <span
                  style={{
                    fontFamily: montserrat.fontFamily,
                    fontWeight: 700,
                    fontSize: 18,
                    color: badge.accentColor,
                    lineHeight: 1.2,
                  }}
                >
                  {badge.subtext}
                </span>
              )}
            </div>
          </div>
        );
      })}
    </AbsoluteFill>
  );
};
