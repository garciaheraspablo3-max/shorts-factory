import fs from 'node:fs';
import path from 'node:path';
import { google, type drive_v3 } from 'googleapis';
import { listChannels, type ChannelId } from '../channels';

export interface DriveFileInfo {
  id: string;
  name: string;
  mimeType: string;
  sizeBytes: number;
  createdTime: string;
  modifiedTime: string;
}

export interface DriveFolderMap {
  rootId: string;
  inboxId: string;
  processedId: string;
  outputsRootId: string;
  outputsByChannel: Record<ChannelId, string>;
  reportsId: string;
  failedId: string;
}

export interface DriveClient {
  ensureFolderStructure(): Promise<DriveFolderMap>;
  listInboxVideos(inboxId: string): Promise<DriveFileInfo[]>;
  isUploadComplete(file: DriveFileInfo): Promise<boolean>;
  downloadFile(fileId: string, destPath: string): Promise<void>;
  uploadFile(params: {
    localPath: string;
    fileName: string;
    parentFolderId: string;
    mimeType: string;
  }): Promise<{ id: string; name: string }>;
  moveFile(fileId: string, fromParentId: string, toParentId: string, newSubfolderName?: string): Promise<void>;
}

const VIDEO_EXTENSIONS = new Set(['.mp4', '.mov', '.mkv', '.webm', '.avi', '.m4v']);

export function isVideoFileName(name: string): boolean {
  return VIDEO_EXTENSIONS.has(path.extname(name).toLowerCase());
}

function loadServiceAccountCredentials(rawOrPath: string): Record<string, unknown> {
  const trimmed = rawOrPath.trim();
  if (trimmed.startsWith('{')) {
    return JSON.parse(trimmed) as Record<string, unknown>;
  }
  return JSON.parse(fs.readFileSync(trimmed, 'utf8')) as Record<string, unknown>;
}

export class GoogleDriveClient implements DriveClient {
  private drive: drive_v3.Drive;
  private rootFolderId: string;

  constructor(serviceAccountJson: string, rootFolderId: string) {
    const credentials = loadServiceAccountCredentials(serviceAccountJson);
    const auth = new google.auth.GoogleAuth({
      credentials,
      scopes: ['https://www.googleapis.com/auth/drive'],
    });
    this.drive = google.drive({ version: 'v3', auth });
    this.rootFolderId = rootFolderId;
  }

