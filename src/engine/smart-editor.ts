import type {
  CameraKeyframe,
  CaptionPositionPreset,
  ShortProject,
  SfxCue,
  SfxType,
  TransitionType,
  VideoClip,
  VideoPersonality,
} from '../types/timeline';

const PERSONALITY_TRANSITION_POOLS: Record<VideoPersonality, TransitionType[]> = {
  'high-energy': ['whip-left', 'zoom-in', 'flash', 'whip-right', 'glitch', 'zoom-out'],
  'gameplay-pro': ['zoom-in', 'flash', 'glitch', 'whip-up', 'whip-left', 'zoom-out'],
  storytelling: ['fade', 'slide', 'zoom-in', 'wipe', 'whip-right'],
  cinematic: ['fade', 'zoom-in', 'wipe', 'zoom-out'],
  'clean-viral': ['slide', 'whip-left', 'zoom-in', 'wipe', 'fade'],
};

const TRANSITION_SFX_MAP: Partial<Record<TransitionType, SfxType>> = {
  'whip-left': 'whoosh',
  'whip-right': 'whoosh',
  'whip-up': 'whoosh',
  'whip-down': 'whoosh',
  'zoom-in': 'whoosh',
  'zoom-out': 'whoosh',
  flash: 'boom',
  glitch: 'glitch-hit',
};

function pickNonRepeatingTransition(
  pool: TransitionType[],
  previous: TransitionType,
  importance: VideoClip['importance'],
  index: number
): TransitionType {
  if (importance === 'calm') {
    return previous === 'fade' ? 'none' : 'fade';
  }
  const candidates = pool.filter((t) => t !== previous);
  if (candidates.length === 0) return pool[0] ?? 'none';

  if (importance === 'peak') {
    const highImpact = candidates.filter((t) =>
      ['flash', 'glitch', 'zoom-in', 'whip-left', 'whip-up'].includes(t)
    );
    if (highImpact.length > 0) {
      return highImpact[index % highImpact.length];
    }
  }

  return candidates[index % candidates.length];
}

function buildSmartKeyframes(
  clip: VideoClip,
  index: number,
  personality: VideoPersonality
): CameraKeyframe[] {
  if (clip.keyframes.length > 0) return clip.keyframes;

  const panDir = index % 2 === 0 ? 1 : -1;
  switch (clip.importance) {
    case 'peak':
      return [
        { at: 0, scale: 1.0, x: 0, y: 0, rotate: 0, blur: 0 },
        { at: 0.18, scale: 1.18, x: 14 * panDir, y: -10, rotate: 0.8 * panDir, blur: 0 },
        { at: 0.72, scale: 1.12, x: -8 * panDir, y: 4, rotate: -0.4 * panDir, blur: 0 },
        { at: 1, scale: 1.06, x: 0, y: 0, rotate: 0, blur: 0 },
      ];
    case 'high':
      return [
        { at: 0, scale: 1.02, x: -10 * panDir, y: 0, rotate: 0, blur: 0 },
        { at: 0.5, scale: 1.12, x: 8 * panDir, y: -6, rotate: 0.4 * panDir, blur: 0 },
        { at: 1, scale: 1.08, x: 0, y: 0, rotate: 0, blur: 0 },
      ];
    case 'normal':
      return personality === 'cinematic'
        ? [
            { at: 0, scale: 1.0, x: -8 * panDir, y: 0, rotate: 0, blur: 0 },
            { at: 1, scale: 1.06, x: 8 * panDir, y: 0, rotate: 0, blur: 0 },
          ]
        : [
            { at: 0, scale: 1.0, x: 0, y: 6, rotate: 0, blur: 0 },
            { at: 1, scale: 1.07, x: 6 * panDir, y: -6, rotate: 0, blur: 0 },
          ];
    case 'calm':
    default:
      return [
        { at: 0, scale: 1.0, x: 0, y: 0, rotate: 0, blur: 0 },
        { at: 1, scale: 1.03, x: 0, y: -4, rotate: 0, blur: 0 },
      ];
  }
}

/**
 * Resolves smart caption placement so subtitles avoid covering the clip's focal subject.
 */
