import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');
const targetDir = path.join(rootDir, 'public', 'vendor', 'tesseract');

fs.mkdirSync(targetDir, { recursive: true });

const tesseractDist = path.join(rootDir, 'node_modules', 'tesseract.js', 'dist');
const tesseractCoreDir = path.join(rootDir, 'node_modules', 'tesseract.js-core');

let copied = 0;

if (fs.existsSync(tesseractDist)) {
  const workerSrc = path.join(tesseractDist, 'worker.min.js');
  if (fs.existsSync(workerSrc)) {
    fs.copyFileSync(workerSrc, path.join(targetDir, 'worker.min.js'));
    copied++;
  }
}

if (fs.existsSync(tesseractCoreDir)) {
  for (const entry of fs.readdirSync(tesseractCoreDir)) {
    if (/^tesseract-core.*\.(js|wasm)$/i.test(entry)) {
      fs.copyFileSync(path.join(tesseractCoreDir, entry), path.join(targetDir, entry));
      copied++;
    }
  }
}

console.log(`[sync-vendor] Synced ${copied} Tesseract vendor file(s) to public/vendor/tesseract/`);
