import { computeOpeningEndpoints, summarizeProject } from './survey-geometry.js';
import { sanitizeDxfText } from './dxf-exporter.js';

const CRLF = '\r\n';
const DEFAULT_WALL_HEIGHT_M = 3.5;
const OVERHEAD_THICKNESS_M = 0.35;
const CYLINDER_SEGMENTS = 16;
const DXF_BUCKET_THRESHOLDS = [5, 1, 0.25, 0.05, 0.01, 0];

function finite(value, fallback = 0) {
  const n = Number(value);
  return Number.isFinite(n) ? n : fallback;
}

function getObstacleHeightM(type, wallHeightM) {
  const label = String(type || '').toLowerCase();
  if (label.includes('pilar')) return wallHeightM;
  if (label.includes('cuadro')) return Math.min(wallHeightM, 2.0);
  if (label.includes('transportador')) return Math.min(wallHeightM, 0.9);
  if (label.includes('zona paso')) return 0.05;
  return Math.min(wallHeightM, 1.5);
}

function getOpeningVerticalRange(type, wallHeightM) {
  const label = String(type || '').toLowerCase();
  let z0 = 0;
  let z1 = 2.15;
  if (label.includes('ventana')) {
    z0 = 0.9;
    z1 = 2.1;
  } else if (label.includes('muelle') || label.includes('carretilla')) {
    z0 = 0;
    z1 = 3.2;
  } else if (label.includes('línea') || label.includes('linea')) {
    z0 = 0;
    z1 = 1.6;
  } else if (label.includes('puerta')) {
    z0 = 0;
    z1 = 2.15;
  }
  const clampedZ0 = Math.max(0, Math.min(z0, Math.max(0, wallHeightM - 0.05)));
  const clampedZ1 = Math.max(clampedZ0 + 0.05, Math.min(z1, wallHeightM));
  return { z0: clampedZ0, z1: clampedZ1 };
}

function createBoxFaces(cx, cy, widthM, depthM, z0, z1, group, meta = {}) {
  const hw = Math.max(0.01, widthM) / 2;
  const hd = Math.max(0.01, depthM) / 2;
  const b0 = { x: cx - hw, y: cy - hd, z: z0 };
  const b1 = { x: cx + hw, y: cy - hd, z: z0 };
  const b2 = { x: cx + hw, y: cy + hd, z: z0 };
  const b3 = { x: cx - hw, y: cy + hd, z: z0 };
  const t0 = { x: cx - hw, y: cy - hd, z: z1 };
  const t1 = { x: cx + hw, y: cy - hd, z: z1 };
  const t2 = { x: cx + hw, y: cy + hd, z: z1 };
  const t3 = { x: cx - hw, y: cy + hd, z: z1 };

  return [
    { group, vertices: [t0, t1, t2, t3], ...meta }, // top
    { group, vertices: [b3, b2, b1, b0], ...meta }, // bottom
    { group, vertices: [b0, b1, t1, t0], ...meta }, // south
    { group, vertices: [b1, b2, t2, t1], ...meta }, // east
    { group, vertices: [b2, b3, t3, t2], ...meta }, // north
    { group, vertices: [b3, b0, t0, t3], ...meta }, // west
  ];
}

function createCylinderFaces(cx, cy, radiusM, z0, z1, group, segments = CYLINDER_SEGMENTS, meta = {}) {
  const r = Math.max(0.01, radiusM);
  const faces = [];
  const bottom = [];
  const top = [];
  for (let i = 0; i < segments; i += 1) {
    const a = (i / segments) * Math.PI * 2;
    const x = cx + r * Math.cos(a);
    const y = cy + r * Math.sin(a);
    bottom.push({ x, y, z: z0 });
    top.push({ x, y, z: z1 });
  }
  for (let i = 0; i < segments; i += 1) {
    const next = (i + 1) % segments;
    faces.push({
      group,
      vertices: [bottom[i], bottom[next], top[next], top[i]],
      ...meta,
    });
  }
  faces.push({ group, vertices: top, ...meta });
  faces.push({ group, vertices: [...bottom].reverse(), ...meta });
  return faces;
}