export function resolveCaptionPosition(clip: VideoClip | undefined): CaptionPositionPreset {
  if (!clip) return 'bottom-safe';
  if (clip.focalRegion === 'bottom') return 'center-dynamic';
  if (clip.focalRegion === 'center' && clip.importance === 'peak') return 'bottom-safe';
  return 'bottom-safe';
}

/**
 * Applies CapCut-Pro-grade editorial intelligence to a ShortProject:
 * - Prevents repetitive back-to-back transitions and camera moves
 * - Reserves shake, flash, glitch, and heavy zoom for high/peak moments
 * - Synchronizes SFX cues with transitions and impact frames
 */
export function planSmartEdit(project: ShortProject): ShortProject {
  const pool = PERSONALITY_TRANSITION_POOLS[project.personality];
  let prevTransition: TransitionType = 'none';
  let cursorFrame = 0;
  const generatedSfx: SfxCue[] = [...project.audio.sfx];

  const enrichedClips: VideoClip[] = project.clips.map((clip, idx) => {
    const isLast = idx === project.clips.length - 1;

    const transitionType: TransitionType = isLast
      ? 'none'
      : clip.transitionOut.type !== 'none'
        ? clip.transitionOut.type
        : pickNonRepeatingTransition(pool, prevTransition, clip.importance, idx);

    prevTransition = transitionType;

    const transitionDuration =
      transitionType === 'none'
        ? 0
        : clip.transitionOut.durationFrames || (clip.importance === 'peak' ? 10 : 12);

    const keyframes = buildSmartKeyframes(clip, idx, project.personality);

    const effects = { ...clip.effects };
    if (clip.importance === 'peak') {
      effects.cameraShake = effects.cameraShake ?? {
        intensity: 0.65,
        frequency: 3.5,
        startAt: 0.05,
        endAt: 0.35,
      };
      effects.flashImpact = effects.flashImpact ?? {
        at: 0.06,
        durationFrames: 8,
        color: '#ffffff',
        intensity: 0.78,
      };
      effects.chromaticAberration = effects.chromaticAberration || 0.45;
      effects.motionBlur = true;
    } else if (clip.importance === 'high') {
      effects.cameraShake = effects.cameraShake ?? {
        intensity: 0.3,
        frequency: 2.2,
        startAt: 0,
        endAt: 0.25,
      };
      effects.motionBlur = effects.motionBlur || project.personality === 'high-energy';
    }

    // Synchronize impact SFX at peak entry
    if (clip.importance === 'peak' && idx > 0) {
      generatedSfx.push({
        id: `auto-impact-${clip.id}`,
        type: 'boom',
        frame: Math.max(0, cursorFrame + 2),
        volume: 0.85,
      });
    }

    // Synchronize transition SFX
    const transitionSfx = TRANSITION_SFX_MAP[transitionType];
    const transitionStartFrame = Math.max(
      0,
      cursorFrame + clip.durationFrames - Math.ceil(transitionDuration / 2)
    );
    if (!isLast && transitionSfx) {
      generatedSfx.push({
        id: `auto-trans-${clip.id}`,
        type: transitionSfx,
        frame: transitionStartFrame,
        volume: 0.65,
      });
    }

    cursorFrame += clip.durationFrames - transitionDuration;

    return {
      ...clip,
      keyframes,
      effects,
      transitionOut: {
        type: transitionType,
        durationFrames: transitionDuration,
      },
    };
  });

  // Deduplicate SFX cues that land on the exact same frame & type
  const seenSfx = new Set<string>();
  const dedupedSfx = generatedSfx.filter((cue) => {
    const key = `${cue.type}:${cue.frame}`;
    if (seenSfx.has(key)) return false;
    seenSfx.add(key);
    return true;
  });

  return {
    ...project,
    clips: enrichedClips,
    audio: {
      ...project.audio,
      sfx: dedupedSfx,
    },
  };
}

/**
 * Computes total composition duration accounting for transition overlaps.
 */
export function calculateTotalFrames(clips: VideoClip[]): number {
  if (clips.length === 0) return 0;
  let total = 0;
  for (let i = 0; i < clips.length; i++) {
    total += clips[i].durationFrames;
    if (i < clips.length - 1 && clips[i].transitionOut.type !== 'none') {
      total -= clips[i].transitionOut.durationFrames;
    }
  }
  return Math.max(1, total);
}
