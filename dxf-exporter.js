import { computeVertices, computeOpeningEndpoints, summarizeProject } from './survey-geometry.js';

const CRLF = '\r\n';

export function sanitizeDxfText(text) {
  if (text === null || text === undefined) {
    return '';
  }
  return String(text)
    .replace(/[\r\n\t]+/g, ' ')
    .replace(/°/g, 'deg')
    .replace(/[Øø]/g, 'D')
    .replace(/Δ/g, 'd')
    .replace(/²/g, '2')
    .replace(/³/g, '3')
    .replace(/±/g, '+/-')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^\x20-\x7E]/g, '')
    .trim();
}

function fmt(value) {
  const num = Number(value);
  return Number.isFinite(num) ? num.toFixed(4) : '0.0000';
}

function fmtUnit(meters, unit) {
  const num = Number(meters);
  if (!Number.isFinite(num)) return unit === 'mm' ? '0mm' : '0.00m';
  return unit === 'mm' ? `${Math.round(num * 1000)}mm` : `${num.toFixed(2)}m`;
}

function pushPair(lines, code, value) {
  lines.push(String(code), String(value));
}

function emitLine(lines, layer, x1, y1, z1, x2, y2, z2) {
  pushPair(lines, 0, 'LINE');
  pushPair(lines, 8, layer);
  pushPair(lines, 10, fmt(x1));
  pushPair(lines, 20, fmt(y1));
  pushPair(lines, 30, fmt(z1));
  pushPair(lines, 11, fmt(x2));
  pushPair(lines, 21, fmt(y2));
  pushPair(lines, 31, fmt(z2));
}

function emitCircle(lines, layer, cx, cy, z, radius) {
  pushPair(lines, 0, 'CIRCLE');
  pushPair(lines, 8, layer);
  pushPair(lines, 10, fmt(cx));
  pushPair(lines, 20, fmt(cy));
  pushPair(lines, 30, fmt(z));
  pushPair(lines, 40, fmt(Math.max(0.0001, radius)));
}

function emitArc(lines, layer, cx, cy, z, radius, startDeg, endDeg) {
  pushPair(lines, 0, 'ARC');
  pushPair(lines, 8, layer);
  pushPair(lines, 10, fmt(cx));
  pushPair(lines, 20, fmt(cy));
  pushPair(lines, 30, fmt(z));
  pushPair(lines, 40, fmt(Math.max(0.0001, radius)));
  pushPair(lines, 50, (Number.isFinite(Number(startDeg)) ? Number(startDeg) : 0).toFixed(2));
  pushPair(lines, 51, (Number.isFinite(Number(endDeg)) ? Number(endDeg) : 360).toFixed(2));
}

function emitPolyline(lines, layer, points, closed = false, elevation = 0) {
  if (!points || points.length < 2) {
    return;
  }
  pushPair(lines, 0, 'POLYLINE');
  pushPair(lines, 8, layer);
  pushPair(lines, 66, 1);
  pushPair(lines, 10, '0.0000');
  pushPair(lines, 20, '0.0000');
  pushPair(lines, 30, fmt(elevation));
  pushPair(lines, 70, closed ? 1 : 0);

  for (const pt of points) {
    pushPair(lines, 0, 'VERTEX');
    pushPair(lines, 8, layer);
    pushPair(lines, 10, fmt(pt.x));
    pushPair(lines, 20, fmt(pt.y));
    pushPair(lines, 30, fmt(elevation));
  }

  pushPair(lines, 0, 'SEQEND');
  pushPair(lines, 8, layer);
}

function emitText(lines, layer, x, y, z, height, text, rotationDeg = 0) {
  const clean = sanitizeDxfText(text);
  if (!clean) return;
  pushPair(lines, 0, 'TEXT');
  pushPair(lines, 8, layer);
  pushPair(lines, 10, fmt(x));
  pushPair(lines, 20, fmt(y));
  pushPair(lines, 30, fmt(z));
  pushPair(lines, 40, fmt(height));
  pushPair(lines, 1, clean);
  if (Number.isFinite(rotationDeg) && Math.abs(rotationDeg) > 0.01) {
    pushPair(lines, 50, rotationDeg.toFixed(2));
  }
}

