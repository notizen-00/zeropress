import { writeFileSync, mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { builtinThemes } from '../themes';
import { themeFiles, writeThemeZip, validateThemeFiles } from '../apps/api/src/theme-package';
const [themeId = 'zeropress-studio', destination = '.data/zeropress-studio.zip'] =
    process.argv.slice(2),
  theme = builtinThemes.find((theme) => theme.manifest.id === themeId);
if (!theme)
  throw new Error(
    'Choose an official theme ID: ' + builtinThemes.map((theme) => theme.manifest.id).join(', '),
  );
const files = themeFiles(theme);
void validateThemeFiles(files)
  .then(() => {
    mkdirSync(dirname(resolve(destination)), { recursive: true });
    writeFileSync(destination, writeThemeZip(files), { flag: 'wx' });
    console.log(resolve(destination));
  })
  .catch((error) => {
    console.error(error.message);
    process.exitCode = 1;
  });
