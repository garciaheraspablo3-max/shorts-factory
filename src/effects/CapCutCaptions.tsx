import React, { useMemo } from 'react';
import { AbsoluteFill, spring, useCurrentFrame, useVideoConfig } from 'remotion';
import { createTikTokStyleCaptions, type Caption } from '@remotion/captions';
import { loadFont as loadMontserrat } from '@remotion/google-fonts/Montserrat';
import { loadFont as loadAnton } from '@remotion/google-fonts/Anton';
import { loadFont as loadPoppins } from '@remotion/google-fonts/Poppins';
import { loadFont as loadBebas } from '@remotion/google-fonts/BebasNeue';
import type { CaptionConfig, CaptionPositionPreset } from '../types/timeline';

const montserrat = loadMontserrat('normal', { weights: ['700', '900'], subsets: ['latin'] });
const anton = loadAnton('normal', { weights: ['400'], subsets: ['latin'] });
const poppins = loadPoppins('normal', { weights: ['700', '900'], subsets: ['latin'] });
const bebas = loadBebas('normal', { weights: ['400'], subsets: ['latin'] });

const FONT_MAP: Record<CaptionConfig['fontFamily'], string> = {
  Montserrat: montserrat.fontFamily,
  Anton: anton.fontFamily,
  Poppins: poppins.fontFamily,
  BebasNeue: bebas.fontFamily,
};

interface CapCutCaptionsProps {
  config: CaptionConfig;
  positionPreset: CaptionPositionPreset;
}

export const CapCutCaptions: React.FC<CapCutCaptionsProps> = ({ config, positionPreset }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const currentTimeMs = (frame / fps) * 1000;

  // Convert our WordToken[] into @remotion/captions Caption[] and group into TikTok/CapCut pages
  const pages = useMemo(() => {
    if (config.words.length === 0) return [];
    const captions: Caption[] = config.words.map((w, idx) => ({
      text: idx === 0 ? w.text : ` ${w.text}`,
      startMs: w.startMs,
      endMs: w.endMs,
      timestampMs: w.startMs,
      confidence: 1,
    }));

    const { pages: grouped } = createTikTokStyleCaptions({
      captions,
      combineTokensWithinMilliseconds: 950,
    });
    return grouped;
  }, [config.words]);

  const activePage = pages.find(
    (p) => currentTimeMs >= p.startMs && currentTimeMs <= p.startMs + p.durationMs
  );

  if (!activePage) return null;

  const pageStartFrame = Math.floor((activePage.startMs / 1000) * fps);
  const pageEnterSpring = spring({
    frame: Math.max(0, frame - pageStartFrame),
    fps,
    config: { damping: 14, stiffness: 260, mass: 0.6 },
  });

  const positionStyle: React.CSSProperties =
    positionPreset === 'top-safe'
      ? { top: 210, bottom: 'auto' }
      : positionPreset === 'center-dynamic'
        ? { top: '50%', transform: `translateY(-50%) scale(${0.86 + 0.14 * pageEnterSpring})` }
        : { bottom: 290 };

  const fontFamily = FONT_MAP[config.fontFamily] ?? montserrat.fontFamily;
  const isBeast = config.style === 'beast-impact';
  const isNeon = config.style === 'neon-pop';
  const isClean = config.style === 'clean-minimal';

  return (
    <AbsoluteFill
      style={{
        pointerEvents: 'none',
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <div
        style={{
          position: 'absolute',
          left: 56,
          right: 56,
          display: 'flex',
          flexWrap: 'wrap',
          justifyContent: 'center',
          alignItems: 'center',
          gap: '10px 14px',
          textAlign: 'center',
          transform:
            positionPreset === 'center-dynamic'
              ? undefined
              : `scale(${0.85 + 0.15 * pageEnterSpring})`,
          opacity: Math.min(1, pageEnterSpring * 1.3),
          ...positionStyle,
        }}
      >
        {activePage.tokens.map((token, idx) => {
          const isActive = currentTimeMs >= token.fromMs && currentTimeMs <= token.toMs;
          const isPast = currentTimeMs > token.toMs;
          const cleanText = token.text.trim();

          // Match original WordToken metadata for emphasis/impact color
          const originalToken = config.words.find(
            (w) => Math.abs(w.startMs - token.fromMs) < 30 && w.text.trim() === cleanText
          );
          const isImpact = originalToken?.importance === 'impact';
          const isEmphasis = originalToken?.importance === 'emphasis';

          const tokenStartFrame = Math.floor((token.fromMs / 1000) * fps);
          const wordPop = isActive
            ? spring({
                frame: Math.max(0, frame - tokenStartFrame),
                fps,
                config: { damping: 11, stiffness: 320, mass: 0.45 },
              })
            : 1;

          const activeColor =
            originalToken?.color ??
            (isImpact
              ? config.impactColor
              : isEmphasis || isActive
                ? config.highlightColor
                : config.baseColor);

          const textColor = isActive || isImpact ? activeColor : isPast ? '#F4F4F5' : config.baseColor;

          const scale = isActive ? 1 + 0.14 * wordPop : isImpact ? 1.06 : 1;

          return (
            <span
              key={`${token.fromMs}-${idx}`}
              style={{
                fontFamily,
                fontSize: isBeast ? 78 : isClean ? 60 : 70,
                fontWeight: 900,
                lineHeight: 1.12,
                textTransform: isClean ? 'none' : 'uppercase',
                letterSpacing: isBeast ? '0.03em' : '0.01em',
                color: textColor,
                transform: `scale(${scale})`,
                display: 'inline-block',
                padding: isActive && !isClean ? '4px 12px' : '2px 6px',
                borderRadius: 14,
                backgroundColor:
                  isActive && config.style === 'capcut-bold'
                    ? 'rgba(0, 0, 0, 0.55)'
                    : 'transparent',
                WebkitTextStroke: isClean ? undefined : '3px rgba(0,0,0,0.92)',
                paintOrder: 'stroke fill',
                textShadow: isNeon
                  ? `0 0 18px ${textColor}, 0 6px 16px rgba(0,0,0,0.9)`
                  : '0 6px 16px rgba(0,0,0,0.85)',
              }}
            >
              {cleanText}
            </span>
          );
        })}
      </div>
    </AbsoluteFill>
  );
};
