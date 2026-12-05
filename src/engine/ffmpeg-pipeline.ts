import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

export interface MediaProbeResult {
  width: number;
  height: number;
  fps: number;
  durationSec: number;
  hasAudio: boolean;
}

export function checkFfmpegAvailability(): { ffmpeg: boolean; ffprobe: boolean } {
  const check = (bin: string): boolean => {
    try {
      execFileSync(bin, ['-version'], { stdio: 'ignore' });
      return true;
    } catch {
      return false;
    }
  };
  return {
    ffmpeg: check('ffmpeg'),
    ffprobe: check('ffprobe'),
  };
}

export function probeMedia(filePath: string): MediaProbeResult {
  const raw = execFileSync(
    'ffprobe',
    ['-v', 'quiet', '-print_format', 'json', '-show_format', '-show_streams', filePath],
    { encoding: 'utf8' }
  );
  const parsed = JSON.parse(raw) as {
    format?: { duration?: string };
    streams?: Array<{
      codec_type?: string;
      width?: number;
      height?: number;
      r_frame_rate?: string;
    }>;
  };

  const videoStream = parsed.streams?.find((s) => s.codec_type === 'video');
  const audioStream = parsed.streams?.find((s) => s.codec_type === 'audio');

  let fps = 60;
  if (videoStream?.r_frame_rate) {
    const [num, den] = videoStream.r_frame_rate.split('/').map(Number);
    if (num && den) fps = Math.round(num / den);
  }

  return {
    width: videoStream?.width ?? 1080,
    height: videoStream?.height ?? 1920,
    fps,
    durationSec: Number(parsed.format?.duration ?? 0),
    hasAudio: Boolean(audioStream),
  };
}

export function normalizeAudioLoudness(
  inputPath: string,
  outputPath: string,
  targetLufs = -14
): void {
  fs.mkdirSync(path.dirname(outputPath), { recursive: true });
  execFileSync(
    'ffmpeg',
    [
      '-y',
      '-i',
      inputPath,
      '-af',
      `loudnorm=I=${targetLufs}:TP=-1.5:LRA=11`,
      '-ar',
      '48000',
      outputPath,
    ],
    { stdio: 'ignore' }
  );
}

function runFfmpeg(args: string[]): void {
  execFileSync('ffmpeg', ['-y', ...args], { stdio: 'ignore' });
}

/**
 * Generates studio-style procedural SFX and 1080x1920@60fps test clips in `publicDir`
 * so the test render pipeline runs deterministically offline.
 */
