import React, { useMemo } from 'react';
import {
  AbsoluteFill,
  Audio,
  OffthreadVideo,
  Sequence,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from 'remotion';
import { TransitionSeries, linearTiming } from '@remotion/transitions';
import type { ShortProject, SfxType, VideoClip } from '../types/timeline';
import { calculateTotalFrames, resolveCaptionPosition } from '../engine/smart-editor';
import { computeMusicVolumeAtFrame, extractSpeechWindows } from '../engine/audio-mixer';
import { CameraRig } from '../effects/CameraRig';
import { ImpactEffects } from '../effects/ImpactEffects';
import { resolveTransitionPresentation } from '../effects/CustomTransitions';
import { CapCutCaptions } from '../effects/CapCutCaptions';
import { OverlayElements } from '../effects/OverlayElements';

const DEFAULT_SFX_PATHS: Record<SfxType, string> = {
  whoosh: 'sfx/whoosh.wav',
  boom: 'sfx/boom.wav',
  pop: 'sfx/pop.wav',
  riser: 'sfx/riser.wav',
  'glitch-hit': 'sfx/glitch-hit.wav',
};

function resolveMediaSrc(src: string): string {
  if (src.startsWith('http://') || src.startsWith('https://') || src.startsWith('data:')) {
    return src;
  }
  return staticFile(src.replace(/^\/+/, ''));
}

function getActiveClipAtFrame(clips: VideoClip[], frame: number): VideoClip | undefined {
  let cursor = 0;
  for (let i = 0; i < clips.length; i++) {
    const clip = clips[i];
    const overlap = i < clips.length - 1 && clip.transitionOut.type !== 'none' ? clip.transitionOut.durationFrames : 0;
    const end = cursor + clip.durationFrames;
    if (frame >= cursor && frame < end) {
      return clip;
    }
    cursor = end - overlap;
  }
  return clips[clips.length - 1];
}

const ClipLayer: React.FC<{ clip: VideoClip }> = ({ clip }) => {
  const { fps } = useVideoConfig();
  const trimBefore = Math.round(clip.trimStartSec * fps);

  return (
    <AbsoluteFill style={{ backgroundColor: '#050508' }}>
      <CameraRig
        keyframes={clip.keyframes}
        durationFrames={clip.durationFrames}
        effects={clip.effects}
        seed={clip.id}
      >
        <OffthreadVideo
          src={resolveMediaSrc(clip.src)}
          trimBefore={trimBefore}
          playbackRate={clip.playbackRate}
          style={{
            width: '100%',
            height: '100%',
            objectFit: 'cover',
          }}
        />
      </CameraRig>
      <ImpactEffects
        durationFrames={clip.durationFrames}
        effects={clip.effects}
        colorGrade={clip.colorGrade}
        clipId={clip.id}
      />
    </AbsoluteFill>
  );
};

export const ShortVideo: React.FC<{ project: ShortProject }> = ({ project }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const totalFrames = useMemo(() => calculateTotalFrames(project.clips), [project.clips]);
  const speechWindows = useMemo(
    () => extractSpeechWindows(project.captions.words, fps),
    [project.captions.words, fps]
  );

  const activeClip = getActiveClipAtFrame(project.clips, frame);
  const captionPos = resolveCaptionPosition(activeClip);

  return (
    <AbsoluteFill style={{ backgroundColor: '#000000' }}>
      {/* Visual timeline with @remotion/transitions */}
      <TransitionSeries>
        {project.clips.map((clip, idx) => {
          const isLast = idx === project.clips.length - 1;
          const presentation = !isLast
            ? resolveTransitionPresentation(clip.transitionOut.type)
            : null;

          return (
            <React.Fragment key={clip.id}>
              <TransitionSeries.Sequence durationInFrames={clip.durationFrames}>
                <ClipLayer clip={clip} />
              </TransitionSeries.Sequence>
              {!isLast && presentation && clip.transitionOut.durationFrames > 0 && (
                <TransitionSeries.Transition
                  presentation={presentation}
                  timing={linearTiming({
                    durationInFrames: clip.transitionOut.durationFrames,
                  })}
                />
              )}
            </React.Fragment>
          );
        })}
      </TransitionSeries>

      {/* Word-by-word CapCut Pro captions */}
      <CapCutCaptions config={project.captions} positionPreset={captionPos} />

      {/* Progress bar & animated badges */}
      <OverlayElements
        showProgressBar={project.showProgressBar}
        totalFrames={totalFrames}
        overlays={project.overlays}
      />

      {/* Narration / Voiceover */}
      {project.audio.narrationSrc && (
        <Audio
          src={resolveMediaSrc(project.audio.narrationSrc)}
          volume={project.audio.narrationVolume}
        />
      )}

      {/* Background music with automatic speech ducking */}
      {project.audio.musicSrc && (
        <Audio
          src={resolveMediaSrc(project.audio.musicSrc)}
          volume={(f) =>
            computeMusicVolumeAtFrame(f, fps, totalFrames, project.audio, speechWindows)
          }
          loop
        />
      )}

      {/* Synchronized SFX cues */}
      {project.audio.sfx.map((cue) => (
        <Sequence key={cue.id} from={cue.frame} durationInFrames={Math.round(fps * 1.2)}>
          <Audio
            src={resolveMediaSrc(cue.src ?? DEFAULT_SFX_PATHS[cue.type])}
            volume={cue.volume}
          />
        </Sequence>
      ))}
    </AbsoluteFill>
  );
};
