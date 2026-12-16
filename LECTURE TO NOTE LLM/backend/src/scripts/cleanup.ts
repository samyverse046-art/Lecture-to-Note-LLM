import { cleanupExpiredTempFiles } from '../services/cleanup/CleanupService';
import { storage } from '../services/storage/StorageProvider';

async function run() {
  await storage.ensureDirs();
  const deleted = await cleanupExpiredTempFiles();
  console.log(`Cleanup complete. Deleted ${deleted} expired temp file(s).`);
}

run().catch((e) => {
  console.error(e);
  process.exit(1);
});