function createOrientedPanelFace(start, end, z0, z1, normalOffset, group, meta = {}) {
  const dx = end.x - start.x;
  const dy = end.y - start.y;
  const len = Math.hypot(dx, dy);
  if (!Number.isFinite(len) || len < 1e-5) return null;
  const nx = -dy / len;
  const ny = dx / len;
  const ox = nx * normalOffset;
  const oy = ny * normalOffset;
  return {
    group,
    vertices: [
      { x: start.x + ox, y: start.y + oy, z: z0 },
      { x: end.x + ox, y: end.y + oy, z: z0 },
      { x: end.x + ox, y: end.y + oy, z: z1 },
      { x: start.x + ox, y: start.y + oy, z: z1 },
    ],
    ...meta,
  };
}

function formatZLabel(zM, unit) {
  return unit === 'mm' ? `Z ${Math.round(zM * 1000)} mm` : `Z ${zM.toFixed(2)} m`;
}

function computeBounds(faces, edges, dropLines) {
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  let minZ = Infinity;
  let maxZ = -Infinity;

  const include = (x, y, z) => {
    if (!Number.isFinite(x) || !Number.isFinite(y) || !Number.isFinite(z)) return;
    if (x < minX) minX = x;
    if (x > maxX) maxX = x;
    if (y < minY) minY = y;
    if (y > maxY) maxY = y;
    if (z < minZ) minZ = z;
    if (z > maxZ) maxZ = z;
  };

  for (const face of faces) {
    if (face.isGuide) continue;
    for (const v of face.vertices) include(v.x, v.y, v.z);
  }
  for (const edge of edges) {
    include(edge.x1, edge.y1, edge.z1);
    include(edge.x2, edge.y2, edge.z2);
  }
  for (const dl of dropLines) {
    include(dl.x1, dl.y1, dl.z1);
    include(dl.x2, dl.y2, dl.z2);
  }

  if (!Number.isFinite(minX)) {
    return {
      minX: 0,
      maxX: 10,
      minY: 0,
      maxY: 6,
      minZ: 0,
      maxZ: DEFAULT_WALL_HEIGHT_M,
      centerX: 5,
      centerY: 3,
      centerZ: DEFAULT_WALL_HEIGHT_M / 2,
      radius: 6,
    };
  }

  const hasWalls = faces.some((f) => f.group === 'MUROS');
  if (!hasWalls && edges.length >= 40) {
    const fullSpanX = maxX - minX;
    const fullSpanY = maxY - minY;
    const fullSpan = Math.max(fullSpanX, fullSpanY);
    const sampleCap = 4000;
    const count = Math.min(edges.length, sampleCap);
    const xs = new Float64Array(count);
    const ys = new Float64Array(count);
    const step = edges.length / count;
    let valid = 0;
    for (let k = 0; k < count; k += 1) {
      const e = edges[Math.floor(k * step)];
      const mx = (e.x1 + e.x2) * 0.5;
      const my = (e.y1 + e.y2) * 0.5;
      if (Number.isFinite(mx) && Number.isFinite(my)) {
        xs[valid] = mx;
        ys[valid] = my;
        valid += 1;
      }
    }
    if (valid >= 20) {
      const sx = xs.subarray(0, valid).sort();
      const sy = ys.subarray(0, valid).sort();
      const lo = Math.floor(valid * 0.02);
      const hi = Math.min(valid - 1, Math.floor(valid * 0.98));
      const rMinX = sx[lo];
      const rMaxX = sx[hi];
      const rMinY = sy[lo];
      const rMaxY = sy[hi];
      const rSpanX = rMaxX - rMinX;
      const rSpanY = rMaxY - rMinY;
      const robustSpan = Math.max(rSpanX, rSpanY);
      if (robustSpan > 0.5 && fullSpan > 4 * robustSpan) {
        const padX = Math.max(0.5, rSpanX * 0.05);
        const padY = Math.max(0.5, rSpanY * 0.05);
        minX = rMinX - padX;
        maxX = rMaxX + padX;
        minY = rMinY - padY;
        maxY = rMaxY + padY;
      }
    }
  }

  const centerX = (minX + maxX) / 2;
  const centerY = (minY + maxY) / 2;
  const centerZ = (minZ + maxZ) / 2;
  const dx = maxX - minX;
  const dy = maxY - minY;
  const dz = maxZ - minZ;
  const radius = Math.max(1.5, Math.hypot(dx, dy, dz) / 2);

  return { minX, maxX, minY, maxY, minZ, maxZ, centerX, centerY, centerZ, radius };
}

