import fs from 'node:fs';
import path from 'node:path';
import { z } from 'zod';
import { ChannelIdSchema } from '../channels/types';

export const ProcessingStateSchema = z.enum([
  'DETECTADO',
  'EN COLA',
  'ANALIZANDO',
  'SELECCIONANDO MOMENTOS',
  'GENERANDO GUIÓN',
  'GENERANDO VOZ',
  'EDITANDO',
  'RENDERIZANDO',
  'SUBIENDO A DRIVE',
  'COMPLETADO',
  'ERROR',
]);

export type ProcessingState = z.infer<typeof ProcessingStateSchema>;

export const StateTransitionSchema = z.object({
  state: ProcessingStateSchema,
  timestamp: z.string(),
  detail: z.string().optional(),
});

export const GeneratedShortRecordSchema = z.object({
  shortKey: z.string(),
  channelId: ChannelIdSchema,
  fileName: z.string(),
  outputFileId: z.string(),
  subtitleFileId: z.string().optional(),
  reportFileId: z.string().optional(),
  durationSec: z.number(),
  createdAt: z.string(),
});

export type GeneratedShortRecord = z.infer<typeof GeneratedShortRecordSchema>;

export const ManifestEntrySchema = z.object({
  fileId: z.string(),
  fileName: z.string(),
  sizeBytes: z.number().default(0),
  durationSec: z.number().optional(),
  uploadedAt: z.string(),
  analyzedAt: z.string().optional(),
  state: ProcessingStateSchema,
  stateHistory: z.array(StateTransitionSchema).default([]),
  detectedMomentsCount: z.number().int().default(0),
  selectedMomentsCount: z.number().int().default(0),
  generatedShorts: z.array(GeneratedShortRecordSchema).default([]),
  errors: z.array(z.string()).default([]),
  updatedAt: z.string(),
});

export type ManifestEntry = z.infer<typeof ManifestEntrySchema>;

export const DriveManifestSchema = z.object({
  version: z.literal(2).default(2),
  updatedAt: z.string(),
  entries: z.record(z.string(), ManifestEntrySchema).default({}),
});

export type DriveManifest = z.infer<typeof DriveManifestSchema>;

export class ManifestManager {
  private manifestPath: string;
  private data: DriveManifest;

  constructor(manifestPath = path.resolve(process.cwd(), 'drive_manifest.json')) {
    this.manifestPath = manifestPath;
    this.data = this.load();
  }

  private load(): DriveManifest {
    if (!fs.existsSync(this.manifestPath)) {
      return {
        version: 2,
        updatedAt: new Date().toISOString(),
        entries: {},
      };
    }
    const raw = JSON.parse(fs.readFileSync(this.manifestPath, 'utf8'));
    return DriveManifestSchema.parse(raw);
  }

  save(): void {
    this.data.updatedAt = new Date().toISOString();
    fs.mkdirSync(path.dirname(this.manifestPath), { recursive: true });
    fs.writeFileSync(this.manifestPath, JSON.stringify(this.data, null, 2), 'utf8');
  }

  getEntry(fileId: string): ManifestEntry | undefined {
    return this.data.entries[fileId];
  }

  isCompleted(fileId: string): boolean {
    return this.data.entries[fileId]?.state === 'COMPLETADO';
  }

  hasGeneratedShort(fileId: string, shortKey: string): boolean {
    const entry = this.data.entries[fileId];
    if (!entry) return false;
    return entry.generatedShorts.some((s) => s.shortKey === shortKey);
  }

  registerDetected(params: {
    fileId: string;
    fileName: string;
    sizeBytes: number;
    uploadedAt: string;
  }): ManifestEntry {
    const existing = this.data.entries[params.fileId];
    if (existing) return existing;

    const now = new Date().toISOString();
    const entry: ManifestEntry = {
      fileId: params.fileId,
      fileName: params.fileName,
      sizeBytes: params.sizeBytes,
      uploadedAt: params.uploadedAt,
      state: 'DETECTADO',
      stateHistory: [{ state: 'DETECTADO', timestamp: now }],
      detectedMomentsCount: 0,
      selectedMomentsCount: 0,
      generatedShorts: [],
      errors: [],
      updatedAt: now,
    };
    this.data.entries[params.fileId] = entry;
    this.save();
    return entry;
  }

  transitionState(fileId: string, state: ProcessingState, detail?: string): void {
    const entry = this.data.entries[fileId];
    if (!entry) {
      throw new Error(`Manifest entry not found for fileId=${fileId}`);
    }
    const now = new Date().toISOString();
    entry.state = state;
    entry.updatedAt = now;
    entry.stateHistory.push({ state, timestamp: now, detail });
    if (state === 'ERROR' && detail) {
      entry.errors.push(detail);
    }
    this.save();
  }

  updateAnalysisStats(
    fileId: string,
    stats: { durationSec: number; detectedMomentsCount: number; selectedMomentsCount: number }
  ): void {
    const entry = this.data.entries[fileId];
    if (!entry) return;
    entry.durationSec = stats.durationSec;
    entry.detectedMomentsCount = stats.detectedMomentsCount;
    entry.selectedMomentsCount = stats.selectedMomentsCount;
    entry.analyzedAt = new Date().toISOString();
    this.save();
  }

  addGeneratedShort(fileId: string, record: GeneratedShortRecord): void {
    const entry = this.data.entries[fileId];
    if (!entry) return;
    if (!entry.generatedShorts.some((s) => s.shortKey === record.shortKey)) {
      entry.generatedShorts.push(record);
      this.save();
    }
  }

  getAllEntries(): ManifestEntry[] {
    return Object.values(this.data.entries);
  }
}