function computeAllBounds(project, vertices, scale) {
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;

  const include = (x, y) => {
    if (!Number.isFinite(x) || !Number.isFinite(y)) return;
    if (x < minX) minX = x;
    if (x > maxX) maxX = x;
    if (y < minY) minY = y;
    if (y > maxY) maxY = y;
  };

  for (const v of vertices) {
    include(v.x * scale, v.y * scale);
  }
  for (const obs of project.obstacles || []) {
    const hw = (Number(obs.widthM) || 0.4) * scale / 2;
    const hd = (obs.shape === 'circle' ? Number(obs.widthM) || 0.4 : Number(obs.depthM) || Number(obs.widthM) || 0.4) * scale / 2;
    const cx = (Number(obs.x) || 0) * scale;
    const cy = (Number(obs.y) || 0) * scale;
    include(cx - hw, cy - hd);
    include(cx + hw, cy + hd);
  }
  for (const ov of project.overheads || []) {
    const hw = (Number(ov.widthM) || 0.5) * scale / 2;
    const hd = (Number(ov.depthM) || 0.5) * scale / 2;
    const cx = (Number(ov.x) || 0) * scale;
    const cy = (Number(ov.y) || 0) * scale;
    include(cx - hw, cy - hd);
    include(cx + hw, cy + hd);
  }
  const cad = project.cadImport;
  if (cad) {
    for (const l of cad.lines || []) {
      include(l.x1 * scale, l.y1 * scale);
      include(l.x2 * scale, l.y2 * scale);
    }
    for (const c of cad.circles || []) {
      include((c.cx - c.radiusM) * scale, (c.cy - c.radiusM) * scale);
      include((c.cx + c.radiusM) * scale, (c.cy + c.radiusM) * scale);
    }
    for (const a of cad.arcs || []) {
      include((a.cx - a.radiusM) * scale, (a.cy - a.radiusM) * scale);
      include((a.cx + a.radiusM) * scale, (a.cy + a.radiusM) * scale);
    }
  }

  if (!Number.isFinite(minX)) {
    return { minX: 0, maxX: 10 * scale, minY: 0, maxY: 10 * scale };
  }
  return { minX, maxX, minY, maxY };
}

function emitLayer(lines, name, colorNumber, linetype) {
  pushPair(lines, 0, 'LAYER');
  pushPair(lines, 2, name);
  pushPair(lines, 70, 0);
  pushPair(lines, 62, colorNumber);
  pushPair(lines, 6, linetype);
}