export function buildScene3D(
  project,
  { extrudeDxfLines = false, maxDxfExtrude = 400, maxDxfEdges = 8000, wallHeightM = null, showClearancePlane = true } = {}
) {
  const projCeiling = finite(project?.ceilingHeightM, 0);
  const overrideWallH = finite(wallHeightM, 0);
  const H = overrideWallH > 0 ? overrideWallH : projCeiling > 0 ? projCeiling : DEFAULT_WALL_HEIGHT_M;
  const thresholdM = Math.max(0, finite(project?.minClearanceThresholdM, 0));
  const unit = project?.unit === 'm' ? 'm' : 'mm';

  const faces = [];
  const edges = [];
  const dropLines = [];
  const labels = [];

  const summary = summarizeProject(project);
  const vertices = summary.vertices || [];
  const segments = Array.isArray(project?.segments) ? project.segments : [];

  // 1. Floor polygon at Z = 0
  const floorVerts =
    vertices.length > 2 && summary.closingVector.distanceM < 1e-4 ? vertices.slice(0, -1) : vertices;
  if (floorVerts.length >= 3) {
    faces.push({
      group: 'SUELO',
      color: '#162334',
      stroke: '#2c415c',
      opacity: 0.92,
      doubleSided: true,
      vertices: floorVerts.map((v) => ({ x: finite(v.x), y: finite(v.y), z: 0 })),
    });
  }

  // 2. Vertical wall quads Z = 0..H
  for (let i = 0; i < segments.length && i + 1 < vertices.length; i += 1) {
    const a = vertices[i];
    const b = vertices[i + 1];
    if (!a || !b) continue;
    const len = Math.hypot(b.x - a.x, b.y - a.y);
    if (!Number.isFinite(len) || len < 1e-5) continue;
    faces.push({
      group: 'MUROS',
      color: '#9fb3c8',
      stroke: '#dce7f5',
      translucent: true,
      doubleSided: true,
      label: segments[i]?.label || `Muro ${i + 1}`,
      vertices: [
        { x: a.x, y: a.y, z: 0 },
        { x: b.x, y: b.y, z: 0 },
        { x: b.x, y: b.y, z: H },
        { x: a.x, y: a.y, z: H },
      ],
    });
    edges.push({
      x1: a.x, y1: a.y, z1: 0,
      x2: b.x, y2: b.y, z2: 0,
      color: '#e2e8f0', width: 1.5,
    });
    edges.push({
      x1: a.x, y1: a.y, z1: H,
      x2: b.x, y2: b.y, z2: H,
      color: '#94a3b8', width: 1.1,
    });
    edges.push({
      x1: a.x, y1: a.y, z1: 0,
      x2: a.x, y2: a.y, z2: H,
      color: '#64748b', width: 1,
    });
  }

  // 3. Openings vertical panels
  for (const op of project?.openings || []) {
    const segIdx = Number(op?.segmentIndex);
    if (!Number.isInteger(segIdx) || segIdx < 0 || segIdx + 1 >= vertices.length) continue;
    const segStart = vertices[segIdx];
    const segEnd = vertices[segIdx + 1];
    const ep = computeOpeningEndpoints(segStart, segEnd, op.offsetM, op.widthM);
    if (!ep || ep.actualWidthM < 1e-4) continue;
    const { z0, z1 } = getOpeningVerticalRange(op.type, H);
    const isWindow = String(op.type || '').toLowerCase().includes('ventana');
    const color = isWindow ? '#38bdf8' : '#34d399';
    const stroke = isWindow ? '#bae6fd' : '#a7f3d0';
    // Slight offset outward/inward to avoid coplanar overlap with wall quads
    const front = createOrientedPanelFace(ep.start, ep.end, z0, z1, 0.03, 'ACCESOS', {
      color,
      stroke,
      opacity: isWindow ? 0.65 : 0.78,
      doubleSided: true,
      label: op.label || op.type || 'Acceso',
    });
    const back = createOrientedPanelFace(ep.start, ep.end, z0, z1, -0.03, 'ACCESOS', {
      color,
      stroke,
      opacity: isWindow ? 0.65 : 0.78,
      doubleSided: true,
      skipExport: true,
    });
    if (front) faces.push(front);
    if (back) faces.push(back);
    labels.push({
      x: ep.mid.x,
      y: ep.mid.y,
      z: z1 + 0.18,
      text: `${op.label || op.type || 'Acceso'} (${ep.actualWidthM.toFixed(2)} m)`,
      alert: false,
      kind: 'opening',
    });
  }

  // 4. Floor obstacles
  for (const obs of project?.obstacles || []) {
    const cx = finite(obs?.x);
    const cy = finite(obs?.y);
    const w = Math.max(0.05, finite(obs?.widthM, 0.4));
    const d = Math.max(0.05, finite(obs?.depthM, w));
    const h = getObstacleHeightM(obs?.type, H);
    const meta = {
      color: '#38bdf8',
      stroke: '#0ea5e9',
      opacity: 0.88,
      label: obs?.label || obs?.type || 'Obstáculo',
    };
    if (obs?.shape === 'circle') {
      faces.push(...createCylinderFaces(cx, cy, w / 2, 0, h, 'OBSTACULOS_SUELO', CYLINDER_SEGMENTS, meta));
    } else {
      faces.push(...createBoxFaces(cx, cy, w, d, 0, h, 'OBSTACULOS_SUELO', meta));
    }
    labels.push({
      x: cx,
      y: cy,
      z: h + 0.15,
      text: obs?.label || obs?.type || 'Obstáculo',
      alert: false,
      kind: 'obstacle',
    });
  }

  // 5. Overhead elements + vertical dropLines + clearance labels
  for (const ov of project?.overheads || []) {
    const cx = finite(ov?.x);
    const cy = finite(ov?.y);
    const w = Math.max(0.05, finite(ov?.widthM, 1));
    const d = Math.max(0.05, finite(ov?.depthM, 0.4));
    const z0 = Math.max(0, finite(ov?.zClearanceM, 0));
    const z1 = z0 + OVERHEAD_THICKNESS_M;
    const alert = thresholdM > 0 && z0 < thresholdM;
    const group = alert ? 'AEREOS_ALERTA' : 'ELEMENTOS_AEREOS';
    const meta = {
      color: alert ? '#f87171' : '#f59e0b',
      stroke: alert ? '#fecaca' : '#fde68a',
      opacity: 0.9,
      alert,
      label: ov?.label || ov?.type || 'Aéreo',
    };
    faces.push(...createBoxFaces(cx, cy, w, d, z0, z1, group, meta));

    const hw = w / 2;
    const hd = d / 2;
    const corners = [
      { x: cx - hw, y: cy - hd },
      { x: cx + hw, y: cy - hd },
      { x: cx + hw, y: cy + hd },
      { x: cx - hw, y: cy + hd },
    ];
    for (const c of corners) {
      dropLines.push({
        x1: c.x, y1: c.y, z1: 0,
        x2: c.x, y2: c.y, z2: z0,
        color: alert ? '#f87171' : '#f59e0b',
        alert,
      });
    }

    const baseText = ov?.label || ov?.type || 'Aéreo';
    labels.push({
      x: cx,
      y: cy,
      z: z1 + 0.15,
      text: `${baseText} · ${formatZLabel(z0, unit)}${alert ? ' !' : ''}`,
      alert,
      kind: 'overhead',
    });
  }

  // 6. Imported DXF floor edges and optional vertical extrusion (capped & length-prioritized)
  const cadImport = project?.cadImport;
  if (cadImport && Array.isArray(cadImport.lines)) {
    const measuredLines = [];
    const buckets = DXF_BUCKET_THRESHOLDS.map(() => []);
    let unmeasuredTotal = 0;

    for (let i = 0; i < cadImport.lines.length; i += 1) {
      const line = cadImport.lines[i];
      const x1 = finite(line?.x1, NaN);
      const y1 = finite(line?.y1, NaN);
      const x2 = finite(line?.x2, NaN);
      const y2 = finite(line?.y2, NaN);
      if (![x1, y1, x2, y2].every(Number.isFinite)) continue;
      const isMeasured = Number.isFinite(Number(line?.measuredLengthM)) && Number(line.measuredLengthM) > 0;
      if (isMeasured) {
        measuredLines.push({ x1, y1, x2, y2, isMeasured: true });
      } else {
        const len = Math.hypot(x2 - x1, y2 - y1);
        let bIdx = DXF_BUCKET_THRESHOLDS.length - 1;
        for (let b = 0; b < DXF_BUCKET_THRESHOLDS.length - 1; b += 1) {
          if (len >= DXF_BUCKET_THRESHOLDS[b]) {
            bIdx = b;
            break;
          }
        }
        buckets[bIdx].push({ x1, y1, x2, y2, isMeasured: false });
        unmeasuredTotal += 1;
      }
    }

    const edgeCap = Math.max(0, Math.floor(finite(maxDxfEdges, 8000)));
    const selectedEdges = measuredLines.slice(0, edgeCap);
    let remaining = edgeCap - selectedEdges.length;

    if (remaining > 0 && unmeasuredTotal > 0) {
      for (let b = 0; b < buckets.length && remaining > 0; b += 1) {
        const list = buckets[b];
        if (list.length === 0) continue;
        if (list.length <= remaining) {
          for (let i = 0; i < list.length; i += 1) selectedEdges.push(list[i]);
          remaining -= list.length;
        } else {
          const stride = list.length / remaining;
          for (let k = 0; k < remaining; k += 1) {
            selectedEdges.push(list[Math.floor(k * stride)]);
          }
          remaining = 0;
        }
      }
    }

    for (const ln of selectedEdges) {
      edges.push({
        x1: ln.x1, y1: ln.y1, z1: 0,
        x2: ln.x2, y2: ln.y2, z2: 0,
        color: ln.isMeasured ? '#34d399' : '#94a3b8',
        width: ln.isMeasured ? 1.8 : 1.1,
        isDxf: true,
        isMeasured: ln.isMeasured,
      });
    }

    const maxExtraCurveEdges = 2000;
    let extraCurveEdges = 0;

    if (Array.isArray(cadImport.circles) && extraCurveEdges < maxExtraCurveEdges) {
      for (const c of cadImport.circles) {
        if (extraCurveEdges + CYLINDER_SEGMENTS > maxExtraCurveEdges) break;
        const cx = finite(c?.cx, NaN);
        const cy = finite(c?.cy, NaN);
        const r = finite(c?.radiusM, NaN);
        if (![cx, cy, r].every(Number.isFinite) || r <= 0) continue;
        for (let i = 0; i < CYLINDER_SEGMENTS; i += 1) {
          const a1 = (i / CYLINDER_SEGMENTS) * Math.PI * 2;
          const a2 = ((i + 1) / CYLINDER_SEGMENTS) * Math.PI * 2;
          edges.push({
            x1: cx + r * Math.cos(a1),
            y1: cy + r * Math.sin(a1),
            z1: 0,
            x2: cx + r * Math.cos(a2),
            y2: cy + r * Math.sin(a2),
            z2: 0,
            color: '#64748b',
            width: 0.9,
            isDxf: true,
          });
          extraCurveEdges += 1;
        }
      }
    }

    if (Array.isArray(cadImport.arcs) && extraCurveEdges < maxExtraCurveEdges) {
      const steps = 12;
      for (const a of cadImport.arcs) {
        if (extraCurveEdges + steps > maxExtraCurveEdges) break;
        const cx = finite(a?.cx, NaN);
        const cy = finite(a?.cy, NaN);
        const r = finite(a?.radiusM, NaN);
        if (![cx, cy, r].every(Number.isFinite) || r <= 0) continue;
        const startDeg = finite(a?.startAngleDeg, 0);
        let endDeg = finite(a?.endAngleDeg, 360);
        if (endDeg < startDeg) endDeg += 360;
        for (let i = 0; i < steps; i += 1) {
          const a1 = ((startDeg + ((endDeg - startDeg) * i) / steps) * Math.PI) / 180;
          const a2 = ((startDeg + ((endDeg - startDeg) * (i + 1)) / steps) * Math.PI) / 180;
          edges.push({
            x1: cx + r * Math.cos(a1),
            y1: cy + r * Math.sin(a1),
            z1: 0,
            x2: cx + r * Math.cos(a2),
            y2: cy + r * Math.sin(a2),
            z2: 0,
            color: '#64748b',
            width: 0.9,
            isDxf: true,
          });
          extraCurveEdges += 1;
        }
      }
    }

    if (extrudeDxfLines) {
      const limit = Math.max(0, Math.floor(finite(maxDxfExtrude, 400)));
      const ordered = selectedEdges.slice(0, limit);
      for (const ln of ordered) {
        if (Math.hypot(ln.x2 - ln.x1, ln.y2 - ln.y1) < 1e-4) continue;
        faces.push({
          group: 'DXF_EXTRUSION',
          color: ln.isMeasured ? '#34d399' : '#64748b',
          stroke: ln.isMeasured ? '#6ee7b7' : '#94a3b8',
          translucent: true,
          doubleSided: true,
          vertices: [
            { x: ln.x1, y: ln.y1, z: 0 },
            { x: ln.x2, y: ln.y2, z: 0 },
            { x: ln.x2, y: ln.y2, z: H },
            { x: ln.x1, y: ln.y1, z: H },
          ],
        });
      }
    }
  }

  const bounds = computeBounds(faces, edges, dropLines);

  // 7. Minimum clearance guide plane at Z = thresholdM
  if (showClearancePlane && thresholdM > 0) {
    const pad = 0.6;
    const x0 = bounds.minX - pad;
    const x1 = bounds.maxX + pad;
    const y0 = bounds.minY - pad;
    const y1 = bounds.maxY + pad;
    faces.push({
      group: 'GALIBO_MIN',
      isGuide: true,
      doubleSided: true,
      color: '#f87171',
      stroke: 'rgba(248, 113, 113, 0.75)',
      opacity: 0.12,
      vertices: [
        { x: x0, y: y0, z: thresholdM },
        { x: x1, y: y0, z: thresholdM },
        { x: x1, y: y1, z: thresholdM },
        { x: x0, y: y1, z: thresholdM },
      ],
    });
  }

  return {
    faces,
    edges,
    dropLines,
    labels,
    bounds,
    wallHeightM: H,
    thresholdM,
  };
}

