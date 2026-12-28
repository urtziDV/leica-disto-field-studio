import { computeVertices } from './survey-geometry.js';

const SENDKEYS_ALLOWED_RE = /^[@0-9.,+\-<> ]{1,48}$/;

export function formatBridgePayload({
  distanceMeters,
  inclinationRad = null,
  mode = 'horizontal',
  unit = 'mm',
  decimals = 1,
  decimalSep = '.',
  offsetMm = 0,
  angleDeg = 0,
} = {}) {
  const d = Number(distanceMeters);
  if (!Number.isFinite(d) || d <= 0) {
    throw new Error('La distancia debe ser un número positivo.');
  }

  const hasInc = Number.isFinite(inclinationRad);
  let baseM = d;
  if (mode === 'horizontal' || mode === 'polar') {
    baseM = hasInc ? d * Math.cos(inclinationRad) : d;
  } else if (mode === 'vertical') {
    baseM = hasInc ? d * Math.sin(inclinationRad) : 0;
  } else if (mode === 'direct') {
    baseM = d;
  }

  const offsetM = Number.isFinite(Number(offsetMm)) ? Number(offsetMm) / 1000 : 0;
  const adjustedM = baseM + offsetM;
  const scale = unit === 'm' ? 1 : 1000;
  const valueScaled = adjustedM * scale;
  const clampedDec = Math.max(0, Math.min(4, Math.round(Number(decimals) || 0)));

  let numStr = valueScaled.toFixed(clampedDec);
  if (decimalSep === ',' && mode !== 'polar') {
    numStr = numStr.replace('.', ',');
  }

  let text = numStr;
  if (mode === 'polar') {
    const ang = Number.isFinite(Number(angleDeg)) ? Number(angleDeg) : 0;
    const polarNum = valueScaled.toFixed(clampedDec);
    text = `@${polarNum}<${ang.toFixed(1)}`;
  }

  return {
    text,
    valueScaled,
    unit: unit === 'm' ? 'm' : 'mm',
  };
}

export function encodeSendKeysString(text, suffix = 'enter') {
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

function fmtCoord(value) {
  const n = Number(value);
  return Number.isFinite(n) ? n.toFixed(3) : '0.000';
}

export function generateAutoCadScript(project, { unit = project?.unit || 'mm' } = {}) {
  const scale = unit === 'm' ? 1 : 1000;
  const lines = [];
  const segments = Array.isArray(project?.segments) ? project.segments : [];

  if (segments.length > 0) {
    const { vertices, closingVector } = computeVertices(segments);
    if (vertices.length >= 2) {
      lines.push('_PLINE');
      const isClosed = Boolean(project?.closed) || (segments.length >= 3 && closingVector.distanceM < 0.005);
      const pts = isClosed && closingVector.distanceM < 1e-4 ? vertices.slice(0, -1) : vertices;
      for (const v of pts) {
        lines.push(`${fmtCoord(v.x * scale)},${fmtCoord(v.y * scale)}`);
      }
      if (isClosed) {
        lines.push('_C');
      } else {
        lines.push('');
      }
    }
  }

  for (const obs of project?.obstacles || []) {
    if (obs.shape === 'circle') {
      const r = Math.max(0.01, (Number(obs.widthM) || 0.4) / 2) * scale;
      lines.push('_CIRCLE');
      lines.push(`${fmtCoord((Number(obs.x) || 0) * scale)},${fmtCoord((Number(obs.y) || 0) * scale)}`);
      lines.push(fmtCoord(r));
    } else {
      const cx = (Number(obs.x) || 0) * scale;
      const cy = (Number(obs.y) || 0) * scale;
      const hw = (Math.max(0.05, Number(obs.widthM) || 0.4) / 2) * scale;
      const hd = (Math.max(0.05, Number(obs.depthM) || Number(obs.widthM) || 0.4) / 2) * scale;
      lines.push('_PLINE');
      lines.push(`${fmtCoord(cx - hw)},${fmtCoord(cy - hd)}`);
      lines.push(`${fmtCoord(cx + hw)},${fmtCoord(cy - hd)}`);
      lines.push(`${fmtCoord(cx + hw)},${fmtCoord(cy + hd)}`);
      lines.push(`${fmtCoord(cx - hw)},${fmtCoord(cy + hd)}`);
      lines.push('_C');
    }
  }

  const cad = project?.cadImport;
  if (cad) {
    for (const c of cad.circles || []) {
      lines.push('_CIRCLE');
      lines.push(`${fmtCoord(c.cx * scale)},${fmtCoord(c.cy * scale)}`);
      lines.push(fmtCoord(Math.max(0.001, c.radiusM) * scale));
    }
    for (const l of cad.lines || []) {
      lines.push('_LINE');
      lines.push(`${fmtCoord(l.x1 * scale)},${fmtCoord(l.y1 * scale)}`);
      lines.push(`${fmtCoord(l.x2 * scale)},${fmtCoord(l.y2 * scale)}`);
      lines.push('');
    }
  }

  lines.push('_ZOOM');
  lines.push('_E');

  return lines.join('\r\n') + '\r\n';
}
