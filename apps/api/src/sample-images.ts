import { writeFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { dataDir } from './db';
export function ensureSampleImages() {
  const drawings: Record<string, string> = {
    landscape:
      '<rect width="800" height="500" fill="#dbe8e4"/><circle cx="610" cy="110" r="52" fill="#f5f2da"/><path d="M0 360 270 90 490 360" fill="#879a88"/><path d="m270 90 83 103-119-51" fill="#e5e8df"/><path d="M220 500 580 180 800 390v110" fill="#536f61"/><path d="M0 420q270-110 800 20v60H0" fill="#364e43"/>',
    interior:
      '<rect width="800" height="500" fill="#e4dbcd"/><rect x="110" y="40" width="300" height="320" rx="150" fill="#b4c4b5"/><path d="M260 40v320M110 200h300" stroke="#f2eadf" stroke-width="16"/><path d="m0 420 800-80v160H0" fill="#b8a68d"/><rect x="320" y="305" width="320" height="110" rx="25" fill="#f3ece2"/><rect x="350" y="260" width="260" height="100" rx="25" fill="#f3ece2"/><rect x="480" y="275" width="80" height="70" rx="10" fill="#888d6d"/><path d="M680 345V180m0 110q-80-80-50-120 70 10 50 120m0-35q80-60 65-120-65 25-65 120" stroke="#49634e" fill="#668168" stroke-width="6"/><path d="m650 340 60-2-10 70h-40" fill="#ad7757"/>',
    coast:
      '<rect width="800" height="500" fill="#cbdfe3"/><rect y="185" width="800" height="315" fill="#789da1"/><path d="M0 500V330q190-70 360 0t440-40v210" fill="#acc8c5"/><path d="M0 500V420q230-130 430-10t370-30v120" fill="#ece1c8"/><path d="M0 200 160 260 220 500H0" fill="#b1b29c"/><circle cx="600" cy="95" r="35" fill="#f5ebd0"/>',
    architecture:
      '<rect width="800" height="500" fill="#d9e2df"/><path d="M210 500V120L560 0v500" fill="#c4bda8"/><path d="M560 0 710 100v400H560" fill="#8c9c91"/><path d="M310 500V250a85 85 0 0 1 170 0v250" fill="#526c62"/><path d="m0 440 210-80v140H0" fill="#9aab9d"/>',
  };
  for (const [name, svg] of Object.entries(drawings)) {
    const path = join(dataDir, 'media', `sample-${name}.svg`);
    if (!existsSync(path))
      writeFileSync(
        path,
        `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 500">${svg}</svg>`,
      );
  }
}