function fmtObj(n) {
  return Number.isFinite(n) ? n.toFixed(4) : '0.0000';
}

export function generateObj3D(project, { unit = project?.unit || 'mm', extrudeDxfLines = false } = {}) {
  const effectiveUnit = unit === 'm' ? 'm' : 'mm';
  const scale = effectiveUnit === 'mm' ? 1000 : 1;
  const scene = buildScene3D(project, { extrudeDxfLines, showClearancePlane: false });

  const out = [];
  out.push(`# Leica DISTO Field Studio - Exportacion OBJ (${effectiveUnit})`);
  out.push(`# Proyecto: ${sanitizeDxfText(project?.name || 'Sin nombre')}`);
  out.push(`# Ejes: CAD dextrogiro (+X Este, +Y Norte, +Z Arriba)`);
  out.push('');

  const byGroup = new Map();
  for (const face of scene.faces) {
    if (face.isGuide || face.skipExport || !Array.isArray(face.vertices) || face.vertices.length < 3) {
      continue;
    }
    const g = face.group || 'MODELO';
    if (!byGroup.has(g)) byGroup.set(g, []);
    byGroup.get(g).push(face);
  }

  let vertexOffset = 1;
  for (const [groupName, groupFaces] of byGroup.entries()) {
    out.push(`g ${groupName}`);
    for (const face of groupFaces) {
      const indices = [];
      for (const v of face.vertices) {
        const x = finite(v.x) * scale;
        const y = finite(v.y) * scale;
        const z = finite(v.z) * scale;
        out.push(`v ${fmtObj(x)} ${fmtObj(y)} ${fmtObj(z)}`);
        indices.push(vertexOffset);
        vertexOffset += 1;
      }
      out.push(`f ${indices.join(' ')}`);
    }
    out.push('');
  }

  return `${out.join('\n')}\n`;
}

