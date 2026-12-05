import React from 'react';
import { AbsoluteFill, Easing } from 'remotion';
import type { TransitionPresentation, TransitionPresentationComponentProps } from '@remotion/transitions';
import { fade } from '@remotion/transitions/fade';
import { slide } from '@remotion/transitions/slide';
import { wipe } from '@remotion/transitions/wipe';
import type { TransitionType } from '../types/timeline';

type WhipDirection = 'left' | 'right' | 'up' | 'down';

const WhipPanComponent: React.FC<
  TransitionPresentationComponentProps<{ direction: WhipDirection }>
> = ({ children, presentationDirection, presentationProgress, passedProps }) => {
  const eased = Easing.inOut(Easing.exp)(presentationProgress);
  const { direction } = passedProps;

  const isEntering = presentationDirection === 'entering';
  const offset = isEntering ? 1 - eased : -eased;

  const sign = direction === 'left' || direction === 'up' ? 1 : -1;
  const isHorizontal = direction === 'left' || direction === 'right';
  const translateVal = offset * 105 * sign;

  // Peak motion blur at the midpoint of the whip
  const blurAmount = Math.sin(presentationProgress * Math.PI) * 18;

  return (
    <AbsoluteFill
      style={{
        transform: isHorizontal
          ? `translateX(${translateVal}%) scale(${1 + Math.sin(presentationProgress * Math.PI) * 0.06})`
          : `translateY(${translateVal}%) scale(${1 + Math.sin(presentationProgress * Math.PI) * 0.06})`,
        filter: blurAmount > 0.5 ? `blur(${blurAmount}px)` : undefined,
      }}
    >
      {children}
    </AbsoluteFill>
  );
};

export function whipPan(direction: WhipDirection): TransitionPresentation<{ direction: WhipDirection }> {
  return {
    component: WhipPanComponent,
    props: { direction },
  };
}

const ZoomBurstComponent: React.FC<
  TransitionPresentationComponentProps<{ mode: 'in' | 'out' }>
> = ({ children, presentationDirection, presentationProgress, passedProps }) => {
  const eased = Easing.inOut(Easing.cubic)(presentationProgress);
  const isEntering = presentationDirection === 'entering';
  const isZoomIn = passedProps.mode === 'in';

  let scale = 1;
  let opacity = 1;

  if (isZoomIn) {
    if (isEntering) {
      scale = 0.72 + 0.28 * eased;
      opacity = Math.min(1, eased * 1.4);
    } else {
      scale = 1 + 0.55 * eased;
      opacity = 1 - eased;
    }
  } else {
    if (isEntering) {
      scale = 1.45 - 0.45 * eased;
      opacity = Math.min(1, eased * 1.4);
    } else {
      scale = 1 - 0.35 * eased;
      opacity = 1 - eased;
    }
  }

  const blur = Math.sin(presentationProgress * Math.PI) * 10;

  return (
    <AbsoluteFill
      style={{
        transform: `scale(${scale})`,
        opacity,
        filter: blur > 0.4 ? `blur(${blur}px)` : undefined,
      }}
    >
      {children}
    </AbsoluteFill>
  );
};

export function zoomBurst(mode: 'in' | 'out'): TransitionPresentation<{ mode: 'in' | 'out' }> {
  return {
    component: ZoomBurstComponent,
    props: { mode },
  };
}

const FlashTransitionComponent: React.FC<TransitionPresentationComponentProps<Record<string, never>>> = ({
  children,
  presentationDirection,
  presentationProgress,
}) => {
  const isEntering = presentationDirection === 'entering';
  const visible = isEntering ? presentationProgress >= 0.45 : presentationProgress < 0.45;
  const flashIntensity = Math.sin(presentationProgress * Math.PI);

  return (
    <AbsoluteFill style={{ opacity: visible ? 1 : 0 }}>
      {children}
      <AbsoluteFill
        style={{
          backgroundColor: '#ffffff',
          opacity: Math.pow(flashIntensity, 1.4) * 0.95,
          pointerEvents: 'none',
        }}
      />
    </AbsoluteFill>
  );
};

export function flashCut(): TransitionPresentation<Record<string, never>> {
  return {
    component: FlashTransitionComponent,
    props: {},
  };
}

const GlitchTransitionComponent: React.FC<TransitionPresentationComponentProps<Record<string, never>>> = ({
  children,
  presentationDirection,
  presentationProgress,
}) => {
  const isEntering = presentationDirection === 'entering';
  const jitter = Math.sin(presentationProgress * Math.PI * 10) * (1 - Math.abs(presentationProgress - 0.5) * 2) * 32;
  const opacity = isEntering ? (presentationProgress > 0.35 ? 1 : 0) : presentationProgress <= 0.65 ? 1 : 0;

  return (
    <AbsoluteFill
      style={{
        opacity,
        transform: `translateX(${jitter}px) skewX(${jitter * 0.12}deg)`,
        filter: Math.abs(jitter) > 4 ? `contrast(1.25) saturate(1.4)` : undefined,
      }}
    >
      {children}
    </AbsoluteFill>
  );
};

export function glitchCut(): TransitionPresentation<Record<string, never>> {
  return {
    component: GlitchTransitionComponent,
    props: {},
  };
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function resolveTransitionPresentation(type: TransitionType): TransitionPresentation<any> | null {
  switch (type) {
    case 'whip-left':
      return whipPan('left');
    case 'whip-right':
      return whipPan('right');
    case 'whip-up':
      return whipPan('up');
    case 'whip-down':
      return whipPan('down');
    case 'zoom-in':
      return zoomBurst('in');
    case 'zoom-out':
      return zoomBurst('out');
    case 'flash':
      return flashCut();
    case 'glitch':
      return glitchCut();
    case 'slide':
      return slide({ direction: 'from-right' });
    case 'wipe':
      return wipe({ direction: 'from-left' });
    case 'fade':
      return fade();
    case 'none':
    default:
      return null;
  }
}
