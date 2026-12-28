'use strict';

const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const { spawn } = require('node:child_process');
const sea = require('node:sea');

const HOST = '127.0.0.1';
const EXPLICIT_PORT = process.env.PORT ? Number(process.env.PORT) : null;
const START_PORT = EXPLICIT_PORT && Number.isFinite(EXPLICIT_PORT) ? EXPLICIT_PORT : 3456;
const MAX_PORT = EXPLICIT_PORT ? START_PORT : 3465;
const SENDKEYS_ALLOWED_RE = /^[@0-9.,+\-<> ]{1,48}$/;
const ROOT_DIR = path.resolve(__dirname, '..');

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
};

const embeddedMode = typeof sea.isSea === 'function' && sea.isSea();
const embeddedKeys = new Set(embeddedMode && typeof sea.getAssetKeys === 'function' ? sea.getAssetKeys() : []);

function encodeSendKeysString(text, suffix = 'enter') {
  if (typeof text !== 'string') {
    throw new Error('El texto para el puente CAD debe ser una cadena.');
  }
  const clean = text.trim();
  if (!SENDKEYS_ALLOWED_RE.test(clean)) {
    throw new Error('El valor contiene caracteres no permitidos para el puente CAD.');
  }
  const escaped = clean.replace(/[+^%~(){}]/g, (ch) => `{${ch}}`);
  if (suffix === 'enter') return `${escaped}{ENTER}`;
  if (suffix === 'tab') return `${escaped}{TAB}`;
  if (suffix === 'none') return escaped;
  throw new Error(`Sufijo de tecla no soportado: ${suffix}`);
}

let psWorker = null;

function ensureSendKeysWorker() {
  if (process.platform !== 'win32') return null;
  if (psWorker && !psWorker.killed && psWorker.stdin.writable) return psWorker;

  const script =
    'Add-Type -AssemblyName System.Windows.Forms; ' +
    'while ($null -ne ($line = [Console]::In.ReadLine())) { ' +
    '  if ($line.Length -gt 0) { ' +
    '    try { [System.Windows.Forms.SendKeys]::SendWait($line) } catch {} ' +
    '  } ' +
    '}';

  psWorker = spawn(
    'powershell.exe',
    ['-NoProfile', '-NonInteractive', '-STA', '-WindowStyle', 'Hidden', '-Command', script],
    { stdio: ['pipe', 'ignore', 'ignore'], windowsHide: true }
  );
  psWorker.on('exit', () => { psWorker = null; });
  psWorker.on('error', () => { psWorker = null; });
  return psWorker;
}

function stopWorker() {
  if (psWorker && !psWorker.killed) {
    try {
      psWorker.stdin.end();
      psWorker.kill();
    } catch {
      // ignore
    }
    psWorker = null;
  }
}

process.on('exit', stopWorker);
process.on('SIGINT', () => {
  stopWorker();
  process.exit(0);
});
process.on('SIGTERM', () => {
  stopWorker();
  process.exit(0);
});

function sendJson(res, statusCode, obj) {
  const body = JSON.stringify(obj);
  res.writeHead(statusCode, {
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': Buffer.byteLength(body),
    'Cache-Control': 'no-store',
  });
  res.end(body);
}

function sendError(res, statusCode, message) {
  res.writeHead(statusCode, {
    'Content-Type': 'text/plain; charset=utf-8',
    'Cache-Control': 'no-store',
  });
  res.end(message);
}

function isLocalAddress(remoteAddress) {
  return (
    remoteAddress === '127.0.0.1' ||
    remoteAddress === '::1' ||
    remoteAddress === '::ffff:127.0.0.1'
  );
}

function readJsonBody(req, maxBytes = 1024) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let total = 0;
    req.on('data', (chunk) => {
      total += chunk.length;
      if (total > maxBytes) {
        const err = new Error('PAYLOAD_TOO_LARGE');
        err.code = 413;
        reject(err);
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => {
      try {
        const raw = Buffer.concat(chunks).toString('utf8');
        resolve(raw ? JSON.parse(raw) : {});
      } catch {
        const err = new Error('JSON inválido');
        err.code = 400;
        reject(err);
      }
    });
    req.on('error', reject);
  });
}

function openBrowser(url) {
  if (process.env.NO_OPEN === '1') return;
  try {
    if (process.platform === 'win32') {
      spawn('cmd.exe', ['/c', 'start', '', url], {
        stdio: 'ignore',
        detached: true,
        windowsHide: true,
      }).unref();
    } else if (process.platform === 'darwin') {
      spawn('open', [url], { stdio: 'ignore', detached: true }).unref();
    } else {
      spawn('xdg-open', [url], { stdio: 'ignore', detached: true }).unref();
    }
  } catch {
    // Non-fatal: user can open the URL manually.
  }
}

