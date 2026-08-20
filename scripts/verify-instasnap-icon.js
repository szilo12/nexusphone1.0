import fs from 'fs';
import path from 'path';

const root = process.cwd();
const targets = [
  ['dist', path.resolve(root, 'dist')],
  ['FiveM', path.resolve(root, 'fivem/nexus-phone/html')],
];

function listFilesRecursive(dir) {
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = path.join(dir, entry.name);
    return entry.isDirectory() ? listFilesRecursive(full) : [full];
  });
}

function verify(label, dir) {
  if (!fs.existsSync(dir)) {
    throw new Error(`[Nexus Phone] ${label} build directory is missing: ${dir}`);
  }

  const files = listFilesRecursive(dir);
  const cssText = files
    .filter((file) => file.endsWith('.css'))
    .map((file) => fs.readFileSync(file, 'utf8'))
    .join('\n');
  const jsText = files
    .filter((file) => file.endsWith('.js'))
    .map((file) => fs.readFileSync(file, 'utf8'))
    .join('\n');

  if (!cssText.includes('.instasnap-app-tile')) {
    throw new Error(`[Nexus Phone] ${label}: .instasnap-app-tile CSS is missing.`);
  }

  if (!cssText.includes('#ec4899') || !cssText.includes('#9333ea')) {
    throw new Error(`[Nexus Phone] ${label}: fixed InstaSnap gradient colors are missing.`);
  }

  if (!jsText.includes('instasnap-app-tile')) {
    throw new Error(`[Nexus Phone] ${label}: app registry does not reference instasnap-app-tile.`);
  }

  // The current CEF-safe implementation intentionally uses an inline React SVG.
  // Therefore ZERO emitted instasnap-icon-*.svg files is the expected result.
  const emittedIcons = files.filter((file) => /instasnap-icon-[A-Za-z0-9_-]+\.svg$/i.test(path.basename(file)));
  if (emittedIcons.length > 0) {
    console.warn(`[Nexus Phone] ${label}: found ${emittedIcons.length} legacy emitted InstaSnap SVG asset(s). They are no longer required.`);
  }

  console.log(`[Nexus Phone] ${label} InstaSnap icon verified: inline SVG glyph + fixed CEF-safe gradient tile.`);
}

for (const [label, dir] of targets) verify(label, dir);
console.log('[Nexus Phone] InstaSnap verification completed successfully.');
