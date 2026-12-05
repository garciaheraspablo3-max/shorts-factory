import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { bundle } from '@remotion/bundler';
import { renderStill, selectComposition } from '@remotion/renderer';
import { LocalMockDriveClient } from '../drive/client';
import { ManifestManager } from '../drive/manifest';
import { runSequentialDrivePipeline } from '../pipeline/runner';
import { listChannels } from '../channels';
import { generateNarrationForMoment } from '../narration/script-and-tts';
import { buildShortProjectForChannel } from '../pipeline/channel-adapter';
import { ensureDemoAssets } from '../engine/ffmpeg-pipeline';
import { findBrowserExecutable } from './browser-utils';

function makeTestVideo(outPath: string, durationSec: number, colorHex: string): void {
  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  execFileSync(
    'ffmpeg',
    [
      '-y',
      '-f',
      'lavfi',
      '-i',
      `color=c=${colorHex}:s=540x960:r=30:d=${durationSec}`,
      '-f',
      'lavfi',
      '-i',
      `aevalsrc=0.15*sin(2*PI*110*t):s=48000:d=${durationSec}`,
      '-c:v',
      'libx264',
      '-pix_fmt',
      'yuv420p',
      '-g',
      '15',
      '-preset',
      'ultrafast',
      '-c:a',
      'aac',
      outPath,
    ],
    { stdio: 'ignore' }
  );
}

async function main(): Promise<void> {
  const rootDir = process.cwd();
  const mockDriveRoot = path.join(rootDir, 'tmp', 'mock-drive');
  const manifestPath = path.join(rootDir, 'tmp', 'test_drive_manifest.json');
  const publicDir = path.join(rootDir, 'public');

  fs.rmSync(mockDriveRoot, { recursive: true, force: true });
  fs.rmSync(manifestPath, { force: true });

  ensureDemoAssets(publicDir);

  const drive = new LocalMockDriveClient(mockDriveRoot);
  const folders = await drive.ensureFolderStructure();

  // Seed 2 inbox videos for 2 distinct channels (ZONGIRASOL & GTA COMPARISONS)
  makeTestVideo(path.join(folders.inboxId, 'pvz_zombie_surprise.mp4'), 10, '#166534');
  makeTestVideo(path.join(folders.inboxId, 'gta_iv_vs_gta_v_comparison.mp4'), 10, '#1e293b');

  const manifest = new ManifestManager(manifestPath);

  console.log('[E2E 1/3] Running sequential Drive pipeline (Run 1)...');
  const run1 = await runSequentialDrivePipeline(drive, manifest, {
    workDir: path.join(rootDir, 'tmp', 'e2e-work'),
    selectionOptions: { minScore: 40, minDurationSec: 6 },
  });
  console.log('Run 1 summary:', run1);

  assert.equal(run1.detected, 2, 'Should detect 2 inbox videos');
  assert.equal(run1.processed, 2, 'Should process 2 videos sequentially');
  assert.ok(run1.shortsGenerated >= 2, 'Should generate at least 2 Shorts');
  assert.equal(run1.failed, 0, 'Should have 0 failures');

  // Verify outputs in respective channel folders
  const pvzOut = fs.readdirSync(folders.outputsByChannel.zongirasol);
  const gtaCompOut = fs.readdirSync(folders.outputsByChannel['gta-comparisons']);
  assert.ok(pvzOut.some((f) => f.endsWith('.mp4')), 'ZONGIRASOL output MP4 missing');
  assert.ok(pvzOut.some((f) => f.endsWith('.srt')), 'ZONGIRASOL output SRT missing');
  assert.ok(gtaCompOut.some((f) => f.endsWith('.mp4')), 'GTA COMPARISONS output MP4 missing');

  // Verify Run 2 produces zero duplicates (even if files were still visible in inbox)
  console.log('[E2E 2/3] Verifying idempotency (Run 2)...');
  const run2 = await runSequentialDrivePipeline(drive, manifest, {
    workDir: path.join(rootDir, 'tmp', 'e2e-work'),
  });
  assert.equal(run2.processed, 0, 'Run 2 must not re-process');
  assert.equal(run2.shortsGenerated, 0, 'Run 2 must not duplicate Shorts');

  // Render preview stills for ALL 5 channels to verify distinct visual identities
  console.log('[E2E 3/3] Rendering preview stills for all 5 channels...');
  const previewDir = path.join(rootDir, 'out', 'channel-previews');
  fs.mkdirSync(previewDir, { recursive: true });
  const serveUrl = await bundle({ entryPoint: path.join(rootDir, 'src/index.ts'), publicDir });
  const browserExecutable = findBrowserExecutable();

  for (let i = 0; i < listChannels().length; i++) {
    const ch = listChannels()[i];
    const moment = {
      id: `sample-${ch.id}`,
      sourceFileName: `${ch.id}_sample.mp4`,
      startSec: 0,
      endSec: 4,
      durationSec: 4,
      description: 'Sample preview',
      scores: { visualInterest: 80, hookPotential: 80, clarity: 80, entertainment: 80, standalone: 80, overall: 80 },
      reason: 'Preview',
      recommendedChannel: ch.id,
      contentType: ch.contentMode === 'comparison-silent' ? ('comparison' as const) : ('narrated' as const),
    };
    const narration = generateNarrationForMoment({
      channel: ch,
      moment,
      publicDir,
      assetKey: `preview_${ch.id}`,
    });
    const project = buildShortProjectForChannel({
      channel: ch,
      moment,
      sourceVideoRelPath: `clips/clip-${(i % 4) + 1}.mp4`,
      narration,
      shortId: `preview-${ch.id}`,
    });
    const composition = await selectComposition({
      serveUrl,
      id: 'ShortVideo',
      inputProps: { project },
      browserExecutable,
    });
    await renderStill({
      composition,
      serveUrl,
      frame: 45,
      output: path.join(previewDir, `${ch.id}.png`),
      inputProps: { project },
      browserExecutable,
    });
  }

  console.log('E2E Drive + 5-Channel verification PASSED!');
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
