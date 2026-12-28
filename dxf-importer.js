export const UNIT_TO_METERS = {
  m: 1,
  cm: 0.01,
  mm: 0.001,
  in: 0.0254,
  ft: 0.3048,
};

const INSUNITS_MAP = {
  1: 'in',
  2: 'ft',
  4: 'mm',
  5: 'cm',
  6: 'm',
};

function cleanMtext(value) {
  return String(value ?? '')
    .replace(/\\P/g, ' ')
    .replace(/\\[A-Za-z][^;]*;/g, '')
    .replace(/[{}]/g, '')
    .trim();
}

function makePairs(dxfText) {
  const rawLines = String(dxfText ?? '').replace(/\r\n/g, '\n').replace(/\r/g, '\n').split('\n');
  const pairs = [];
  for (let i = 0; i + 1 < rawLines.length; i += 2) {
    const code = Number.parseInt(rawLines[i].trim(), 10);
    if (!Number.isFinite(code)) continue;
    pairs.push({ code, value: rawLines[i + 1].trim() });
  }
  return pairs;
}

function resolveScale(unitOverride, insunitsCode, rawBounds) {
  let detectedUnit = INSUNITS_MAP[insunitsCode] || null;
  if (!detectedUnit) {
    const spanX = Number.isFinite(rawBounds.minX) ? rawBounds.maxX - rawBounds.minX : 0;
    const spanY = Number.isFinite(rawBounds.minY) ? rawBounds.maxY - rawBounds.minY : 0;
    const maxSpan = Math.max(spanX, spanY);
    detectedUnit = maxSpan > 200 ? 'mm' : 'm';
  }

  const effectiveUnit =
    unitOverride && unitOverride !== 'auto' && UNIT_TO_METERS[unitOverride]
      ? unitOverride
      : detectedUnit;

  return {
    unit: effectiveUnit === 'in' || effectiveUnit === 'ft' ? 'm' : effectiveUnit,
    detectedUnit,
    sourceUnit: effectiveUnit,
    scale: UNIT_TO_METERS[effectiveUnit] || 1,
  };
}

