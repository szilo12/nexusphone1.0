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
  verifyExactCopy(distDir, fivemHtmlDir);
  console.log('Successfully synced an exact, byte-for-byte copy of the app build!');
} else {
  console.error('dist directory does not exist! Run vite build first.');
  process.exit(1);
}
