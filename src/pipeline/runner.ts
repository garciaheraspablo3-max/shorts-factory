import fs from 'node:fs';
import path from 'node:path';
import { bundle } from '@remotion/bundler';
import { renderMedia, selectComposition } from '@remotion/renderer';
import type { DriveClient, DriveFileInfo } from '../drive/client';
import { ManifestManager } from '../drive/manifest';
import { analyzeFullVideo } from '../analysis/media-analyzer';
import { selectBestMoments, type SelectionOptions } from '../analysis/moment-selector';
import { getChannelProfile } from '../channels';
import { generateNarrationForMoment } from '../narration/script-and-tts';
import { buildShortProjectForChannel } from './channel-adapter';
import { ensureDemoAssets } from '../engine/ffmpeg-pipeline';
import { findBrowserExecutable } from '../cli/browser-utils';

export interface PipelineRunSummary {
  detected: number;
  processed: number;
  skippedAlreadyCompleted: number;
  shortsGenerated: number;
  failed: number;
}

export interface PipelineOptions {
  workDir?: string;
  selectionOptions?: SelectionOptions;
}

function buildDescriptiveBaseName(fileName: string, channelId: string, index: number): string {
  const stem = path
    .basename(fileName, path.extname(fileName))
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 36);
  const num = String(index + 1).padStart(2, '0');
  return `${stem || channelId}_${num}`;
}

