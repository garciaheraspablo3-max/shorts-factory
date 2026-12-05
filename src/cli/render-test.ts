import fs from 'node:fs';
import path from 'node:path';
import { bundle } from '@remotion/bundler';
import { renderMedia, renderStill, selectComposition } from '@remotion/renderer';
import { createDemoProject } from '../presets/demo-project';
import { checkFfmpegAvailability, ensureDemoAssets, probeMedia } from '../engine/ffmpeg-pipeline';
import { findBrowserExecutable } from './browser-utils';

async function main(): Promise<void> {
  const ff = checkFfmpegAvailability();
  if (!ff.ffmpeg || !ff.ffprobe) {
    throw new Error(`FFmpeg/FFprobe not found in PATH: ${JSON.stringify(ff)}`);
  }

  const rootDir = process.cwd();
  const publicDir = path.join(rootDir, 'public');
  const outDir = path.join(rootDir, 'out');
  fs.mkdirSync(outDir, { recursive: true });

  console.log('[1/4] Generating procedural SFX, beat, and 1080x1920@60fps demo clips...');
  ensureDemoAssets(publicDir);

  const project = createDemoProject();
  console.log(
    `[2/4] Bundling Remotion composition (${project.width}x${project.height} @ ${project.fps}fps)...`
  );
  const serveUrl = await bundle({
    entryPoint: path.join(rootDir, 'src/index.ts'),
    publicDir,
  });

  const browserExecutable = findBrowserExecutable();
  if (browserExecutable) {
    console.log(`Using local browser: ${browserExecutable}`);
  }

  const composition = await selectComposition({
    serveUrl,
    id: 'ShortVideo',
    inputProps: { project },
    browserExecutable,
  });

  const outputMp4 = path.join(outDir, 'test-short.mp4');
  console.log(`[3/4] Rendering ${composition.durationInFrames} frames to ${outputMp4}...`);

  await renderMedia({
    composition,
    serveUrl,
    codec: 'h264',
    outputLocation: outputMp4,
    inputProps: { project },
    pixelFormat: 'yuv420p',
    crf: 18,
    browserExecutable,
  });

  // Render 2 key preview stills for visual verification
  await renderStill({
    composition,
    serveUrl,
    frame: 55,
    output: path.join(outDir, 'preview-hook.png'),
    inputProps: { project },
    browserExecutable,
  });

  await renderStill({
    composition,
    serveUrl,
    frame: 170,
    output: path.join(outDir, 'preview-impact.png'),
    inputProps: { project },
    browserExecutable,
  });

  console.log('[4/4] Verifying rendered MP4 via ffprobe...');
  const probed = probeMedia(outputMp4);
  console.log('Probe result:', probed);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