export function parseDxf(dxfText, { unitOverride = 'auto' } = {}) {
  const pairs = makePairs(dxfText);
  let section = null;
  let pendingHeaderVar = null;
  let insunitsCode = 0;

  const rawLines = [];
  const rawCircles = [];
  const rawArcs = [];
  const rawTexts = [];

  const pushRawLine = (layer, x1, y1, x2, y2) => {
    if (![x1, y1, x2, y2].every(Number.isFinite)) return;
    rawLines.push({ layer: layer || '0', x1, y1, x2, y2 });
  };

  let i = 0;
  while (i < pairs.length) {
    const { code, value } = pairs[i];

    if (code === 0 && value === 'SECTION') {
      const next = pairs[i + 1];
      section = next && next.code === 2 ? next.value.toUpperCase() : null;
      i += next && next.code === 2 ? 2 : 1;
      continue;
    }

    if (code === 0 && value === 'ENDSEC') {
      section = null;
      pendingHeaderVar = null;
      i += 1;
      continue;
    }

    if (section === 'HEADER') {
      if (code === 9) {
        pendingHeaderVar = value;
      } else if (pendingHeaderVar === '$INSUNITS' && code === 70) {
        insunitsCode = Number.parseInt(value, 10) || 0;
        pendingHeaderVar = null;
      }
      i += 1;
      continue;
    }

    if (section !== 'ENTITIES') {
      i += 1;
      continue;
    }

    if (code !== 0) {
      i += 1;
      continue;
    }

    const entityType = value.toUpperCase();
    i += 1;

    if (entityType === 'POLYLINE') {
      let layer = '0';
      let flags = 0;
      const vertices = [];
      while (i < pairs.length) {
        const p = pairs[i];
        if (p.code === 0) {
          const subType = p.value.toUpperCase();
          if (subType === 'VERTEX') {
            i += 1;
            let vx = null;
            let vy = null;
            while (i < pairs.length && pairs[i].code !== 0) {
              const vp = pairs[i];
              if (vp.code === 10) vx = Number(vp.value);
              else if (vp.code === 20) vy = Number(vp.value);
              else if (vp.code === 8 && vp.value) layer = vp.value;
              i += 1;
            }
            if (vx !== null && vy !== null && Number.isFinite(vx) && Number.isFinite(vy)) {
              vertices.push({ x: vx, y: vy });
            }
            continue;
          }
          if (subType === 'SEQEND') {
            i += 1;
            while (i < pairs.length && pairs[i].code !== 0) i += 1;
            break;
          }
          break;
        }
        if (p.code === 8 && p.value) layer = p.value;
        else if (p.code === 70) flags = Number.parseInt(p.value, 10) || 0;
        i += 1;
      }

      const closed = (flags & 1) === 1;
      for (let k = 0; k + 1 < vertices.length; k += 1) {
        pushRawLine(layer, vertices[k].x, vertices[k].y, vertices[k + 1].x, vertices[k + 1].y);
      }
      if (closed && vertices.length >= 2) {
        const last = vertices[vertices.length - 1];
        const first = vertices[0];
        pushRawLine(layer, last.x, last.y, first.x, first.y);
      }
      continue;
    }

    // Collect single entity group pairs until next code 0
    const entityPairs = [];
    while (i < pairs.length && pairs[i].code !== 0) {
      entityPairs.push(pairs[i]);
      i += 1;
    }

    let layer = '0';
    for (const ep of entityPairs) {
      if (ep.code === 8 && ep.value) {
        layer = ep.value;
        break;
      }
    }

    if (entityType === 'LINE') {
      let x1 = NaN;
      let y1 = NaN;
      let x2 = NaN;
      let y2 = NaN;
      for (const ep of entityPairs) {
        if (ep.code === 10) x1 = Number(ep.value);
        else if (ep.code === 20) y1 = Number(ep.value);
        else if (ep.code === 11) x2 = Number(ep.value);
        else if (ep.code === 21) y2 = Number(ep.value);
      }
      pushRawLine(layer, x1, y1, x2, y2);
      continue;
    }

    if (entityType === 'LWPOLYLINE') {
      let flags = 0;
      const vertices = [];
      let curX = null;
      for (const ep of entityPairs) {
        if (ep.code === 70) {
          flags = Number.parseInt(ep.value, 10) || 0;
        } else if (ep.code === 10) {
          curX = Number(ep.value);
        } else if (ep.code === 20 && curX !== null) {
          const curY = Number(ep.value);
          if (Number.isFinite(curX) && Number.isFinite(curY)) {
            vertices.push({ x: curX, y: curY });
          }
          curX = null;
        }
      }
      const closed = (flags & 1) === 1;
      for (let k = 0; k + 1 < vertices.length; k += 1) {
        pushRawLine(layer, vertices[k].x, vertices[k].y, vertices[k + 1].x, vertices[k + 1].y);
      }
      if (closed && vertices.length >= 2) {
        const last = vertices[vertices.length - 1];
        const first = vertices[0];
        pushRawLine(layer, last.x, last.y, first.x, first.y);
      }
      continue;
    }

    if (entityType === 'CIRCLE') {
      let cx = NaN;
      let cy = NaN;
      let radius = NaN;
      for (const ep of entityPairs) {
        if (ep.code === 10) cx = Number(ep.value);
        else if (ep.code === 20) cy = Number(ep.value);
        else if (ep.code === 40) radius = Number(ep.value);
      }
      if (Number.isFinite(cx) && Number.isFinite(cy) && Number.isFinite(radius) && radius > 0) {
        rawCircles.push({ layer, cx, cy, radius });
      }
      continue;
    }

    if (entityType === 'ARC') {
      let cx = NaN;
      let cy = NaN;
      let radius = NaN;
      let startAngleDeg = 0;
      let endAngleDeg = 360;
      for (const ep of entityPairs) {
        if (ep.code === 10) cx = Number(ep.value);
        else if (ep.code === 20) cy = Number(ep.value);
        else if (ep.code === 40) radius = Number(ep.value);
        else if (ep.code === 50) startAngleDeg = Number(ep.value);
        else if (ep.code === 51) endAngleDeg = Number(ep.value);
      }
      if (
        Number.isFinite(cx) &&
        Number.isFinite(cy) &&
        Number.isFinite(radius) &&
        radius > 0 &&
        Number.isFinite(startAngleDeg) &&
        Number.isFinite(endAngleDeg)
      ) {
        rawArcs.push({ layer, cx, cy, radius, startAngleDeg, endAngleDeg });
      }
      continue;
    }

    if (entityType === 'TEXT' || entityType === 'MTEXT') {
      let x = NaN;
      let y = NaN;
      let height = 0.2;
      let text = '';
      for (const ep of entityPairs) {
        if (ep.code === 10) x = Number(ep.value);
        else if (ep.code === 20) y = Number(ep.value);
        else if (ep.code === 40) height = Number(ep.value);
        else if (ep.code === 1 || ep.code === 3) text += ep.value;
      }
      const cleaned = entityType === 'MTEXT' ? cleanMtext(text) : text.trim();
      if (Number.isFinite(x) && Number.isFinite(y) && cleaned) {
        rawTexts.push({ layer, x, y, height: Number.isFinite(height) && height > 0 ? height : 0.2, text: cleaned });
      }
    }
  }

  // Raw bounding box for unit auto-inference
  const rawBounds = { minX: Infinity, maxX: -Infinity, minY: Infinity, maxY: -Infinity };
  const includeRaw = (x, y) => {
    if (!Number.isFinite(x) || !Number.isFinite(y)) return;
    if (x < rawBounds.minX) rawBounds.minX = x;
    if (x > rawBounds.maxX) rawBounds.maxX = x;
    if (y < rawBounds.minY) rawBounds.minY = y;
    if (y > rawBounds.maxY) rawBounds.maxY = y;
  };
  for (const l of rawLines) {
    includeRaw(l.x1, l.y1);
    includeRaw(l.x2, l.y2);
  }
  for (const c of rawCircles) {
    includeRaw(c.cx - c.radius, c.cy - c.radius);
    includeRaw(c.cx + c.radius, c.cy + c.radius);
  }
  for (const a of rawArcs) {
    includeRaw(a.cx - a.radius, a.cy - a.radius);
    includeRaw(a.cx + a.radius, a.cy + a.radius);
  }

  const { unit, detectedUnit, sourceUnit, scale } = resolveScale(unitOverride, insunitsCode, rawBounds);
  const layerSet = new Set();

  const lines = [];
  let lineIdx = 1;
  for (const rl of rawLines) {
    const x1 = rl.x1 * scale;
    const y1 = rl.y1 * scale;
    const x2 = rl.x2 * scale;
    const y2 = rl.y2 * scale;
    const nominalLengthM = Math.hypot(x2 - x1, y2 - y1);
    if (!Number.isFinite(nominalLengthM) || nominalLengthM < 1e-5) continue;
    layerSet.add(rl.layer);
    lines.push({
      id: `cad_l${lineIdx}`,
      layer: rl.layer,
      x1,
      y1,
      x2,
      y2,
      origX1: x1,
      origY1: y1,
      origX2: x2,
      origY2: y2,
      nominalLengthM,
      measuredLengthM: null,
      inclinationDeg: null,
      source: null,
      measuredAt: null,
    });
    lineIdx += 1;
  }

  const circles = rawCircles.map((c, idx) => {
    layerSet.add(c.layer);
    return {
      id: `cad_c${idx + 1}`,
      layer: c.layer,
      cx: c.cx * scale,
      cy: c.cy * scale,
      radiusM: c.radius * scale,
    };
  });

  const arcs = rawArcs.map((a, idx) => {
    layerSet.add(a.layer);
    return {
      id: `cad_a${idx + 1}`,
      layer: a.layer,
      cx: a.cx * scale,
      cy: a.cy * scale,
      radiusM: a.radius * scale,
      startAngleDeg: a.startAngleDeg,
      endAngleDeg: a.endAngleDeg,
    };
  });

  const texts = rawTexts.map((t, idx) => {
    layerSet.add(t.layer);
    return {
      id: `cad_t${idx + 1}`,
      layer: t.layer,
      x: t.x * scale,
      y: t.y * scale,
      heightM: t.height * scale,
      text: t.text,
    };
  });

  const boundingBox = {
    minX: Number.isFinite(rawBounds.minX) ? rawBounds.minX * scale : 0,
    maxX: Number.isFinite(rawBounds.maxX) ? rawBounds.maxX * scale : 0,
    minY: Number.isFinite(rawBounds.minY) ? rawBounds.minY * scale : 0,
    maxY: Number.isFinite(rawBounds.maxY) ? rawBounds.maxY * scale : 0,
  };
  boundingBox.widthM = boundingBox.maxX - boundingBox.minX;
  boundingBox.heightM = boundingBox.maxY - boundingBox.minY;

  return {
    unit,
    detectedUnit,
    sourceUnit,
    sourceScale: scale,
    insunitsCode,
    lines,
    circles,
    arcs,
    texts,
    layers: Array.from(layerSet),
    boundingBox,
  };
}