function fmtDxf(n) {
  return Number.isFinite(n) ? n.toFixed(4) : '0.0000';
}

function pushPair(lines, code, value) {
  lines.push(String(code), String(value));
}

function emit3dFace(lines, layer, p1, p2, p3, p4) {
  pushPair(lines, 0, '3DFACE');
  pushPair(lines, 8, layer);
  pushPair(lines, 10, fmtDxf(p1.x));
  pushPair(lines, 20, fmtDxf(p1.y));
  pushPair(lines, 30, fmtDxf(p1.z));
  pushPair(lines, 11, fmtDxf(p2.x));
  pushPair(lines, 21, fmtDxf(p2.y));
  pushPair(lines, 31, fmtDxf(p2.z));
  pushPair(lines, 12, fmtDxf(p3.x));
  pushPair(lines, 22, fmtDxf(p3.y));
  pushPair(lines, 32, fmtDxf(p3.z));
  pushPair(lines, 13, fmtDxf(p4.x));
  pushPair(lines, 23, fmtDxf(p4.y));
  pushPair(lines, 33, fmtDxf(p4.z));
}

function emitDxfLine(lines, layer, x1, y1, z1, x2, y2, z2) {
  pushPair(lines, 0, 'LINE');
  pushPair(lines, 8, layer);
  pushPair(lines, 10, fmtDxf(x1));
  pushPair(lines, 20, fmtDxf(y1));
  pushPair(lines, 30, fmtDxf(z1));
  pushPair(lines, 11, fmtDxf(x2));
  pushPair(lines, 21, fmtDxf(y2));
  pushPair(lines, 31, fmtDxf(z2));
}