export function ensureDemoAssets(publicDir: string): {
  sfxDir: string;
  clipsDir: string;
  audioDir: string;
} {
  const sfxDir = path.join(publicDir, 'sfx');
  const clipsDir = path.join(publicDir, 'clips');
  const audioDir = path.join(publicDir, 'audio');

  fs.mkdirSync(sfxDir, { recursive: true });
  fs.mkdirSync(clipsDir, { recursive: true });
  fs.mkdirSync(audioDir, { recursive: true });

  // 1. Whoosh SFX (filtered white noise sweep)
  const whooshPath = path.join(sfxDir, 'whoosh.wav');
  if (!fs.existsSync(whooshPath)) {
    runFfmpeg([
      '-f',
      'lavfi',
      '-i',
      'anoisesrc=d=0.45:c=pink:r=48000',
      '-af',
      'bandpass=f=900:w=600,afade=t=in:st=0:d=0.12,afade=t=out:st=0.22:d=0.23,volume=1.6',
      whooshPath,
    ]);
  }

  // 2. Sub-bass Boom SFX
  const boomPath = path.join(sfxDir, 'boom.wav');
  if (!fs.existsSync(boomPath)) {
    runFfmpeg([
      '-f',
      'lavfi',
      '-i',
      'aevalsrc=sin(2*PI*(110*exp(-6*t))*t)*exp(-4.5*t):s=48000:d=0.7',
      '-af',
      'lowpass=f=220,volume=0.9',
      boomPath,
    ]);
  }

  // 3. UI Pop SFX
  const popPath = path.join(sfxDir, 'pop.wav');
  if (!fs.existsSync(popPath)) {
    runFfmpeg([
      '-f',
      'lavfi',
      '-i',
      'aevalsrc=sin(2*PI*(650+900*exp(-40*t))*t)*exp(-35*t):s=48000:d=0.14',
      popPath,
    ]);
  }

  // 4. Riser SFX
  const riserPath = path.join(sfxDir, 'riser.wav');
  if (!fs.existsSync(riserPath)) {
    runFfmpeg([
      '-f',
      'lavfi',
      '-i',
      'anoisesrc=d=1.0:c=white:r=48000',
      '-af',
      'highpass=f=400,lowpass=f=4000,afade=t=in:st=0:d=0.9,afade=t=out:st=0.92:d=0.08,volume=0.8',
      riserPath,
    ]);
  }

  // 5. Glitch Hit SFX
  const glitchPath = path.join(sfxDir, 'glitch-hit.wav');
  if (!fs.existsSync(glitchPath)) {
    runFfmpeg([
      '-f',
      'lavfi',
      '-i',
      'aevalsrc=sin(2*PI*180*t)*sin(2*PI*47*t)*exp(-14*t):s=48000:d=0.25',
      '-af',
      'highpass=f=120,volume=1.1',
      glitchPath,
    ]);
  }

  // 6. Rhythmic background beat (120 BPM pulse, 12s)
  const musicPath = path.join(audioDir, 'bg-beat.wav');
  if (!fs.existsSync(musicPath)) {
    runFfmpeg([
      '-f',
      'lavfi',
      '-i',
      'aevalsrc=(sin(2*PI*55*t)*exp(-8*(t-floor(t*2)/2))+0.3*sin(2*PI*220*t)*exp(-14*(t+0.25-floor((t+0.25)*2)/2))):s=48000:d=12',
      '-af',
      'lowpass=f=1400,volume=0.7',
      musicPath,
    ]);
  }

  // 7. Four distinct 1080x1920 @ 60fps procedural video clips (3s each)
  // Compute geq at 270x480 then scale up 4x for fast generation
  const clipSpecs = [
    {
      name: 'clip-1.mp4',
      filter:
        'color=c=#0f172a:s=270x480:r=60:d=3,geq=r=\'clip(18+40*sin(X/22+T*3),0,255)\':g=\'clip(28+60*cos(Y/30-T*2),0,255)\':b=\'clip(95+110*sin((X+Y)/40+T*4),0,255)\',scale=1080:1920:flags=bilinear',
    },
    {
      name: 'clip-2.mp4',
      filter:
        'color=c=#1a0b2e:s=270x480:r=60:d=3,geq=r=\'clip(140+90*sin(X/20-T*5),0,255)\':g=\'clip(25+45*sin(Y/25+T*3),0,255)\':b=\'clip(110+95*cos((X-Y)/35+T*4),0,255)\',scale=1080:1920:flags=bilinear',
    },
    {
      name: 'clip-3.mp4',
      filter:
        'color=c=#082f49:s=270x480:r=60:d=3,geq=r=\'clip(20+50*cos(Y/28+T*6),0,255)\':g=\'clip(130+95*sin(X/24+T*4),0,255)\':b=\'clip(160+80*sin((X+Y)/30-T*5),0,255)\',scale=1080:1920:flags=bilinear',
    },
    {
      name: 'clip-4.mp4',
      filter:
        'color=c=#18181b:s=270x480:r=60:d=3,geq=r=\'clip(180+65*sin((X+Y)/32+T*3),0,255)\':g=\'clip(95+65*cos(X/25-T*4),0,255)\':b=\'clip(25+40*sin(Y/22+T*2),0,255)\',scale=1080:1920:flags=bilinear',
    },
  ];

  for (const spec of clipSpecs) {
    const clipPath = path.join(clipsDir, spec.name);
    if (!fs.existsSync(clipPath)) {
      runFfmpeg([
        '-f',
        'lavfi',
        '-i',
        spec.filter,
        '-c:v',
        'libx264',
        '-pix_fmt',
        'yuv420p',
        '-g',
        '15',
        '-preset',
        'ultrafast',
        clipPath,
      ]);
    }
  }

  return { sfxDir, clipsDir, audioDir };
}