  private async findOrCreateFolder(name: string, parentId: string): Promise<string> {
    const escaped = name.replace(/'/g, "\\'");
    const res = await this.drive.files.list({
      q: `name = '${escaped}' and '${parentId}' in parents and mimeType = 'application/vnd.google-apps.folder' and trashed = false`,
      fields: 'files(id, name)',
      spaces: 'drive',
    });
    const existing = res.data.files?.[0];
    if (existing?.id) return existing.id;

    const created = await this.drive.files.create({
      requestBody: {
        name,
        mimeType: 'application/vnd.google-apps.folder',
        parents: [parentId],
      },
      fields: 'id',
    });
    if (!created.data.id) {
      throw new Error(`Failed to create Drive folder: ${name}`);
    }
    return created.data.id;
  }

  async ensureFolderStructure(): Promise<DriveFolderMap> {
    const inboxId = await this.findOrCreateFolder('01 - INBOX', this.rootFolderId);
    const processedId = await this.findOrCreateFolder('02 - PROCESSED', this.rootFolderId);
    const outputsRootId = await this.findOrCreateFolder('03 - OUTPUTS', this.rootFolderId);
    const reportsId = await this.findOrCreateFolder('04 - REPORTS', this.rootFolderId);
    const failedId = await this.findOrCreateFolder('05 - FAILED', this.rootFolderId);

    const outputsByChannel = {} as Record<ChannelId, string>;
    for (const ch of listChannels()) {
      outputsByChannel[ch.id] = await this.findOrCreateFolder(ch.driveOutputFolder, outputsRootId);
    }

    return {
      rootId: this.rootFolderId,
      inboxId,
      processedId,
      outputsRootId,
      outputsByChannel,
      reportsId,
      failedId,
    };
  }

  async listInboxVideos(inboxId: string): Promise<DriveFileInfo[]> {
    const res = await this.drive.files.list({
      q: `'${inboxId}' in parents and trashed = false and mimeType != 'application/vnd.google-apps.folder'`,
      fields: 'files(id, name, mimeType, size, createdTime, modifiedTime)',
      orderBy: 'createdTime asc',
    });

    return (res.data.files ?? [])
      .filter((f) => f.id && f.name && isVideoFileName(f.name))
      .map((f) => ({
        id: f.id!,
        name: f.name!,
        mimeType: f.mimeType ?? 'video/mp4',
        sizeBytes: Number(f.size ?? 0),
        createdTime: f.createdTime ?? new Date().toISOString(),
        modifiedTime: f.modifiedTime ?? new Date().toISOString(),
      }));
  }

  async isUploadComplete(file: DriveFileInfo): Promise<boolean> {
    if (file.sizeBytes <= 0) return false;
    const res = await this.drive.files.get({
      fileId: file.id,
      fields: 'size, md5Checksum',
    });
    return Number(res.data.size ?? 0) === file.sizeBytes && Boolean(res.data.md5Checksum);
  }

  async downloadFile(fileId: string, destPath: string): Promise<void> {
    fs.mkdirSync(path.dirname(destPath), { recursive: true });
    const res = await this.drive.files.get(
      { fileId, alt: 'media' },
      { responseType: 'stream' }
    );
    await new Promise<void>((resolve, reject) => {
      const dest = fs.createWriteStream(destPath);
      res.data.on('error', reject);
      dest.on('error', reject);
      dest.on('finish', resolve);
      res.data.pipe(dest);
    });
  }

  private async resolveUniqueName(fileName: string, parentFolderId: string): Promise<string> {
    const ext = path.extname(fileName);
    const base = path.basename(fileName, ext);
    let candidate = fileName;
    let counter = 1;

    while (true) {
      const escaped = candidate.replace(/'/g, "\\'");
      const res = await this.drive.files.list({
        q: `name = '${escaped}' and '${parentFolderId}' in parents and trashed = false`,
        fields: 'files(id)',
      });
      if ((res.data.files?.length ?? 0) === 0) return candidate;
      counter++;
      candidate = `${base}_v${counter}${ext}`;
    }
  }

  async uploadFile(params: {
    localPath: string;
    fileName: string;
    parentFolderId: string;
    mimeType: string;
  }): Promise<{ id: string; name: string }> {
    const uniqueName = await this.resolveUniqueName(params.fileName, params.parentFolderId);
    const res = await this.drive.files.create({
      requestBody: {
        name: uniqueName,
        parents: [params.parentFolderId],
      },
      media: {
        mimeType: params.mimeType,
        body: fs.createReadStream(params.localPath),
      },
      fields: 'id, name',
    });
    if (!res.data.id) {
      throw new Error(`Failed to upload ${uniqueName} to Drive`);
    }
    return { id: res.data.id, name: res.data.name ?? uniqueName };
  }

  async moveFile(
    fileId: string,
    fromParentId: string,
    toParentId: string,
    newSubfolderName?: string
  ): Promise<void> {
    const targetParent = newSubfolderName
      ? await this.findOrCreateFolder(newSubfolderName, toParentId)
      : toParentId;

    await this.drive.files.update({
      fileId,
      addParents: targetParent,
      removeParents: fromParentId,
      fields: 'id, parents',
    });
  }
}

/**
 * Deterministic local-filesystem Drive implementation for offline E2E testing.
 */
export class LocalMockDriveClient implements DriveClient {
  private rootDir: string;

  constructor(rootDir: string) {
    this.rootDir = path.resolve(rootDir);
  }

  async ensureFolderStructure(): Promise<DriveFolderMap> {
    const inboxId = path.join(this.rootDir, '01 - INBOX');
    const processedId = path.join(this.rootDir, '02 - PROCESSED');
    const outputsRootId = path.join(this.rootDir, '03 - OUTPUTS');
    const reportsId = path.join(this.rootDir, '04 - REPORTS');
    const failedId = path.join(this.rootDir, '05 - FAILED');

    [inboxId, processedId, outputsRootId, reportsId, failedId].forEach((d) =>
      fs.mkdirSync(d, { recursive: true })
    );

    const outputsByChannel = {} as Record<ChannelId, string>;
    for (const ch of listChannels()) {
      const chDir = path.join(outputsRootId, ch.driveOutputFolder);
      fs.mkdirSync(chDir, { recursive: true });
      outputsByChannel[ch.id] = chDir;
    }

    return {
      rootId: this.rootDir,
      inboxId,
      processedId,
      outputsRootId,
      outputsByChannel,
      reportsId,
      failedId,
    };
  }

  async listInboxVideos(inboxId: string): Promise<DriveFileInfo[]> {
    if (!fs.existsSync(inboxId)) return [];
    const entries = fs.readdirSync(inboxId, { withFileTypes: true });
    return entries
      .filter((e) => e.isFile() && isVideoFileName(e.name))
      .map((e) => {
        const full = path.join(inboxId, e.name);
        const stat = fs.statSync(full);
        return {
          id: `local-${e.name}`,
          name: e.name,
          mimeType: 'video/mp4',
          sizeBytes: stat.size,
          createdTime: stat.birthtime.toISOString(),
          modifiedTime: stat.mtime.toISOString(),
        };
      });
  }

  async isUploadComplete(file: DriveFileInfo): Promise<boolean> {
    return file.sizeBytes > 0;
  }

  async downloadFile(fileId: string, destPath: string): Promise<void> {
    const name = fileId.replace(/^local-/, '');
    const src = path.join(this.rootDir, '01 - INBOX', name);
    fs.mkdirSync(path.dirname(destPath), { recursive: true });
    fs.copyFileSync(src, destPath);
  }

  async uploadFile(params: {
    localPath: string;
    fileName: string;
    parentFolderId: string;
    mimeType: string;
  }): Promise<{ id: string; name: string }> {
    fs.mkdirSync(params.parentFolderId, { recursive: true });
    const ext = path.extname(params.fileName);
    const base = path.basename(params.fileName, ext);
    let candidate = params.fileName;
    let counter = 1;
    while (fs.existsSync(path.join(params.parentFolderId, candidate))) {
      counter++;
      candidate = `${base}_v${counter}${ext}`;
    }
    const target = path.join(params.parentFolderId, candidate);
    fs.copyFileSync(params.localPath, target);
    return { id: `local-out-${candidate}`, name: candidate };
  }

  async moveFile(
    fileId: string,
    fromParentId: string,
    toParentId: string,
    newSubfolderName?: string
  ): Promise<void> {
    const name = fileId.replace(/^local-/, '');
    const src = path.join(fromParentId, name);
    if (!fs.existsSync(src)) return;
    const targetDir = newSubfolderName ? path.join(toParentId, newSubfolderName) : toParentId;
    fs.mkdirSync(targetDir, { recursive: true });
    fs.renameSync(src, path.join(targetDir, name));
  }
}