export function rescaleCadPlan(cadPlan, { targetUnit = null, factor = null } = {}) {
  if (!cadPlan || !Array.isArray(cadPlan.lines)) {
    throw new Error('No hay un plano DXF cargado.');
  }
  const currentScale =
    Number(cadPlan.sourceScale) > 0
      ? Number(cadPlan.sourceScale)
      : UNIT_TO_METERS[cadPlan.sourceUnit || cadPlan.detectedUnit || cadPlan.unit] || 1;

  let ratio = 1;
  let nextSourceScale = currentScale;
  let nextSourceUnit = cadPlan.sourceUnit || cadPlan.detectedUnit || cadPlan.unit || 'm';
  let nextUnit = cadPlan.unit || 'mm';

  const explicitFactor = Number(factor);
  if (factor !== null && factor !== undefined && Number.isFinite(explicitFactor) && explicitFactor > 0) {
    ratio = explicitFactor;
    nextSourceScale = currentScale * ratio;
    nextSourceUnit = 'custom';
  } else if (targetUnit && UNIT_TO_METERS[targetUnit]) {
    nextSourceScale = UNIT_TO_METERS[targetUnit];
    ratio = nextSourceScale / currentScale;
    nextSourceUnit = targetUnit;
    nextUnit = targetUnit === 'in' || targetUnit === 'ft' ? 'm' : targetUnit;
  } else {
    throw new Error('Indica una unidad válida o un factor de escala positivo.');
  }

  const lines = cadPlan.lines.map((l) => ({
    ...l,
    x1: l.x1 * ratio,
    y1: l.y1 * ratio,
    x2: l.x2 * ratio,
    y2: l.y2 * ratio,
    origX1: l.origX1 * ratio,
    origY1: l.origY1 * ratio,
    origX2: l.origX2 * ratio,
    origY2: l.origY2 * ratio,
    nominalLengthM: l.nominalLengthM * ratio,
  }));

  const circles = (cadPlan.circles || []).map((c) => ({
    ...c,
    cx: c.cx * ratio,
    cy: c.cy * ratio,
    radiusM: c.radiusM * ratio,
  }));

  const arcs = (cadPlan.arcs || []).map((a) => ({
    ...a,
    cx: a.cx * ratio,
    cy: a.cy * ratio,
    radiusM: a.radiusM * ratio,
  }));

  const texts = (cadPlan.texts || []).map((t) => ({
    ...t,
    x: t.x * ratio,
    y: t.y * ratio,
    heightM: t.heightM * ratio,
  }));

  const prevBox = cadPlan.boundingBox || { minX: 0, maxX: 0, minY: 0, maxY: 0 };
  const boundingBox = {
    minX: prevBox.minX * ratio,
    maxX: prevBox.maxX * ratio,
    minY: prevBox.minY * ratio,
    maxY: prevBox.maxY * ratio,
    widthM: (prevBox.maxX - prevBox.minX) * ratio,
    heightM: (prevBox.maxY - prevBox.minY) * ratio,
  };

  return {
    ...cadPlan,
    unit: nextUnit,
    sourceUnit: nextSourceUnit,
    sourceScale: nextSourceScale,
    lines,
    circles,
    arcs,
    texts,
    boundingBox,
  };
}