const GROUP_TO_DXF_LAYER = {
  MUROS: '01_MUROS_3D',
  OBSTACULOS_SUELO: '02_OBSTACULOS_3D',
  ELEMENTOS_AEREOS: '03_AEREOS_3D',
  AEREOS_ALERTA: '03_AEREOS_ALERTA_3D',
  ACCESOS: '04_ACCESOS_3D',
  SUELO: '05_SUELO_3D',
  DXF_EXTRUSION: '06_DXF_BASE',
};

const DXF_3D_LAYERS = [
  { name: '01_MUROS_3D', color: 7 },
  { name: '02_OBSTACULOS_3D', color: 4 },
  { name: '03_AEREOS_3D', color: 2 },
  { name: '03_AEREOS_ALERTA_3D', color: 1 },
  { name: '04_ACCESOS_3D', color: 3 },
  { name: '05_SUELO_3D', color: 8 },
  { name: '06_DXF_BASE', color: 9 },
];

export function generateDxf3D(project, { unit = project?.unit || 'mm', extrudeDxfLines = false } = {}) {
  const effectiveUnit = unit === 'm' ? 'm' : 'mm';
  const scale = effectiveUnit === 'mm' ? 1000 : 1;
  const scene = buildScene3D(project, { extrudeDxfLines, maxDxfEdges: 50000, showClearancePlane: false });

  const lines = [];
  // HEADER
  pushPair(lines, 0, 'SECTION');
  pushPair(lines, 2, 'HEADER');
  pushPair(lines, 9, '$ACADVER');
  pushPair(lines, 1, 'AC1009');
  pushPair(lines, 9, '$EXTMIN');
  pushPair(lines, 10, fmtDxf(scene.bounds.minX * scale));
  pushPair(lines, 20, fmtDxf(scene.bounds.minY * scale));
  pushPair(lines, 30, fmtDxf(scene.bounds.minZ * scale));
  pushPair(lines, 9, '$EXTMAX');
  pushPair(lines, 10, fmtDxf(scene.bounds.maxX * scale));
  pushPair(lines, 20, fmtDxf(scene.bounds.maxY * scale));
  pushPair(lines, 30, fmtDxf(scene.bounds.maxZ * scale));
  pushPair(lines, 0, 'ENDSEC');

  // TABLES (LAYER)
  pushPair(lines, 0, 'SECTION');
  pushPair(lines, 2, 'TABLES');
  pushPair(lines, 0, 'TABLE');
  pushPair(lines, 2, 'LAYER');
  pushPair(lines, 70, DXF_3D_LAYERS.length);
  for (const layer of DXF_3D_LAYERS) {
    pushPair(lines, 0, 'LAYER');
    pushPair(lines, 2, layer.name);
    pushPair(lines, 70, 0);
    pushPair(lines, 62, layer.color);
    pushPair(lines, 6, 'CONTINUOUS');
  }
  pushPair(lines, 0, 'ENDTAB');
  pushPair(lines, 0, 'ENDSEC');

  // ENTITIES
  pushPair(lines, 0, 'SECTION');
  pushPair(lines, 2, 'ENTITIES');

  const scalePt = (v) => ({
    x: finite(v.x) * scale,
    y: finite(v.y) * scale,
    z: finite(v.z) * scale,
  });

  for (const face of scene.faces) {
    if (face.isGuide || face.skipExport || !Array.isArray(face.vertices) || face.vertices.length < 3) {
      continue;
    }
    const layer = GROUP_TO_DXF_LAYER[face.group] || '01_MUROS_3D';
    const verts = face.vertices.map(scalePt);
    if (verts.length === 3) {
      emit3dFace(lines, layer, verts[0], verts[1], verts[2], verts[2]);
    } else if (verts.length === 4) {
      emit3dFace(lines, layer, verts[0], verts[1], verts[2], verts[3]);
    } else {
      // Fan triangulation for n-gons (e.g., floor polygon with >4 vertices)
      for (let i = 1; i + 1 < verts.length; i += 1) {
        emit3dFace(lines, layer, verts[0], verts[i], verts[i + 1], verts[i + 1]);
      }
    }
  }

  for (const edge of scene.edges) {
    if (!edge.isDxf) continue;
    emitDxfLine(
      lines,
      '06_DXF_BASE',
      finite(edge.x1) * scale,
      finite(edge.y1) * scale,
      finite(edge.z1) * scale,
      finite(edge.x2) * scale,
      finite(edge.y2) * scale,
      finite(edge.z2) * scale
    );
  }

  pushPair(lines, 0, 'ENDSEC');
  pushPair(lines, 0, 'EOF');
  return `${lines.join(CRLF)}${CRLF}`;
}
