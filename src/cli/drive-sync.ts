import 'dotenv/config';
import { GoogleDriveClient } from '../drive/client';
import { ManifestManager } from '../drive/manifest';
import { runSequentialDrivePipeline } from '../pipeline/runner';

async function main(): Promise<void> {
  const saJson = process.env.GOOGLE_SERVICE_ACCOUNT_JSON;
  const rootFolderId = process.env.GOOGLE_DRIVE_FOLDER_ID;

  if (!saJson || !rootFolderId) {
    throw new Error(
      'Missing GOOGLE_SERVICE_ACCOUNT_JSON or GOOGLE_DRIVE_FOLDER_ID environment variables.'
    );
  }

  const drive = new GoogleDriveClient(saJson, rootFolderId);
  const manifest = new ManifestManager();

  const summary = await runSequentialDrivePipeline(drive, manifest);
  console.log('Drive pipeline summary:', summary);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