export function applyMeasurementToCadLine(
  cadPlan,
  lineId,
  measuredMeters,
  {
    resizeGeometry = false,
    propagateConnected = true,
    anchor = 'p1',
    inclinationDeg = null,
    source = 'DISTO',
  } = {}
) {
  const m = Number(measuredMeters);
  if (!Number.isFinite(m) || m <= 0) {
    throw new Error('La medida debe ser un número positivo.');
  }
  if (!cadPlan || !Array.isArray(cadPlan.lines)) {
    throw new Error('No hay un plano DXF cargado.');
  }
  const targetIndex = cadPlan.lines.findIndex((l) => l.id === lineId);
  if (targetIndex < 0) {
    throw new Error('No se encontró la raya seleccionada en el plano DXF.');
  }

  const target = cadPlan.lines[targetIndex];
  const oldPt = anchor === 'p2' ? { x: target.x1, y: target.y1 } : { x: target.x2, y: target.y2 };
  let newPt = { ...oldPt };
  let movedVertexCount = 0;

  const updatedLines = cadPlan.lines.map((l) => ({ ...l }));
  const updatedTarget = updatedLines[targetIndex];

  if (resizeGeometry) {
    const dx = updatedTarget.x2 - updatedTarget.x1;
    const dy = updatedTarget.y2 - updatedTarget.y1;
    const curLen = Math.hypot(dx, dy);
    if (curLen > 1e-6) {
      const ux = dx / curLen;
      const uy = dy / curLen;
      if (anchor === 'p2') {
        newPt = {
          x: updatedTarget.x2 - ux * m,
          y: updatedTarget.y2 - uy * m,
        };
        updatedTarget.x1 = newPt.x;
        updatedTarget.y1 = newPt.y;
      } else {
        newPt = {
          x: updatedTarget.x1 + ux * m,
          y: updatedTarget.y1 + uy * m,
        };
        updatedTarget.x2 = newPt.x;
        updatedTarget.y2 = newPt.y;
      }
      movedVertexCount += 1;

      if (propagateConnected) {
        const tol = 0.002; // 2 mm snap tolerance
        for (let idx = 0; idx < updatedLines.length; idx += 1) {
          if (idx === targetIndex) continue;
          const other = updatedLines[idx];
          if (Math.hypot(other.x1 - oldPt.x, other.y1 - oldPt.y) <= tol) {
            other.x1 = newPt.x;
            other.y1 = newPt.y;
            movedVertexCount += 1;
          }
          if (Math.hypot(other.x2 - oldPt.x, other.y2 - oldPt.y) <= tol) {
            other.x2 = newPt.x;
            other.y2 = newPt.y;
            movedVertexCount += 1;
          }
        }
      }
    }
  }

  updatedTarget.measuredLengthM = m;
  updatedTarget.inclinationDeg = Number.isFinite(Number(inclinationDeg)) ? Number(inclinationDeg) : null;
  updatedTarget.source = source;
  updatedTarget.measuredAt = new Date().toISOString();

  return {
    cadPlan: {
      ...cadPlan,
      lines: updatedLines,
    },
    line: updatedTarget,
    deltaM: m - updatedTarget.nominalLengthM,
    movedVertexCount,
  };
}

