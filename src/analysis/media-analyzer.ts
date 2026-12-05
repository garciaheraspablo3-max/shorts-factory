import { execFileSync } from 'node:child_process';
import { probeMedia, type MediaProbeResult } from '../engine/ffmpeg-pipeline';

export interface ScenePeak {
  timeSec: number;
  score: number;
}

export interface AudioPeak {
  timeSec: number;
  rmsDb: number;
}

export interface FullVideoAnalysis {
  filePath: string;
  probe: MediaProbeResult;
  samplingStrategy: {
    totalDurationSec: number;
    windowSec: number;
    windowsAnalyzed: number;
  };
  scenePeaks: ScenePeak[];
  audioPeaks: AudioPeak[];
}

/**
 * Computes an adaptive sampling window across the entire video duration
 * so 5-min, 18-min, 32-min, or 46+ min videos are all analyzed end-to-end.
 */
export function computeAdaptiveSampling(durationSec: number): {
  windowSec: number;
  windowsAnalyzed: number;
} {
  if (durationSec <= 0) return { windowSec: 2, windowsAnalyzed: 0 };
  if (durationSec <= 120) return { windowSec: 1.5, windowsAnalyzed: Math.ceil(durationSec / 1.5) };
  if (durationSec <= 600) return { windowSec: 3, windowsAnalyzed: Math.ceil(durationSec / 3) };
  if (durationSec <= 1800) return { windowSec: 5, windowsAnalyzed: Math.ceil(durationSec / 5) };
  return { windowSec: 8, windowsAnalyzed: Math.ceil(durationSec / 8) };
}

function detectScenePeaksFfmpeg(filePath: string, durationSec: number): ScenePeak[] {
  // Use FFmpeg scdet across the entire file without cutting off early
  // Downscale to 320px wide & sample at 2fps for fast full-video scanning
  try {
    const output = execFileSync(
      'ffmpeg',
      [
        '-i',
        filePath,
        '-vf',
        'fps=2,scale=320:-1,scdet=threshold=14:sc_pass=0',
        '-f',
        'null',
        '-',
      ],
      { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }
    );
    return parseSceneLogs(output, durationSec);
  } catch (err: unknown) {
    // ffmpeg writes filter logs to stderr even on exit 0; catch handles non-zero if any
    const stderr = (err as { stderr?: string })?.stderr ?? '';
    return parseSceneLogs(stderr, durationSec);
  }
}

function parseSceneLogs(logs: string, durationSec: number): ScenePeak[] {
  const peaks: ScenePeak[] = [];
  const regex = /lavfi\.scd\.score:\s*([\d.]+),\s*lavfi\.scd\.time:\s*([\d.]+)/g;
  let match: RegExpExecArray | null;
  while ((match = regex.exec(logs)) !== null) {
    const score = Number(match[1]);
    const timeSec = Number(match[2]);
    if (Number.isFinite(score) && Number.isFinite(timeSec) && timeSec <= durationSec) {
      peaks.push({ timeSec, score: Math.min(100, score) });
    }
  }
  return peaks;
}

function detectAudioPeaksFfmpeg(filePath: string): AudioPeak[] {
  try {
    const res = execFileSync(
      'ffmpeg',
      [
        '-i',
        filePath,
        '-af',
        'astats=metadata=1:reset=30,ametadata=print:key=lavfi.astats.Overall.RMS_level',
        '-f',
        'null',
        '-',
      ],
      { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }
    );
    return parseAudioLogs(res);
  } catch (err: unknown) {
    const stderr = (err as { stderr?: string })?.stderr ?? '';
    return parseAudioLogs(stderr);
  }
}

function parseAudioLogs(logs: string): AudioPeak[] {
  const peaks: AudioPeak[] = [];
  const lines = logs.split(/\r?\n/);
  let currentTime = 0;

  for (const line of lines) {
    const timeMatch = /pts_time:([\d.]+)/.exec(line);
    if (timeMatch) {
      currentTime = Number(timeMatch[1]);
    }
    const rmsMatch = /lavfi\.astats\.Overall\.RMS_level=(-?[\d.]+)/.exec(line);
    if (rmsMatch) {
      const rmsDb = Number(rmsMatch[1]);
      if (Number.isFinite(rmsDb)) {
        peaks.push({ timeSec: currentTime, rmsDb });
      }
    }
  }
  return peaks;
}

/**
 * Analyzes the entire video end-to-end using FFprobe + FFmpeg scene & audio telemetry.
 */
export function analyzeFullVideo(filePath: string): FullVideoAnalysis {
  const probe = probeMedia(filePath);
  const { windowSec, windowsAnalyzed } = computeAdaptiveSampling(probe.durationSec);

  const scenePeaks = detectScenePeaksFfmpeg(filePath, probe.durationSec);
  const audioPeaks = probe.hasAudio ? detectAudioPeaksFfmpeg(filePath) : [];

  return {
    filePath,
    probe,
    samplingStrategy: {
      totalDurationSec: probe.durationSec,
      windowSec,
      windowsAnalyzed,
    },
    scenePeaks,
    audioPeaks,
  };
}
