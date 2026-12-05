import path from 'node:path';
import { matchChannelForContent, type ChannelId } from '../channels';
import type { FullVideoAnalysis } from './media-analyzer';

export type ContentKind = 'narrated' | 'comparison' | 'gameplay';

export interface MomentCandidate {
  id: string;
  sourceFileName: string;
  startSec: number;
  endSec: number;
  durationSec: number;
  description: string;
  scores: {
    visualInterest: number;
    hookPotential: number;
    clarity: number;
    entertainment: number;
    standalone: number;
    overall: number;
  };
  reason: string;
  recommendedChannel: ChannelId;
  contentType: ContentKind;
}

export interface AnalysisReport {
  sourceFileName: string;
  analyzedAt: string;
  totalDurationSec: number;
  windowsAnalyzed: number;
  detectedCandidates: MomentCandidate[];
  selectedMoments: MomentCandidate[];
  rejectedCount: number;
}

export interface SelectionOptions {
  minScore?: number;
  minDurationSec?: number;
  maxDurationSec?: number;
  contentTypeHint?: ContentKind;
  forceChannelId?: ChannelId;
}

/**
 * Scores full-video telemetry windows and selects only genuinely strong,
 * non-overlapping moments (no fixed count: 0 if none qualify, N if N qualify).
 */
export function selectBestMoments(
  analysis: FullVideoAnalysis,
  options: SelectionOptions = {}
): AnalysisReport {
  const fileName = path.basename(analysis.filePath);
  const totalDur = analysis.probe.durationSec;
  const minScore = options.minScore ?? 55;
  const minDur = options.minDurationSec ?? 8;
  const maxDur = options.maxDurationSec ?? 55;

  const contentType: ContentKind =
    options.contentTypeHint ??
    (fileName.toLowerCase().includes('compar') || fileName.toLowerCase().includes(' vs ')
      ? 'comparison'
      : analysis.probe.hasAudio
        ? 'narrated'
        : 'gameplay');

  const channel = options.forceChannelId
    ? options.forceChannelId
    : matchChannelForContent(fileName, contentType).id;

  // Build candidate windows across the ENTIRE duration
  const stepSec = Math.max(4, Math.min(18, Math.round(totalDur / 12) || 6));
  const targetWindow = Math.min(maxDur, Math.max(minDur, Math.min(24, totalDur * 0.65)));

  const candidates: MomentCandidate[] = [];
  let idx = 0;

  for (let t = 0; t + minDur <= totalDur; t += stepSec) {
    idx++;
    const startSec = Math.max(0, Number(t.toFixed(2)));
    const endSec = Math.min(totalDur, Number((t + targetWindow).toFixed(2)));
    const durationSec = Number((endSec - startSec).toFixed(2));
    if (durationSec < minDur) continue;

    // Aggregate scene & audio peaks inside [startSec, endSec]
    const localScenes = analysis.scenePeaks.filter(
      (p) => p.timeSec >= startSec && p.timeSec <= endSec
    );
    const localAudio = analysis.audioPeaks.filter(
      (p) => p.timeSec >= startSec && p.timeSec <= endSec
    );

    const maxScene = localScenes.reduce((m, s) => Math.max(m, s.score), 0);
    const sceneDensity = Math.min(1, localScenes.length / 4);
    const visualInterest = Math.min(100, Math.round(45 + maxScene * 0.35 + sceneDensity * 25));

    const peakRms = localAudio.reduce((m, a) => Math.max(m, a.rmsDb), -50);
    const audioBoost = analysis.probe.hasAudio
      ? Math.max(0, Math.min(35, (peakRms + 40) * 1.1))
      : 18;
    const entertainment = Math.min(100, Math.round(48 + audioBoost + sceneDensity * 18));

    const hookPotential = Math.min(
      100,
      Math.round(visualInterest * 0.55 + entertainment * 0.45)
    );
    const clarity = Math.min(100, Math.round(62 + (durationSec >= 10 ? 18 : 8)));
    const standalone = Math.min(100, Math.round(60 + (durationSec >= 12 ? 20 : 10)));

    const overall = Math.round(
      visualInterest * 0.25 +
        hookPotential * 0.25 +
        entertainment * 0.2 +
        clarity * 0.15 +
        standalone * 0.15
    );

    const reasons: string[] = [];
    if (localScenes.length > 0) reasons.push(`${localScenes.length} cambios de escena`);
    if (audioBoost > 20) reasons.push('pico de energía de audio');
    if (durationSec >= 12) reasons.push('contexto autónomo completo');
    if (reasons.length === 0) reasons.push('continuidad visual estable');

    candidates.push({
      id: `moment-${idx}`,
      sourceFileName: fileName,
      startSec,
      endSec,
      durationSec,
      description: `Segmento ${idx} (${startSec}s - ${endSec}s) en ${fileName}`,
      scores: {
        visualInterest,
        hookPotential,
        clarity,
        entertainment,
        standalone,
        overall,
      },
      reason: reasons.join(', '),
      recommendedChannel: channel,
      contentType,
    });
  }

  // Sort by overall score descending and deduplicate overlapping windows (>40% overlap)
  const sorted = [...candidates].sort((a, b) => b.scores.overall - a.scores.overall);
  const selected: MomentCandidate[] = [];

  for (const cand of sorted) {
    if (cand.scores.overall < minScore) continue;
    const overlaps = selected.some((chosen) => {
      const interStart = Math.max(chosen.startSec, cand.startSec);
      const interEnd = Math.min(chosen.endSec, cand.endSec);
      const inter = Math.max(0, interEnd - interStart);
      return inter / Math.min(chosen.durationSec, cand.durationSec) > 0.4;
    });
    if (!overlaps) {
      selected.push(cand);
    }
  }

  // Sort selected chronologically for clean output numbering
  selected.sort((a, b) => a.startSec - b.startSec);

  return {
    sourceFileName: fileName,
    analyzedAt: new Date().toISOString(),
    totalDurationSec: totalDur,
    windowsAnalyzed: analysis.samplingStrategy.windowsAnalyzed,
    detectedCandidates: candidates,
    selectedMoments: selected,
    rejectedCount: candidates.length - selected.length,
  };
}
