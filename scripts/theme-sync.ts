import { mkdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { compileThemeSource, readThemeDirectory } from './theme-source';
import { validateThemeFiles } from '../apps/api/src/theme-package';

async function main() {
  for (const folder of ['studio', 'evergreen', 'editorial', 'midnight', 'materialyou']) {
    const directory = resolve('themes', folder);
    const files = await compileThemeSource(directory, readThemeDirectory(directory));
    const { bundle } = await validateThemeFiles(files);
    mkdirSync(resolve(directory, 'compiled'), { recursive: true });
    writeFileSync(
      resolve(directory, 'compiled/contract.json'),
      JSON.stringify(bundle, null, 2) + '\n',
    );
    console.log(`${folder}: ${bundle.manifest.id}@${bundle.manifest.version}`);
  }
}
void main().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