const server = http.createServer(async (req, res) => {
  const method = req.method || 'GET';
  let pathname;
  try {
    const parsedUrl = new URL(req.url || '/', `http://${HOST}:${START_PORT}`);
    pathname = decodeURIComponent(parsedUrl.pathname);
  } catch {
    sendError(res, 400, 'URL inválida');
    return;
  }

  // Local Windows BLE -> AutoCAD / CADCraft keystroke bridge API
  if (pathname === '/api/bridge-status' && method === 'GET') {
    sendJson(res, 200, {
      ok: true,
      platform: process.platform,
      supported: process.platform === 'win32',
      standalone: embeddedMode,
    });
    return;
  }

  if (pathname === '/api/type-cad' && method === 'POST') {
    if (!isLocalAddress(req.socket && req.socket.remoteAddress)) {
      sendJson(res, 403, { ok: false, error: 'Solo se permiten peticiones locales (localhost).' });
      return;
    }
    if (process.platform !== 'win32') {
      sendJson(res, 501, { ok: false, error: 'Solo soportado en Windows.' });
      return;
    }
    try {
      const body = await readJsonBody(req, 1024);
      const encoded = encodeSendKeysString(body && body.text, (body && body.suffix) ?? 'enter');
      const worker = ensureSendKeysWorker();
      if (!worker || !worker.stdin.writable) {
        sendJson(res, 500, { ok: false, error: 'No se pudo iniciar el worker de teclado en Windows.' });
        return;
      }
      worker.stdin.write(`${encoded}\r\n`);
      sendJson(res, 200, { ok: true, sent: encoded });
    } catch (err) {
      const code = err && err.code === 413 ? 413 : 400;
      sendJson(res, code, { ok: false, error: (err && err.message) || 'Solicitud inválida' });
    }
    return;
  }

  if (method !== 'GET' && method !== 'HEAD') {
    sendError(res, 405, 'Método no permitido');
    return;
  }

  if (pathname === '/') {
    pathname = '/index.html';
  }

  if (embeddedMode) {
    if (!embeddedKeys.has(pathname)) {
      sendError(res, 404, 'Archivo no encontrado');
      return;
    }
    const raw = sea.getRawAsset(pathname);
    const data = Buffer.from(raw);
    const ext = path.extname(pathname).toLowerCase();
    const contentType = MIME_TYPES[ext] || 'application/octet-stream';
    res.writeHead(200, {
      'Content-Type': contentType,
      'Content-Length': data.length,
      'Cache-Control': 'no-store',
    });
    if (method === 'HEAD') {
      res.end();
      return;
    }
    res.end(data);
    return;
  }

  // Fallback to disk when executed directly with `node scripts/sea-server.cjs`
  const relativePath = pathname.replace(/^\/+/, '');
  const resolvedPath = path.resolve(ROOT_DIR, relativePath);
  const relativeFromRoot = path.relative(ROOT_DIR, resolvedPath);

  if (relativeFromRoot.startsWith('..') || path.isAbsolute(relativeFromRoot)) {
    sendError(res, 403, 'Acceso denegado');
    return;
  }

  fs.stat(resolvedPath, (statErr, stats) => {
    if (statErr || !stats.isFile()) {
      sendError(res, 404, 'Archivo no encontrado');
      return;
    }
    const ext = path.extname(resolvedPath).toLowerCase();
    const contentType = MIME_TYPES[ext] || 'application/octet-stream';
    res.writeHead(200, {
      'Content-Type': contentType,
      'Content-Length': stats.size,
      'Cache-Control': 'no-store',
    });
    if (method === 'HEAD') {
      res.end();
      return;
    }
    const stream = fs.createReadStream(resolvedPath);
    stream.on('error', () => {
      if (!res.headersSent) sendError(res, 500, 'Error al leer el archivo');
      else res.destroy();
    });
    stream.pipe(res);
  });
});

function listenOnPort(port) {
  server.once('error', (err) => {
    if (err && err.code === 'EADDRINUSE' && port < MAX_PORT) {
      listenOnPort(port + 1);
      return;
    }
    console.error(`No se pudo iniciar el servidor en http://localhost:${port}: ${err.message}`);
    process.exit(1);
  });

  server.listen(port, HOST, () => {
    const url = `http://localhost:${port}`;
    console.log('');
    console.log('======================================================');
    console.log('  Leica DISTO · Field Studio (Windows Standalone)');
    console.log('======================================================');
    console.log(`  URL local : ${url}`);
    console.log(`  Modo      : ${embeddedMode ? 'Ejecutable autonomo (sin Node)' : 'Desarrollo'}`);
    console.log('  Pulsa Ctrl+C o cierra esta ventana para detenerlo.');
    console.log('======================================================');
    console.log('');
    openBrowser(url);
  });
}

listenOnPort(START_PORT);
