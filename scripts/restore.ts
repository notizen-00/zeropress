import { readFileSync } from 'node:fs';
import { restoreSiteBackup } from '../apps/api/src/backup';
const [archive, destination] = process.argv.slice(2);
if (!archive || !destination)
  throw new Error('Usage: npm run restore -- backup.zip NEW_DATA_DIRECTORY');
void restoreSiteBackup(readFileSync(archive), destination)
  .then(console.log)
  .catch((error) => {
    console.error(error.message);
    process.exitCode = 1;
  });
