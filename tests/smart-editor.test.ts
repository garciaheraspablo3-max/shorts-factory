import test from 'node:test';
import assert from 'node:assert/strict';
import { ShortProjectSchema } from '../src/types/timeline';
import {
  calculateTotalFrames,
  planSmartEdit,
  resolveCaptionPosition,
} from '../src/engine/smart-editor';
import { computeMusicVolumeAtFrame, extractSpeechWindows } from '../src/engine/audio-mixer';

test('planSmartEdit never repeats consecutive transitions and enriches peak moments', () => {
  const raw = ShortProjectSchema.parse({
    id: 'test-1',
    title: 'Test',
    personality: 'high-energy',
    clips: [
      { id: 'c1', src: 'clips/clip-1.mp4', durationFrames: 120, importance: 'normal' },
      { id: 'c2', src: 'clips/clip-2.mp4', durationFrames: 120, importance: 'peak' },
      { id: 'c3', src: 'clips/clip-3.mp4', durationFrames: 120, importance: 'calm' },
      { id: 'c4', src: 'clips/clip-4.mp4', durationFrames: 120, importance: 'high' },
    ],
  });

  const planned = planSmartEdit(raw);

  // Consecutive transitions must differ
  for (let i = 0; i < planned.clips.length - 2; i++) {
    assert.notEqual(
      planned.clips[i].transitionOut.type,
      planned.clips[i + 1].transitionOut.type,
      'Adjacent transitions should not repeat'
    );
  }

  // Last clip has no transitionOut
  assert.equal(planned.clips[planned.clips.length - 1].transitionOut.type, 'none');

  // Peak clip gets shake, flash, motionBlur, and SFX boom
  const peakClip = planned.clips[1];
  assert.ok(peakClip.effects.cameraShake, 'Peak clip should have cameraShake');
  assert.ok(peakClip.effects.flashImpact, 'Peak clip should have flashImpact');
  assert.equal(peakClip.effects.motionBlur, true);
  assert.ok(
    planned.audio.sfx.some((s) => s.type === 'boom'),
    'Peak clip should generate boom SFX'
  );

  // Calm clip stays clean
  const calmClip = planned.clips[2];
  assert.equal(calmClip.effects.cameraShake, undefined);
  assert.equal(calmClip.effects.flashImpact, undefined);
});

test('resolveCaptionPosition avoids bottom focal region', () => {
  const bottomClip = ShortProjectSchema.shape.clips.element.parse({
    id: 'b1',
    src: 'clips/clip-1.mp4',
    durationFrames: 60,
    focalRegion: 'bottom',
  });
  const centerClip = ShortProjectSchema.shape.clips.element.parse({
    id: 'c1',
    src: 'clips/clip-1.mp4',
    durationFrames: 60,
    focalRegion: 'center',
  });

  assert.equal(resolveCaptionPosition(bottomClip), 'center-dynamic');
  assert.equal(resolveCaptionPosition(centerClip), 'bottom-safe');
});

test('computeMusicVolumeAtFrame ducks during speech and fades at boundaries', () => {
  const windows = extractSpeechWindows(
    [
      { text: 'HELLO', startMs: 1000, endMs: 1400, importance: 'normal' },
      { text: 'WORLD', startMs: 1500, endMs: 2000, importance: 'emphasis' },
    ],
    60
  );
  assert.equal(windows.length, 1);

  const audioCfg = {
    musicVolume: 0.5,
    duckingAmount: 0.7,
    narrationVolume: 1,
    sfx: [],
  };

  const silentVol = computeMusicVolumeAtFrame(30, 60, 300, audioCfg, windows);
  const duckedVol = computeMusicVolumeAtFrame(90, 60, 300, audioCfg, windows);

  assert.ok(silentVol > 0.45, `Expected full volume outside speech, got ${silentVol}`);
  assert.ok(duckedVol < 0.2, `Expected ducked volume during speech, got ${duckedVol}`);
});

test('calculateTotalFrames subtracts transition overlaps', () => {
  const clips = [
    ShortProjectSchema.shape.clips.element.parse({
      id: 'a',
      src: 'a.mp4',
      durationFrames: 100,
      transitionOut: { type: 'fade', durationFrames: 10 },
    }),
    ShortProjectSchema.shape.clips.element.parse({
      id: 'b',
      src: 'b.mp4',
      durationFrames: 100,
      transitionOut: { type: 'none', durationFrames: 0 },
    }),
  ];
  assert.equal(calculateTotalFrames(clips), 190);
});
