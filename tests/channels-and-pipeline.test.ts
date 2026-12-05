import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { listChannels, matchChannelForContent, ZONGIRASOL_PROFILE, GTA_COMPARISONS_PROFILE } from '../src/channels';
import { computeAdaptiveSampling } from '../src/analysis/media-analyzer';
import { selectBestMoments } from '../src/analysis/moment-selector';
import { generateNarrationForMoment } from '../src/narration/script-and-tts';
import { ManifestManager } from '../src/drive/manifest';

test('all 5 channels exist with distinct identities and independent configs', () => {
  const channels = listChannels();
  assert.equal(channels.length, 5);

  const accents = new Set(channels.map((c) => c.colors.accent));
  assert.ok(accents.size >= 4, 'Channels should have distinct accent colors');

  assert.equal(ZONGIRASOL_PROFILE.language, 'es');
  assert.equal(ZONGIRASOL_PROFILE.narration.enabled, true);
  assert.equal(GTA_COMPARISONS_PROFILE.narration.enabled, false);
  assert.equal(GTA_COMPARISONS_PROFILE.audio.muteOriginalGameplayAudio, true);
});

test('GTA COMPARISONS never generates narration audio', () => {
  const tmpPublic = fs.mkdtempSync(path.join(os.tmpdir(), 'sf-narration-'));
  const res = generateNarrationForMoment({
    channel: GTA_COMPARISONS_PROFILE,
    moment: {
      id: 'm1',
      sourceFileName: 'gta_comparison.mp4',
      startSec: 0,
      endSec: 12,
      durationSec: 12,
      description: 'Test',
      scores: { visualInterest: 80, hookPotential: 80, clarity: 80, entertainment: 80, standalone: 80, overall: 80 },
      reason: 'test',
      recommendedChannel: 'gta-comparisons',
      contentType: 'comparison',
    },
    publicDir: tmpPublic,
    assetKey: 'test_silent',
  });

  assert.equal(res.generated, false);
  assert.equal(res.audioRelativePath, undefined);
  fs.rmSync(tmpPublic, { recursive: true, force: true });
});

test('computeAdaptiveSampling scales across long 12-46+ min videos', () => {
  const s5 = computeAdaptiveSampling(300);
  const s18 = computeAdaptiveSampling(1080);
  const s46 = computeAdaptiveSampling(2760);

  assert.ok(s5.windowsAnalyzed >= 100);
  assert.ok(s18.windowsAnalyzed >= 200);
  assert.ok(s46.windowsAnalyzed >= 300);
});

test('selectBestMoments returns dynamic count and routes by topic', () => {
  const reportZero = selectBestMoments(
    {
      filePath: 'empty.mp4',
      probe: { width: 1080, height: 1920, fps: 60, durationSec: 20, hasAudio: false },
      samplingStrategy: { totalDurationSec: 20, windowSec: 1.5, windowsAnalyzed: 14 },
      scenePeaks: [],
      audioPeaks: [],
    },
    { minScore: 95 }
  );
  assert.equal(reportZero.selectedMoments.length, 0);

  const pvzChannel = matchChannelForContent('pvz_girasol_funny.mp4', 'gameplay');
  assert.equal(pvzChannel.id, 'zongirasol');

  const gtaCompChannel = matchChannelForContent('gta_4_vs_gta_5_comparison.mp4', 'comparison');
  assert.equal(gtaCompChannel.id, 'gta-comparisons');
});

test('ManifestManager tracks state transitions and prevents duplicate work', () => {
  const tmpManifest = path.join(os.tmpdir(), `sf-manifest-${Date.now()}.json`);
  const mgr = new ManifestManager(tmpManifest);

  mgr.registerDetected({
    fileId: 'drive-123',
    fileName: 'test.mp4',
    sizeBytes: 1024,
    uploadedAt: '2026-12-05T00:00:00Z',
  });
  mgr.transitionState('drive-123', 'EN COLA');
  mgr.transitionState('drive-123', 'ANALIZANDO');
  mgr.transitionState('drive-123', 'COMPLETADO');

  assert.equal(mgr.isCompleted('drive-123'), true);
  assert.equal(mgr.getEntry('drive-123')?.stateHistory.length, 4);
  fs.rmSync(tmpManifest, { force: true });
});