export function generateDxf(project, options = {}) {
  const unit = options.unit === 'm' || options.unit === 'mm' ? options.unit : project?.unit === 'm' ? 'm' : 'mm';
  const elevateOverheadZ = options.elevateOverheadZ !== false;
  const scale = unit === 'mm' ? 1000 : 1;

  const segments = Array.isArray(project?.segments) ? project.segments : [];
  const obstacles = Array.isArray(project?.obstacles) ? project.obstacles : [];
  const overheads = Array.isArray(project?.overheads) ? project.overheads : [];
  const openings = Array.isArray(project?.openings) ? project.openings : [];
  const thresholdM = Number.isFinite(Number(project?.minClearanceThresholdM))
    ? Number(project.minClearanceThresholdM)
    : 0;

  const { vertices, closingVector } = computeVertices(segments);
  const summary = summarizeProject(project);
  const bounds = computeAllBounds(project || {}, vertices, scale);
  const span = Math.max(bounds.maxX - bounds.minX, bounds.maxY - bounds.minY, 4 * scale);
  const margin = span * 0.12;
  const textHeight = Math.max(unit === 'mm' ? 120 : 0.12, span * 0.018);

  const lines = [];

  // HEADER
  pushPair(lines, 0, 'SECTION');
  pushPair(lines, 2, 'HEADER');
  pushPair(lines, 9, '$ACADVER');
  pushPair(lines, 1, 'AC1009');
  pushPair(lines, 9, '$MEASUREMENT');
  pushPair(lines, 70, 1);
  pushPair(lines, 9, '$EXTMIN');
  pushPair(lines, 10, fmt(bounds.minX - margin));
  pushPair(lines, 20, fmt(bounds.minY - margin - textHeight * 9));
  pushPair(lines, 30, '0.0000');
  pushPair(lines, 9, '$EXTMAX');
  pushPair(lines, 10, fmt(bounds.maxX + margin));
  pushPair(lines, 20, fmt(bounds.maxY + margin));
  pushPair(lines, 30, fmt((summary.minClearanceM ?? 0) * scale));
  pushPair(lines, 0, 'ENDSEC');

  // TABLES
  pushPair(lines, 0, 'SECTION');
  pushPair(lines, 2, 'TABLES');

  // LTYPE table
  pushPair(lines, 0, 'TABLE');
  pushPair(lines, 2, 'LTYPE');
  pushPair(lines, 70, 2);

  pushPair(lines, 0, 'LTYPE');
  pushPair(lines, 2, 'CONTINUOUS');
  pushPair(lines, 70, 0);
  pushPair(lines, 3, 'Solid line');
  pushPair(lines, 72, 65);
  pushPair(lines, 73, 0);
  pushPair(lines, 40, '0.0');

  const dashLen = unit === 'mm' ? 200.0 : 0.2;
  const gapLen = unit === 'mm' ? -120.0 : -0.12;
  pushPair(lines, 0, 'LTYPE');
  pushPair(lines, 2, 'DASHED');
  pushPair(lines, 70, 0);
  pushPair(lines, 3, 'Dashed __ __ __');
  pushPair(lines, 72, 65);
  pushPair(lines, 73, 2);
  pushPair(lines, 40, fmt(dashLen + Math.abs(gapLen)));
  pushPair(lines, 49, fmt(dashLen));
  pushPair(lines, 49, fmt(gapLen));
  pushPair(lines, 0, 'ENDTAB');

  // LAYER table
  const layerDefs = [
    ['01_PERIMETRO', 7, 'CONTINUOUS'],
    ['02_OBSTACULOS_SUELO', 4, 'CONTINUOUS'],
    ['03_ELEMENTOS_AEREOS', 2, 'DASHED'],
    ['03_AEREOS_ALERTA', 1, 'DASHED'],
    ['04_ACCESOS_CARPINTERIAS', 3, 'CONTINUOUS'],
    ['05_COTAS_TEXTOS', 8, 'CONTINUOUS'],
    ['06_COTAS_DISTO', 3, 'CONTINUOUS'],
    ['06_COTAS_ALERTA', 1, 'CONTINUOUS'],
  ];
  const seenLayers = new Set(layerDefs.map(([n]) => n));
  const cad = project?.cadImport;
  if (cad) {
    for (const item of [...(cad.lines || []), ...(cad.circles || []), ...(cad.arcs || [])]) {
      const cleanLayer = sanitizeDxfText(item.layer || '0') || '0';
      if (cleanLayer !== '0' && !seenLayers.has(cleanLayer)) {
        seenLayers.add(cleanLayer);
        layerDefs.push([cleanLayer, 7, 'CONTINUOUS']);
      }
    }
  }

  pushPair(lines, 0, 'TABLE');
  pushPair(lines, 2, 'LAYER');
  pushPair(lines, 70, layerDefs.length);
  for (const [name, color, ltype] of layerDefs) {
    emitLayer(lines, name, color, ltype);
  }
  pushPair(lines, 0, 'ENDTAB');

  pushPair(lines, 0, 'ENDSEC');

  // ENTITIES
  pushPair(lines, 0, 'SECTION');
  pushPair(lines, 2, 'ENTITIES');

  // 1. Perimeter
  if (vertices.length >= 2) {
    const isClosed = summary.isClosed;
    const polyVerts =
      isClosed && vertices.length > 2 && closingVector.distanceM < 1e-4
        ? vertices.slice(0, -1)
        : vertices;
    emitPolyline(
      lines,
      '01_PERIMETRO',
      polyVerts.map((v) => ({ x: v.x * scale, y: v.y * scale })),
      isClosed,
      0
    );

    for (let i = 0; i < segments.length && i + 1 < vertices.length; i += 1) {
      const seg = segments[i];
      const a = vertices[i];
      const b = vertices[i + 1];
      const midX = ((a.x + b.x) / 2) * scale;
      const midY = ((a.y + b.y) / 2) * scale;
      let rot = Number(seg.angleDeg) || 0;
      if (rot > 90 && rot < 270) rot -= 180;
      const label = seg.label
        ? `${seg.label} ${fmtUnit(seg.lengthM, unit)}`
        : `T${i + 1}: ${fmtUnit(seg.lengthM, unit)}`;
      emitText(lines, '05_COTAS_TEXTOS', midX, midY + textHeight * 0.4, 0, textHeight * 0.85, label, rot);
    }
  }

  // 2. Floor obstacles
  for (const obs of obstacles) {
    const cx = (Number(obs.x) || 0) * scale;
    const cy = (Number(obs.y) || 0) * scale;
    const widthS = Math.max(0.05, Number(obs.widthM) || 0.4) * scale;
    const depthS = Math.max(0.05, Number(obs.depthM) || Number(obs.widthM) || 0.4) * scale;

    if (obs.shape === 'circle') {
      emitCircle(lines, '02_OBSTACULOS_SUELO', cx, cy, 0, widthS / 2);
    } else {
      const hw = widthS / 2;
      const hd = depthS / 2;
      const rect = [
        { x: cx - hw, y: cy - hd },
        { x: cx + hw, y: cy - hd },
        { x: cx + hw, y: cy + hd },
        { x: cx - hw, y: cy + hd },
      ];
      emitPolyline(lines, '02_OBSTACULOS_SUELO', rect, true, 0);
      emitLine(lines, '02_OBSTACULOS_SUELO', cx - hw, cy - hd, 0, cx + hw, cy + hd, 0);
      emitLine(lines, '02_OBSTACULOS_SUELO', cx + hw, cy - hd, 0, cx - hw, cy + hd, 0);
    }

    const label = obs.label || obs.type || 'OBSTACULO';
    emitText(
      lines,
      '05_COTAS_TEXTOS',
      cx + widthS * 0.55,
      cy + textHeight * 0.15,
      0,
      textHeight * 0.75,
      label,
      0
    );
  }

  // 3. Overhead elements
  for (const ov of overheads) {
    const cx = (Number(ov.x) || 0) * scale;
    const cy = (Number(ov.y) || 0) * scale;
    const widthS = Math.max(0.1, Number(ov.widthM) || 0.6) * scale;
    const depthS = Math.max(0.1, Number(ov.depthM) || 0.6) * scale;
    const zClearM = Number.isFinite(Number(ov.zClearanceM)) ? Number(ov.zClearanceM) : 0;
    const zEntity = elevateOverheadZ ? zClearM * scale : 0;
    const isAlert = thresholdM > 0 && zClearM < thresholdM;
    const layer = isAlert ? '03_AEREOS_ALERTA' : '03_ELEMENTOS_AEREOS';

    const hw = widthS / 2;
    const hd = depthS / 2;
    const rect = [
      { x: cx - hw, y: cy - hd },
      { x: cx + hw, y: cy - hd },
      { x: cx + hw, y: cy + hd },
      { x: cx - hw, y: cy + hd },
    ];
    emitPolyline(lines, layer, rect, true, zEntity);
    emitLine(lines, layer, cx - hw, cy - hd, zEntity, cx + hw, cy + hd, zEntity);
    emitLine(lines, layer, cx + hw, cy - hd, zEntity, cx - hw, cy + hd, zEntity);

    const tag = `${ov.label || ov.type || 'AEREO'} Z=${fmtUnit(zClearM, unit)}${isAlert ? ' [ALERTA]' : ''}`;
    emitText(lines, '05_COTAS_TEXTOS', cx - hw, cy + hd + textHeight * 0.35, zEntity, textHeight * 0.75, tag, 0);
  }

  // 4. Wall openings / accesses
  for (const op of openings) {
    const segIdx = Number(op.segmentIndex);
    if (!Number.isInteger(segIdx) || segIdx < 0 || segIdx + 1 >= vertices.length) {
      continue;
    }
    const endpoints = computeOpeningEndpoints(vertices[segIdx], vertices[segIdx + 1], op.offsetM, op.widthM);
    if (!endpoints) continue;

    const x1 = endpoints.start.x * scale;
    const y1 = endpoints.start.y * scale;
    const x2 = endpoints.end.x * scale;
    const y2 = endpoints.end.y * scale;
    emitLine(lines, '04_ACCESOS_CARPINTERIAS', x1, y1, 0, x2, y2, 0);

    const dx = x2 - x1;
    const dy = y2 - y1;
    const len = Math.hypot(dx, dy);
    if (len > 1e-6) {
      const nx = (-dy / len) * (textHeight * 0.75);
      const ny = (dx / len) * (textHeight * 0.75);
      emitLine(lines, '04_ACCESOS_CARPINTERIAS', x1 - nx, y1 - ny, 0, x1 + nx, y1 + ny, 0);
      emitLine(lines, '04_ACCESOS_CARPINTERIAS', x2 - nx, y2 - ny, 0, x2 + nx, y2 + ny, 0);
    }

    const opLabel = `${op.label || op.type || 'ACCESO'} ${fmtUnit(endpoints.actualWidthM, unit)}`;
    let rot = endpoints.angleDeg;
    if (rot > 90 && rot < 270) rot -= 180;
    emitText(
      lines,
      '05_COTAS_TEXTOS',
      endpoints.mid.x * scale,
      endpoints.mid.y * scale - textHeight * 1.1,
      0,
      textHeight * 0.72,
      opLabel,
      rot
    );
  }

  // 4b. Imported AutoCAD / CADCraft DXF overlay + live DISTO dimensions
  if (cad) {
    const cadTolM = Number.isFinite(Number(project?.cadToleranceM)) ? Number(project.cadToleranceM) : 0.02;
    for (const c of cad.circles || []) {
      const layer = sanitizeDxfText(c.layer || '0') || '0';
      emitCircle(lines, layer, c.cx * scale, c.cy * scale, 0, c.radiusM * scale);
    }
    for (const a of cad.arcs || []) {
      const layer = sanitizeDxfText(a.layer || '0') || '0';
      emitArc(lines, layer, a.cx * scale, a.cy * scale, 0, a.radiusM * scale, a.startAngleDeg, a.endAngleDeg);
    }
    for (const l of cad.lines || []) {
      const layer = sanitizeDxfText(l.layer || '0') || '0';
      const x1 = l.x1 * scale;
      const y1 = l.y1 * scale;
      const x2 = l.x2 * scale;
      const y2 = l.y2 * scale;
      emitLine(lines, layer, x1, y1, 0, x2, y2, 0);

      if (l.measuredLengthM !== null && Number.isFinite(Number(l.measuredLengthM))) {
        const deltaM = l.measuredLengthM - l.nominalLengthM;
        const outOfTol = cadTolM > 0 && Math.abs(deltaM) > cadTolM;
        const cotaLayer = outOfTol ? '06_COTAS_ALERTA' : '06_COTAS_DISTO';
        const dx = x2 - x1;
        const dy = y2 - y1;
        let rot = (Math.atan2(dy, dx) * 180) / Math.PI;
        if (rot > 90) rot -= 180;
        if (rot < -90) rot += 180;
        const sign = deltaM >= 0 ? '+' : '';
        const dimLabel =
          Math.abs(deltaM) >= 0.0005
            ? `${fmtUnit(l.measuredLengthM, unit)} (${sign}${fmtUnit(deltaM, unit)})`
            : fmtUnit(l.measuredLengthM, unit);
        emitText(
          lines,
          cotaLayer,
          (x1 + x2) / 2,
          (y1 + y2) / 2 + textHeight * 0.45,
          0,
          textHeight * 0.8,
          dimLabel,
          rot
        );
      }
    }
  }

  // 5. Summary block
  const summaryLines = [
    `PROYECTO: ${project?.name || 'Sin nombre'} (${project?.mode === 'vivienda' ? 'Vivienda' : 'Nave / Robotica'})`,
    `SUPERFICIE UTIL: ${summary.areaM2.toFixed(2)} m2 | PERIMETRO: ${fmtUnit(summary.perimeterM, unit)} | UNIDADES DXF: ${unit}`,
    `ENVOLVENTE: ${fmtUnit(summary.boundingBox.widthM, unit)} x ${fmtUnit(summary.boundingBox.heightM, unit)} | CIERRE: ${fmtUnit(summary.closingErrorM, unit)}`,
    summary.minClearanceM !== null
      ? `GALIBO Z_min: ${fmtUnit(summary.minClearanceM, unit)} (Umbral: ${fmtUnit(thresholdM, unit)} | Alertas: ${summary.clearanceViolations.length})`
      : `GALIBO Z_min: Sin elementos aereos registrados`,
  ];

  const baseY = bounds.minY - textHeight * 2.2;
  summaryLines.forEach((lineText, idx) => {
    emitText(
      lines,
      '05_COTAS_TEXTOS',
      bounds.minX,
      baseY - idx * textHeight * 1.45,
      0,
      textHeight * 0.85,
      lineText,
      0
    );
  });

  pushPair(lines, 0, 'ENDSEC');
  pushPair(lines, 0, 'EOF');

  return lines.join(CRLF) + CRLF;
}
