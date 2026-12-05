import fs from 'node:fs';
import path from 'node:path';
import { bundle } from '@remotion/bundler';
import { renderMedia, selectComposition } from '@remotion/renderer';
import { ShortProjectSchema } from '../types/timeline';
import { planSmartEdit } from '../engine/smart-editor';
import { findBrowserExecutable } from './browser-utils';

export async function renderShortFromJson(inputJsonPath: string, outputMp4Path: string): Promise<void> {
  const rawJson = JSON.parse(fs.readFileSync(inputJsonPath, 'utf8'));
  const parsed = ShortProjectSchema.parse(rawJson);
  const project = planSmartEdit(parsed);

  const entryPoint = path.resolve(process.cwd(), 'src/index.ts');
  const publicDir = path.resolve(process.cwd(), 'public');

  const serveUrl = await bundle({
    entryPoint,
    publicDir: fs.existsSync(publicDir) ? publicDir : undefined,
  });

  const browserExecutable = findBrowserExecutable();

  const composition = await selectComposition({
    serveUrl,
    id: 'ShortVideo',
    inputProps: { project },
    browserExecutable,
  });

  fs.mkdirSync(path.dirname(outputMp4Path), { recursive: true });

  await renderMedia({
    composition,
    serveUrl,
    codec: 'h264',
    outputLocation: outputMp4Path,
    inputProps: { project },
    pixelFormat: 'yuv420p',
    crf: 18,
    browserExecutable,
  });
}

if (require.main === module) {
  const [, , inputArg, outputArg] = process.argv;
  if (!inputArg) {
    console.error('Usage: tsx src/cli/render.ts <project.json> [output.mp4]');
    process.exit(1);
  }
  const outPath = outputArg ?? path.resolve(process.cwd(), 'out/short.mp4');
  renderShortFromJson(path.resolve(inputArg), path.resolve(outPath))
    .then(() => {
      console.log(`Rendered successfully to ${outPath}`);
    })
    .catch((err) => {
      console.error(err);
      process.exit(1);
    });
}
