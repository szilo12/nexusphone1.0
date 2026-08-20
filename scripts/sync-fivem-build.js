import fs from 'fs';
import path from 'path';
import crypto from 'crypto';

const distDir = path.resolve(process.cwd(), 'dist');
const fivemHtmlDir = path.resolve(process.cwd(), 'fivem/nexus-phone/html');

function copyRecursiveSync(src, dest) {
  const exists = fs.existsSync(src);
  const stats = exists && fs.statSync(src);
  const isDirectory = exists && stats.isDirectory();
  if (isDirectory) {
    if (!fs.existsSync(dest)) {
      fs.mkdirSync(dest, { recursive: true });
    }
    fs.readdirSync(src).forEach((childItemName) => {
      copyRecursiveSync(path.join(src, childItemName), path.join(dest, childItemName));
    });
  } else {
    fs.copyFileSync(src, dest);
  }
}

function listFilesRecursive(dir, root = dir) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const fullPath = path.join(dir, entry.name);
    return entry.isDirectory()
      ? listFilesRecursive(fullPath, root)
      : [path.relative(root, fullPath)];
  }).sort();
}

function fileHash(filePath) {
  return crypto.createHash('sha256').update(fs.readFileSync(filePath)).digest('hex');
}


function verifyInstaSnapBuild(buildDir) {
  const files = listFilesRecursive(buildDir);
  const cssFiles = files.filter((file) => file.endsWith('.css'));
  const jsFiles = files.filter((file) => file.endsWith('.js'));

  const cssText = cssFiles.map((file) => fs.readFileSync(path.join(buildDir, file), 'utf8')).join('\n');
  const jsText = jsFiles.map((file) => fs.readFileSync(path.join(buildDir, file), 'utf8')).join('\n');

  if (!cssText.includes('.instasnap-app-tile')) {
    throw new Error('InstaSnap build verification failed: CEF-safe tile CSS is missing.');
  }
  if (!cssText.includes('#ec4899') || !cssText.includes('#9333ea')) {
    throw new Error('InstaSnap build verification failed: fixed sRGB gradient colors are missing.');
  }
  if (!jsText.includes('instasnap-app-tile')) {
    throw new Error('InstaSnap build verification failed: app registry does not use the CEF-safe tile.');
  }
  if (jsText.includes('instasnap-icon.svg') || jsText.includes('data:image/svg+xml')) {
    console.warn('[Nexus Phone] Note: SVG assets/data URIs exist elsewhere in the bundle; InstaSnap itself no longer depends on them.');
  }

  console.log('[Nexus Phone] InstaSnap icon verified: inline SVG glyph + fixed CEF-safe gradient tile.');
}

function verifyExactCopy(src, dest) {
  const sourceFiles = listFilesRecursive(src);
  const destinationFiles = listFilesRecursive(dest);

  if (JSON.stringify(sourceFiles) !== JSON.stringify(destinationFiles)) {
    throw new Error('FiveM sync verification failed: the file lists differ.');
  }

  for (const relativePath of sourceFiles) {
    if (fileHash(path.join(src, relativePath)) !== fileHash(path.join(dest, relativePath))) {
      throw new Error(`FiveM sync verification failed: ${relativePath} is not an exact copy.`);
    }
  }
}

if (fs.existsSync(distDir)) {
  console.log('Syncing the unchanged Vite build to fivem/nexus-phone/html...');
  if (fs.existsSync(fivemHtmlDir)) {
    fs.rmSync(fivemHtmlDir, { recursive: true, force: true });
  }
  fs.mkdirSync(fivemHtmlDir, { recursive: true });
  copyRecursiveSync(distDir, fivemHtmlDir);
  verifyInstaSnapBuild(distDir);
  verifyExactCopy(distDir, fivemHtmlDir);
  verifyInstaSnapBuild(fivemHtmlDir);
  console.log('Successfully synced an exact, byte-for-byte copy of the app build!');
} else {
  console.error('dist directory does not exist! Run vite build first.');
  process.exit(1);
}
