import type { ChannelProfile } from '../channels/types';
import type { MomentCandidate } from '../analysis/moment-selector';
import type { NarrationOutput } from '../narration/script-and-tts';
import { planSmartEdit } from '../engine/smart-editor';
import { ShortProjectSchema, type ShortProject, type VideoClip } from '../types/timeline';

/**
 * Adapts a ChannelProfile + MomentCandidate into a ShortProject for the Remotion V2 engine,
 * preserving each channel's unique identity without duplicating the rendering engine.
 */
export function buildShortProjectForChannel(params: {
  channel: ChannelProfile;
  moment: MomentCandidate;
  sourceVideoRelPath: string;
  narration: NarrationOutput;
  shortId: string;
}): ShortProject {
  const { channel, moment, sourceVideoRelPath, narration, shortId } = params;
  const fps = channel.export.fps;
  const totalFrames = Math.max(fps * 3, Math.round(moment.durationSec * fps));

  // Split the moment into dynamic sub-clips according to channel cutFrequencySec
  const cutFrames = Math.max(Math.round(fps * 1.4), Math.round(channel.editing.cutFrequencySec * fps));
  const subClips: VideoClip[] = [];
  let cursorFrame = 0;
  let idx = 0;

  while (cursorFrame < totalFrames) {
    const remaining = totalFrames - cursorFrame;
    const dur = remaining <= cutFrames * 1.35 ? remaining : cutFrames;
    const isLast = cursorFrame + dur >= totalFrames;

    const transPool = channel.editing.preferredTransitions;
    const transitionType = isLast ? 'none' : transPool[idx % transPool.length];
    const importance: VideoClip['importance'] =
      idx === 0 ? 'high' : idx === 1 ? 'peak' : idx % 3 === 0 ? 'calm' : 'normal';

    const clipTrimSec = moment.startSec + cursorFrame / fps;

    subClips.push({
      id: `${shortId}-seg-${idx + 1}`,
      src: sourceVideoRelPath,
      label: `${channel.name} #${idx + 1}`,
      durationFrames: dur,
      trimStartSec: Number(clipTrimSec.toFixed(2)),
      playbackRate: importance === 'peak' && channel.id === 'zongirasol' ? 0.92 : 1,
      speedRamps: [],
      importance,
      focalRegion: idx === 1 ? 'bottom' : 'center',
      keyframes: [],
      transitionOut: {
        type: transitionType,
        durationFrames: transitionType === 'none' ? 0 : 10,
      },
      effects: {
        motionBlur: importance === 'peak',
        vignette: channel.id === 'gta-comparisons' ? 0.15 : 0.28,
        chromaticAberration: importance === 'peak' && channel.editing.allowGlitch ? 0.45 : 0,
      },
      colorGrade: {
        contrast: channel.id === 'gta-vi-curiosities' ? 1.12 : 1.06,
        saturate: channel.id === 'zongirasol' ? 1.24 : 1.1,
        brightness: 1.0,
      },
    });

    cursorFrame += dur;
    idx++;
  }

  const rawProject = ShortProjectSchema.parse({
    id: shortId,
    title: `${channel.name} — ${moment.sourceFileName}`,
    personality: channel.editing.personality,
    fps,
    width: channel.export.width,
    height: channel.export.height,
    showProgressBar: channel.editing.showProgressBar,
    clips: subClips,
    captions: {
      style: channel.typography.captionStyle,
      fontFamily: channel.typography.fontFamily,
      highlightColor: channel.colors.accent,
      impactColor: channel.colors.impact,
      baseColor: channel.colors.primary,
      maxWordsPerPage: channel.typography.maxWordsPerPage,
      words: narration.words,
    },
    audio: {
      narrationSrc: narration.generated ? narration.audioRelativePath : undefined,
      narrationVolume: channel.audio.narrationVolume,
      musicSrc: channel.audio.musicTrack,
      musicVolume: channel.audio.musicVolume,
      duckingAmount: channel.audio.duckingAmount,
      sfx: [],
    },
    overlays: [
      {
        id: `${shortId}-badge`,
        text: channel.name,
        subtext:
          channel.id === 'gta-comparisons'
            ? 'VISUAL COMPARISON'
            : channel.id === 'zongirasol'
              ? 'PLANTAS VS ZOMBIS'
              : channel.topics[0].toUpperCase(),
        startFrame: 12,
        durationFrames: Math.min(130, totalFrames - 15),
        position: 'top-center',
        accentColor: channel.colors.accent,
      },
    ],
  });

  const planned = planSmartEdit(rawProject);

  // Enforce channel-level effect guardrails (e.g. GTA COMPARISONS disables shake/glitch)
  planned.clips = planned.clips.map((c) => ({
    ...c,
    effects: {
      ...c.effects,
      cameraShake: channel.editing.allowShake ? c.effects.cameraShake : undefined,
      flashImpact: channel.editing.allowFlash ? c.effects.flashImpact : undefined,
      glitch: channel.editing.allowGlitch ? c.effects.glitch : undefined,
    },
  }));

  return planned;
}
