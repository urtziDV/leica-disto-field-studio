import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const ROOT_DIR = path.resolve(path.dirname(__filename), '..');
const DIST_DIR = path.join(ROOT_DIR, 'dist');

const RUNTIME_ASSETS = [
  'index.html',
  'styles.css',
  'app.js',
  'sw.js',
  'cad-bridge.js',
  'disto-ble.js',
  'disto-models.js',
  'disto-diagnostics.js',
  'disto-errors.js',
  'survey-geometry.js',
  'dxf-importer.js',
  'dxf-exporter.js',
  'mesh-3d.js',
  'view-3d.js',
  'svg-exporter.js',
  'project-store.js',
  'canvas-view.js',
  'manifest.webmanifest',
  'icon.svg',
];

const pkg = JSON.parse(fs.readFileSync(path.join(ROOT_DIR, 'package.json'), 'utf8'));
const version = pkg.version || '1.0.0';
const exeName = `Leica-DISTO-Field-Studio-v${version}-win-x64.exe`;
const exePath = path.join(DIST_DIR, exeName);
const configPath = path.join(DIST_DIR, 'sea-config.json');
const sumsPath = path.join(DIST_DIR, 'SHA256SUMS.txt');

const assets = {};
for (const file of RUNTIME_ASSETS) {
  const fullPath = path.join(ROOT_DIR, file);
  if (!fs.existsSync(fullPath)) {
    throw new Error(`Falta un archivo requerido para empaquetar: ${file}`);
  }
  assets[`/${file}`] = `./${file}`;
}

fs.mkdirSync(DIST_DIR, { recursive: true });

const seaConfig = {
  main: './scripts/sea-server.cjs',
  mainFormat: 'commonjs',
  disableExperimentalSEAWarning: true,
  output: `./dist/${exeName}`,
  assets,
};

fs.writeFileSync(configPath, `${JSON.stringify(seaConfig, null, 2)}\n`, 'utf8');

try {
  console.log(`Generando ejecutable autonomo: dist/${exeName} (${RUNTIME_ASSETS.length} recursos embebidos)...`);
  execFileSync(process.execPath, ['--build-sea', configPath], {
    cwd: ROOT_DIR,
    stdio: 'inherit',
  });
} finally {
  if (fs.existsSync(configPath)) {
    fs.unlinkSync(configPath);
  }
}

const data = fs.readFileSync(exePath);
const sha256 = crypto.createHash('sha256').update(data).digest('hex');
fs.writeFileSync(sumsPath, `${sha256}  ${exeName}\n`, 'utf8');

const sizeMb = (data.length / (1024 * 1024)).toFixed(2);
console.log(`Listo: ${exePath} (${sizeMb} MB)`);
console.log(`SHA-256: ${sha256}`);