export function resetCadPlanGeometry(cadPlan, { clearMeasurements = false } = {}) {
  if (!cadPlan || !Array.isArray(cadPlan.lines)) {
    return cadPlan;
  }
  return {
    ...cadPlan,
    lines: cadPlan.lines.map((l) => ({
      ...l,
      x1: l.origX1,
      y1: l.origY1,
      x2: l.origX2,
      y2: l.origY2,
      measuredLengthM: clearMeasurements ? null : l.measuredLengthM,
      inclinationDeg: clearMeasurements ? null : l.inclinationDeg,
      source: clearMeasurements ? null : l.source,
      measuredAt: clearMeasurements ? null : l.measuredAt,
    })),
  };
}

export function summarizeCadPlan(cadPlan, toleranceM = 0.02) {
  const lines = Array.isArray(cadPlan?.lines) ? cadPlan.lines : [];
  let measuredCount = 0;
  let outOfToleranceCount = 0;
  const tol = Number.isFinite(Number(toleranceM)) ? Number(toleranceM) : 0.02;

  for (const l of lines) {
    if (l.measuredLengthM !== null && Number.isFinite(Number(l.measuredLengthM))) {
      measuredCount += 1;
      if (tol > 0 && Math.abs(l.measuredLengthM - l.nominalLengthM) > tol) {
        outOfToleranceCount += 1;
      }
    }
  }

  return {
    totalLines: lines.length,
    measuredCount,
    pendingCount: Math.max(0, lines.length - measuredCount),
    outOfToleranceCount,
  };
}

