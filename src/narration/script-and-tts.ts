import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import type { ChannelProfile } from '../channels/types';
import type { MomentCandidate } from '../analysis/moment-selector';
import type { WordToken } from '../types/timeline';

export interface NarrationOutput {
  generated: boolean;
  scriptText: string;
  hookText: string;
  audioRelativePath?: string;
  words: WordToken[];
  srtContent: string;
}

function formatSrtTime(ms: number): string {
  const totalSec = Math.floor(ms / 1000);
  const millis = Math.floor(ms % 1000);
  const hours = Math.floor(totalSec / 3600);
  const mins = Math.floor((totalSec % 3600) / 60);
  const secs = totalSec % 60;
  const pad = (n: number, len = 2) => String(n).padStart(len, '0');
  return `${pad(hours)}:${pad(mins)}:${pad(secs)},${pad(millis, 3)}`;
}

export function buildSrtContent(words: WordToken[], wordsPerCue = 4): string {
  if (words.length === 0) return '';
  const lines: string[] = [];
  let cueIndex = 1;

  for (let i = 0; i < words.length; i += wordsPerCue) {
    const chunk = words.slice(i, i + wordsPerCue);
    const startMs = chunk[0].startMs;
    const endMs = chunk[chunk.length - 1].endMs;
    lines.push(String(cueIndex++));
    lines.push(`${formatSrtTime(startMs)} --> ${formatSrtTime(endMs)}`);
    lines.push(chunk.map((w) => w.text).join(' '));
    lines.push('');
  }

  return lines.join('\n');
}

function buildChannelScript(channel: ChannelProfile, moment: MomentCandidate): {
  hook: string;
  body: string;
} {
  if (channel.id === 'zongirasol') {
    return {
      hook: '¡NO VAS A CREER LO QUE ACABA DE PASAR!',
      body: 'Mira este momento épico en el jardín mientras los zombis intentan sobrevivir a esto',
    };
  }
  if (channel.id === 'gta-vi-curiosities') {
    return {
      hook: 'DID YOU NOTICE THIS HIDDEN GTA VI DETAIL?',
      body: 'Look closely at the physics and lighting in this exact frame that almost everyone missed',
    };
  }
  if (channel.id === 'gta-comparisons-voice') {
    return {
      hook: 'GTA COMPARISON YOU NEED TO SEE!',
      body: 'Watch how the realism and engine details changed dramatically between these versions',
    };
  }
  return {
    hook: 'MOST PEOPLE NEVER NOTICE THIS!',
    body: 'Here is the fascinating engineering detail hidden right in front of your eyes',
  };
}

function synthesizeTokens(
  text: string,
  totalDurationMs: number,
  uppercase: boolean
): WordToken[] {
  const rawWords = text.trim().split(/\s+/).filter(Boolean);
  if (rawWords.length === 0) return [];

  const usableMs = Math.max(1500, totalDurationMs - 600);
  const stepMs = usableMs / rawWords.length;

  return rawWords.map((word, idx) => {
    const startMs = Math.round(250 + idx * stepMs);
    const endMs = Math.round(startMs + stepMs * 0.9);
    const clean = uppercase ? word.toUpperCase() : word;
    const isImpact = idx < 3 || word.endsWith('!') || word.length >= 8;
    return {
      text: clean,
      startMs,
      endMs,
      importance: idx === 0 || word.endsWith('!') ? 'impact' : isImpact ? 'emphasis' : 'normal',
    };
  });
}

function synthesizeFallbackNarrationWav(outPath: string, durationSec: number): void {
  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  const safeDur = Math.max(1, Math.min(60, durationSec));
  execFileSync(
    'ffmpeg',
    [
      '-y',
      '-f',
      'lavfi',
      '-i',
      `aevalsrc=0.08*sin(2*PI*240*t)*abs(sin(2*PI*3.5*t)):s=48000:d=${safeDur}`,
      '-af',
      'lowpass=f=900,afade=t=in:st=0:d=0.1,afade=t=out:st=' +
        Math.max(0, safeDur - 0.2) +
        ':d=0.2',
      outPath,
    ],
    { stdio: 'ignore' }
  );
}

/**
 * Generates script, word-level captions, SRT, and narration audio for narrated channels.
 * Respects `channel.narration.enabled === false` (e.g. GTA COMPARISONS) by producing no voice.
 */
export function generateNarrationForMoment(params: {
  channel: ChannelProfile;
  moment: MomentCandidate;
  publicDir: string;
  assetKey: string;
}): NarrationOutput {
  const { channel, moment, publicDir, assetKey } = params;

  if (!channel.narration.enabled || channel.narration.provider === 'none') {
    // Silent / visual-comparison channel: short visual label tokens only, NO voice audio
    const visualLabels = [
      { text: 'GTA IV', startMs: 300, endMs: 2400, importance: 'emphasis' as const },
      { text: 'VS', startMs: 2500, endMs: 3400, importance: 'impact' as const },
      { text: 'GTA V', startMs: 3500, endMs: 6000, importance: 'emphasis' as const },
      { text: 'GTA VI', startMs: 6100, endMs: Math.round(moment.durationSec * 900), importance: 'impact' as const },
    ];
    return {
      generated: false,
      scriptText: '',
      hookText: '',
      words: visualLabels,
      srtContent: buildSrtContent(visualLabels, 1),
    };
  }

  const { hook, body } = buildChannelScript(channel, moment);
  const fullScript = `${hook} ${body}`;
  const words = synthesizeTokens(
    fullScript,
    moment.durationSec * 1000,
    channel.typography.uppercase
  );

  const audioRel = `narration/${assetKey}.wav`;
  const audioAbs = path.join(publicDir, audioRel);
  synthesizeFallbackNarrationWav(audioAbs, moment.durationSec);

  return {
    generated: true,
    scriptText: fullScript,
    hookText: hook,
    audioRelativePath: audioRel,
    words,
    srtContent: buildSrtContent(words, 4),
  };
}