export async function runSequentialDrivePipeline(
  drive: DriveClient,
  manifest: ManifestManager,
  options: PipelineOptions = {}
): Promise<PipelineRunSummary> {
  const rootDir = process.cwd();
  const publicDir = path.join(rootDir, 'public');
  const workDir = options.workDir ?? path.join(rootDir, 'tmp', 'pipeline');
  fs.mkdirSync(workDir, { recursive: true });

  // Ensure SFX & base audio exist in public/
  ensureDemoAssets(publicDir);

  const folders = await drive.ensureFolderStructure();
  const inboxFiles = await drive.listInboxVideos(folders.inboxId);

  const summary: PipelineRunSummary = {
    detected: inboxFiles.length,
    processed: 0,
    skippedAlreadyCompleted: 0,
    shortsGenerated: 0,
    failed: 0,
  };

  // 1. Detect & enqueue sequentially
  const queue: DriveFileInfo[] = [];
  for (const file of inboxFiles) {
    if (manifest.isCompleted(file.id)) {
      summary.skippedAlreadyCompleted++;
      continue;
    }
    const ready = await drive.isUploadComplete(file);
    if (!ready) continue;

    manifest.registerDetected({
      fileId: file.id,
      fileName: file.name,
      sizeBytes: file.sizeBytes,
      uploadedAt: file.createdTime,
    });
    manifest.transitionState(file.id, 'EN COLA', 'Subida verificada en 01 - INBOX');
    queue.push(file);
  }

  if (queue.length === 0) {
    return summary;
  }

  const browserExecutable = findBrowserExecutable();

  // 2. Process queue sequentially (one video at a time)
  for (const file of queue) {
    const localInboxRel = path.posix.join('inbox_cache', `${file.id}_${file.name}`);
    const localVideoAbs = path.join(publicDir, localInboxRel);

    try {
      await drive.downloadFile(file.id, localVideoAbs);

      // ANALIZANDO
      manifest.transitionState(file.id, 'ANALIZANDO', 'Análisis completo de vídeo con FFmpeg/FFprobe');
      const analysis = analyzeFullVideo(localVideoAbs);

      // SELECCIONANDO MOMENTOS
      manifest.transitionState(file.id, 'SELECCIONANDO MOMENTOS', 'Evaluando candidatos y puntuaciones');
      const report = selectBestMoments(analysis, options.selectionOptions);

      manifest.updateAnalysisStats(file.id, {
        durationSec: analysis.probe.durationSec,
        detectedMomentsCount: report.detectedCandidates.length,
        selectedMomentsCount: report.selectedMoments.length,
      });

      // Upload analysis report to 04 - REPORTS/
      const reportJsonPath = path.join(workDir, `${file.id}_analysis_report.json`);
      fs.writeFileSync(reportJsonPath, JSON.stringify(report, null, 2), 'utf8');
      await drive.uploadFile({
        localPath: reportJsonPath,
        fileName: `${path.basename(file.name, path.extname(file.name))}_report.json`,
        parentFolderId: folders.reportsId,
        mimeType: 'application/json',
      });

      let primaryChannelFolder = 'GENERAL';

      // Pre-generate narration & projects for all selected moments so public/ is complete before bundling
      const preparedShorts: Array<{
        moment: (typeof report.selectedMoments)[number];
        channel: ReturnType<typeof getChannelProfile>;
        shortKey: string;
        baseName: string;
        narration: ReturnType<typeof generateNarrationForMoment>;
        project: ReturnType<typeof buildShortProjectForChannel>;
      }> = [];

      for (let i = 0; i < report.selectedMoments.length; i++) {
        const moment = report.selectedMoments[i];
        const channel = getChannelProfile(moment.recommendedChannel);
        primaryChannelFolder = channel.driveOutputFolder;
        const shortKey = `${file.id}:${moment.id}:${channel.id}`;

        if (manifest.hasGeneratedShort(file.id, shortKey)) {
          continue;
        }

        const baseName = buildDescriptiveBaseName(file.name, channel.id, i);

        // GENERANDO GUIÓN / VOZ
        if (channel.narration.enabled) {
          manifest.transitionState(file.id, 'GENERANDO GUIÓN', `${channel.name} — ${moment.id}`);
          manifest.transitionState(file.id, 'GENERANDO VOZ', `${channel.narration.provider} (${channel.narration.voiceId})`);
        }
        const narration = generateNarrationForMoment({
          channel,
          moment,
          publicDir,
          assetKey: `${file.id}_${baseName}`,
        });

        // EDITANDO
        manifest.transitionState(file.id, 'EDITANDO', `Aplicando perfil ${channel.name}`);
        const project = buildShortProjectForChannel({
          channel,
          moment,
          sourceVideoRelPath: localInboxRel,
          narration,
          shortId: baseName,
        });

        preparedShorts.push({ moment, channel, shortKey, baseName, narration, project });
      }

      const serveUrl =
        preparedShorts.length > 0
          ? await bundle({
              entryPoint: path.join(rootDir, 'src/index.ts'),
              publicDir,
            })
          : '';

      for (const item of preparedShorts) {
        const { moment, channel, shortKey, baseName, narration, project } = item;

        // RENDERIZANDO
        manifest.transitionState(file.id, 'RENDERIZANDO', `${baseName}.mp4 (${project.width}x${project.height}@${project.fps}fps)`);
        const composition = await selectComposition({
          serveUrl,
          id: 'ShortVideo',
          inputProps: { project },
          browserExecutable,
        });

        const outMp4 = path.join(workDir, `${baseName}.mp4`);
        await renderMedia({
          composition,
          serveUrl,
          codec: 'h264',
          outputLocation: outMp4,
          inputProps: { project },
          pixelFormat: 'yuv420p',
          crf: channel.export.crf,
          browserExecutable,
        });

        // SUBIENDO A DRIVE
        manifest.transitionState(file.id, 'SUBIENDO A DRIVE', `03 - OUTPUTS/${channel.driveOutputFolder}/${baseName}.mp4`);
        const targetFolderId = folders.outputsByChannel[channel.id];
        const uploadedMp4 = await drive.uploadFile({
          localPath: outMp4,
          fileName: `${baseName}.mp4`,
          parentFolderId: targetFolderId,
          mimeType: 'video/mp4',
        });

        let subtitleFileId: string | undefined;
        if (narration.srtContent.trim().length > 0) {
          const outSrt = path.join(workDir, `${baseName}.srt`);
          fs.writeFileSync(outSrt, narration.srtContent, 'utf8');
          const uploadedSrt = await drive.uploadFile({
            localPath: outSrt,
            fileName: `${baseName}.srt`,
            parentFolderId: targetFolderId,
            mimeType: 'text/plain',
          });
          subtitleFileId = uploadedSrt.id;
        }

        const metaPath = path.join(workDir, `${baseName}_info.json`);
        fs.writeFileSync(
          metaPath,
          JSON.stringify(
            {
              channel: channel.name,
              moment,
              quality: {
                resolution: `${project.width}x${project.height}`,
                fps: project.fps,
                personality: project.personality,
              },
            },
            null,
            2
          ),
          'utf8'
        );
        const uploadedMeta = await drive.uploadFile({
          localPath: metaPath,
          fileName: `${baseName}_info.json`,
          parentFolderId: targetFolderId,
          mimeType: 'application/json',
        });

        manifest.addGeneratedShort(file.id, {
          shortKey,
          channelId: channel.id,
          fileName: uploadedMp4.name,
          outputFileId: uploadedMp4.id,
          subtitleFileId,
          reportFileId: uploadedMeta.id,
          durationSec: moment.durationSec,
          createdAt: new Date().toISOString(),
        });
        summary.shortsGenerated++;
      }

      // Move source video to 02 - PROCESSED/<YYYY-MM-DD>/<CHANNEL>/
      const dateFolder = new Date().toISOString().slice(0, 10);
      await drive.moveFile(
        file.id,
        folders.inboxId,
        folders.processedId,
        `${dateFolder}/${primaryChannelFolder}`
      );

      manifest.transitionState(
        file.id,
        'COMPLETADO',
        `Generados ${report.selectedMoments.length} Shorts`
      );
      summary.processed++;
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      manifest.transitionState(file.id, 'ERROR', msg);
      summary.failed++;

      const errReport = path.join(workDir, `${file.id}_error.json`);
      fs.writeFileSync(
        errReport,
        JSON.stringify({ fileId: file.id, fileName: file.name, error: msg, at: new Date().toISOString() }, null, 2),
        'utf8'
      );
      await drive.uploadFile({
        localPath: errReport,
        fileName: `${file.name}_error.json`,
        parentFolderId: folders.failedId,
        mimeType: 'application/json',
      });
      await drive.moveFile(file.id, folders.inboxId, folders.failedId);
    } finally {
      if (fs.existsSync(localVideoAbs)) {
        fs.rmSync(localVideoAbs, { force: true });
      }
    }
  }

  return summary;
}