function csvCell(val) {
  const s = String(val ?? '').replace(/"/g, '""');
  return /[",\n\r]/.test(s) ? `"${s}"` : s;
}

export function findNearestCadLine(cadPlan, wx, wy, maxDistMeters = 0.25) {
  const lines = Array.isArray(cadPlan?.lines) ? cadPlan.lines : [];
  if (lines.length === 0 || !Number.isFinite(wx) || !Number.isFinite(wy)) {
    return null;
  }
  const tol = Number.isFinite(maxDistMeters) && maxDistMeters > 0 ? maxDistMeters : 0.25;
  const tolSq = tol * tol;
  let best = null;
  let bestDistSq = tolSq;

  for (let i = 0; i < lines.length; i += 1) {
    const l = lines[i];
    const minX = l.x1 < l.x2 ? l.x1 : l.x2;
    const maxX = l.x1 > l.x2 ? l.x1 : l.x2;
    if (wx < minX - tol || wx > maxX + tol) continue;
    const minY = l.y1 < l.y2 ? l.y1 : l.y2;
    const maxY = l.y1 > l.y2 ? l.y1 : l.y2;
    if (wy < minY - tol || wy > maxY + tol) continue;

    const dx = l.x2 - l.x1;
    const dy = l.y2 - l.y1;
    const lenSq = dx * dx + dy * dy;
    let t = 0;
    if (lenSq > 1e-12) {
      t = ((wx - l.x1) * dx + (wy - l.y1) * dy) / lenSq;
      if (t < 0) t = 0;
      else if (t > 1) t = 1;
    }
    const px = l.x1 + t * dx;
    const py = l.y1 + t * dy;
    const ddx = wx - px;
    const ddy = wy - py;
    const distSq = ddx * ddx + ddy * ddy;
    if (distSq <= bestDistSq) {
      bestDistSq = distSq;
      best = l;
    }
  }

  return best;
}

export function buildCadMeasurementsCsv(cadPlan, unit = 'mm', toleranceM = 0.02) {
  const factor = unit === 'mm' ? 1000 : 1;
  const dec = unit === 'mm' ? 1 : 4;
  const lines = Array.isArray(cadPlan?.lines) ? cadPlan.lines : [];
  const tol = Number.isFinite(Number(toleranceM)) ? Number(toleranceM) : 0.02;

  const rows = [
    ['id', 'capa', `nominal_${unit}`, `medido_disto_${unit}`, `desviacion_${unit}`, 'inclinacion_deg', 'origen', 'estado'].join(','),
  ];
  for (const l of lines) {
    const hasMeas = l.measuredLengthM !== null && Number.isFinite(Number(l.measuredLengthM));
    const delta = hasMeas ? l.measuredLengthM - l.nominalLengthM : null;
    const estado = !hasMeas
      ? 'PENDIENTE'
      : tol > 0 && Math.abs(delta) > tol
      ? 'FUERA_TOL'
      : 'OK';
    rows.push(
      [
        csvCell(l.id),
        csvCell(l.layer),
        (l.nominalLengthM * factor).toFixed(dec),
        hasMeas ? (l.measuredLengthM * factor).toFixed(dec) : '',
        hasMeas ? (delta * factor).toFixed(dec) : '',
        l.inclinationDeg !== null && Number.isFinite(l.inclinationDeg) ? l.inclinationDeg.toFixed(2) : '',
        csvCell(l.source || ''),
        estado,
      ].join(',')
    );
  }
  return rows.join('\n');
}
