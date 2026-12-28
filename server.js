import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { encodeSendKeysString } from './cad-bridge.js';

const __filename = fileURLToPath(import.meta.url);
const ROOT_DIR = path.resolve(path.dirname(__filename));
const HOST = '127.0.0.1';
const PORT = Number(process.env.PORT) || 3456;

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

let psWorker = null;

function ensureSendKeysWorker() {
  if (process.platform !== 'win32') {
    return null;
  }
  if (psWorker && !psWorker.killed && psWorker.stdin.writable) {
    return psWorker;
  }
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
    {
      stdio: ['pipe', 'ignore', 'ignore'],
      windowsHide: true,
    }
  );
  psWorker.on('exit', () => {
    psWorker = null;
  });
  psWorker.on('error', () => {
    psWorker = null;
  });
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

const server = http.createServer(async (req, res) => {
  const method = req.method || 'GET';
  let pathname;
  try {
    const parsedUrl = new URL(req.url || '/', `http://${HOST}:${PORT}`);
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
    });
    return;
  }

  if (pathname === '/api/type-cad' && method === 'POST') {
    if (!isLocalAddress(req.socket?.remoteAddress)) {
      sendJson(res, 403, { ok: false, error: 'Solo se permiten peticiones locales (localhost).' });
      return;
    }
    if (process.platform !== 'win32') {
      sendJson(res, 501, { ok: false, error: 'Solo soportado en Windows.' });
      return;
    }
    try {
      const body = await readJsonBody(req, 1024);
      const encoded = encodeSendKeysString(body?.text, body?.suffix ?? 'enter');
      const worker = ensureSendKeysWorker();
      if (!worker || !worker.stdin.writable) {
        sendJson(res, 500, { ok: false, error: 'No se pudo iniciar el worker de teclado en Windows.' });
        return;
      }
      worker.stdin.write(`${encoded}\r\n`);
      sendJson(res, 200, { ok: true, sent: encoded });
    } catch (err) {
      const code = err?.code === 413 ? 413 : 400;
      sendJson(res, code, { ok: false, error: err?.message || 'Solicitud inválida' });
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
      if (!res.headersSent) {
        sendError(res, 500, 'Error al leer el archivo');
      } else {
        res.destroy();
      }
    });
    stream.pipe(res);
  });
});

server.on('error', (err) => {
  console.error(`No se pudo iniciar el servidor en http://localhost:${PORT}: ${err.message}`);
  process.exit(1);
});

server.listen(PORT, HOST, () => {
  console.log(`Servidor Leica DISTO listo en http://localhost:${PORT}`);
});
