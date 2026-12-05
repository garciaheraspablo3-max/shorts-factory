import React from 'react';
import { Composition } from 'remotion';
import { ShortVideo } from './compositions/ShortVideo';
import { createDemoProject } from './presets/demo-project';
import { calculateTotalFrames } from './engine/smart-editor';
import type { ShortProject } from './types/timeline';

export const RemotionRoot: React.FC = () => {
  const demoProject = createDemoProject();
  const durationInFrames = calculateTotalFrames(demoProject.clips);

  return (
    <Composition
      id="ShortVideo"
      component={ShortVideo}
      durationInFrames={durationInFrames}
      fps={demoProject.fps}
      width={demoProject.width}
      height={demoProject.height}
      defaultProps={{ project: demoProject }}
      calculateMetadata={({ props }: { props: { project: ShortProject } }) => ({
        durationInFrames: calculateTotalFrames(props.project.clips),
        fps: props.project.fps,
        width: props.project.width,
        height: props.project.height,
      })}
    />
  );
};
