const DEG_TO_RAD = Math.PI / 180;
const RAD_TO_DEG = 180 / Math.PI;

export function normalizeAngle(deg) {
  if (!Number.isFinite(deg)) {
    return 0;
  }
  const mod = deg % 360;
  return mod < 0 ? mod + 360 : mod;
}

export function computeVertices(segments = [], origin = { x: 0, y: 0 }) {
  const startX = Number.isFinite(origin?.x) ? origin.x : 0;
  const startY = Number.isFinite(origin?.y) ? origin.y : 0;

  const vertices = [{ x: startX, y: startY }];
  let x = startX;
  let y = startY;
  let minX = startX;
  let maxX = startX;
  let minY = startY;
  let maxY = startY;
  let perimeterM = 0;

  for (const seg of segments) {
    const lengthM = Number(seg?.lengthM);
    const angleDeg = Number(seg?.angleDeg);
    if (!Number.isFinite(lengthM) || lengthM <= 0 || !Number.isFinite(angleDeg)) {
      continue;
    }
    const rad = angleDeg * DEG_TO_RAD;
    x += lengthM * Math.cos(rad);
    y += lengthM * Math.sin(rad);
    vertices.push({ x, y });
    perimeterM += lengthM;
    if (x < minX) minX = x;
    if (x > maxX) maxX = x;
    if (y < minY) minY = y;
    if (y > maxY) maxY = y;
  }

  const dx = startX - x;
  const dy = startY - y;
  const distanceM = Math.hypot(dx, dy);

  return {
    vertices,
    closingVector: { dx, dy, distanceM },
    boundingBox: {
      minX,
      maxX,
      minY,
      maxY,
      widthM: maxX - minX,
      heightM: maxY - minY,
    },
    perimeterM,
  };
}

export function computePolygonArea(vertices = []) {
  if (!Array.isArray(vertices) || vertices.length < 3) {
    return 0;
  }
  let sum = 0;
  for (let i = 0; i < vertices.length; i += 1) {
    const current = vertices[i];
    const next = vertices[(i + 1) % vertices.length];
    sum += current.x * next.y - next.x * current.y;
  }
  return Math.abs(sum) / 2;
}

export function closePolygonSegment(vertices = []) {
  if (!Array.isArray(vertices) || vertices.length < 2) {
    return null;
  }
  const first = vertices[0];
  const last = vertices[vertices.length - 1];
  const dx = first.x - last.x;
  const dy = first.y - last.y;
  const lengthM = Math.hypot(dx, dy);
  if (!Number.isFinite(lengthM) || lengthM < 1e-4) {
    return null;
  }
  return {
    lengthM,
    angleDeg: normalizeAngle(Math.atan2(dy, dx) * RAD_TO_DEG),
  };
}

export function solveDiagonalAngle(lengthA, lengthB, diagonalC) {
  const a = Number(lengthA);
  const b = Number(lengthB);
  const c = Number(diagonalC);

  if (!Number.isFinite(a) || !Number.isFinite(b) || !Number.isFinite(c) || a <= 0 || b <= 0 || c <= 0) {
    throw new Error('Las longitudes de los lados y la diagonal deben ser números positivos.');
  }
  if (!(Math.abs(a - b) < c && c < a + b)) {
    throw new Error('La diagonal no cumple la desigualdad triangular con los dos tramos seleccionados.');
  }

  const cosValue = (a * a + b * b - c * c) / (2 * a * b);
  const clamped = Math.max(-1, Math.min(1, cosValue));
  return Math.acos(clamped) * RAD_TO_DEG;
}

export function applyDiagonalToSegments(segments, vertexIndex, diagonalM) {
  if (!Array.isArray(segments) || segments.length < 2) {
    throw new Error('Se necesitan al menos 2 tramos para aplicar una diagonal.');
  }
  if (!Number.isInteger(vertexIndex) || vertexIndex < 1 || vertexIndex >= segments.length) {
    throw new Error('Selecciona un vértice interior válido entre dos tramos consecutivos.');
  }

  const segA = segments[vertexIndex - 1];
  const segB = segments[vertexIndex];
  const interiorAngleDeg = solveDiagonalAngle(segA.lengthM, segB.lengthM, diagonalM);

  const diffRad = (segB.angleDeg - segA.angleDeg) * DEG_TO_RAD;
  const turnSign = Math.sin(diffRad) >= -1e-9 ? 1 : -1;
  const newAngleB = normalizeAngle(segA.angleDeg + turnSign * (180 - interiorAngleDeg));
  const deltaDeg = newAngleB - segB.angleDeg;

  const updated = segments.map((seg, idx) => {
    if (idx < vertexIndex) {
      return { ...seg };
    }
    return {
      ...seg,
      angleDeg: normalizeAngle(seg.angleDeg + deltaDeg),
    };
  });

  return {
    segments: updated,
    interiorAngleDeg,
    deltaDeg,
  };
}

export function computeOverheadClearance({
  mode = 'vertical',
  distanceM,
  inclinationRad = 0,
  refHeightM = 0,
  originX = 0,
  originY = 0,
  aimAzimuthDeg = 0,
} = {}) {
  const dist = Number(distanceM);
  const inc = Number(inclinationRad);
  const ref = Number(refHeightM);
  const ox = Number(originX);
  const oy = Number(originY);
  const az = Number(aimAzimuthDeg);

  if (
    !Number.isFinite(dist) ||
    !Number.isFinite(inc) ||
    !Number.isFinite(ref) ||
    !Number.isFinite(ox) ||
    !Number.isFinite(oy) ||
    !Number.isFinite(az)
  ) {
    throw new Error('Los parámetros de medición del elemento aéreo deben ser números válidos.');
  }

  if (mode === 'vertical') {
    return {
      zClearanceM: ref + dist,
      horizontalOffsetM: 0,
      x: ox,
      y: oy,
    };
  }

  if (mode === 'inclined') {
    const horizontalOffsetM = dist * Math.cos(inc);
    const zClearanceM = ref + dist * Math.sin(inc);
    const radAz = az * DEG_TO_RAD;
    return {
      zClearanceM,
      horizontalOffsetM,
      x: ox + horizontalOffsetM * Math.cos(radAz),
      y: oy + horizontalOffsetM * Math.sin(radAz),
    };
  }

  throw new Error(`Modo de medición aérea no soportado: ${mode}`);
}

export function computeOpeningEndpoints(segmentStart, segmentEnd, offsetFromStartM, widthM) {
  const dx = segmentEnd.x - segmentStart.x;
  const dy = segmentEnd.y - segmentStart.y;
  const segLen = Math.hypot(dx, dy);
  if (!Number.isFinite(segLen) || segLen < 1e-6) {
    return null;
  }

  const ux = dx / segLen;
  const uy = dy / segLen;
  const rawOffset = Number.isFinite(Number(offsetFromStartM)) ? Number(offsetFromStartM) : 0;
  const rawWidth = Number.isFinite(Number(widthM)) ? Number(widthM) : 0;

  const clampedOffset = Math.max(0, Math.min(rawOffset, segLen));
  const clampedEnd = Math.max(clampedOffset, Math.min(clampedOffset + Math.max(0, rawWidth), segLen));
  const actualWidthM = clampedEnd - clampedOffset;

  const start = {
    x: segmentStart.x + ux * clampedOffset,
    y: segmentStart.y + uy * clampedOffset,
  };
  const end = {
    x: segmentStart.x + ux * clampedEnd,
    y: segmentStart.y + uy * clampedEnd,
  };
  const mid = {
    x: (start.x + end.x) / 2,
    y: (start.y + end.y) / 2,
  };

  return {
    start,
    end,
    mid,
    angleDeg: normalizeAngle(Math.atan2(dy, dx) * RAD_TO_DEG),
    actualWidthM,
  };
}

export function summarizeProject(project) {
  const segments = Array.isArray(project?.segments) ? project.segments : [];
  const overheads = Array.isArray(project?.overheads) ? project.overheads : [];
  const threshold = Number.isFinite(Number(project?.minClearanceThresholdM))
    ? Number(project.minClearanceThresholdM)
    : 0;
  const ceilingHeightM = Number.isFinite(Number(project?.ceilingHeightM))
    ? Number(project.ceilingHeightM)
    : 0;

  const { vertices, closingVector, boundingBox, perimeterM } = computeVertices(segments);
  const polygonVertices =
    vertices.length > 2 && closingVector.distanceM < 1e-4 ? vertices.slice(0, -1) : vertices;
  const areaM2 = computePolygonArea(polygonVertices);
  const closingErrorM = closingVector.distanceM;
  const isClosed = segments.length >= 3 && (Boolean(project?.closed) || closingErrorM < 0.005);
  const volumeM3 = areaM2 * Math.max(0, ceilingHeightM);

  let minClearanceM = null;
  let criticalOverhead = null;
  const clearanceViolations = [];

  for (const ov of overheads) {
    const z = Number(ov?.zClearanceM);
    if (!Number.isFinite(z)) {
      continue;
    }
    if (minClearanceM === null || z < minClearanceM) {
      minClearanceM = z;
      criticalOverhead = ov;
    }
    if (threshold > 0 && z < threshold) {
      clearanceViolations.push(ov);
    }
  }

  return {
    vertices,
    closingVector,
    boundingBox,
    perimeterM,
    areaM2,
    volumeM3,
    closingErrorM,
    isClosed,
    minClearanceM,
    criticalOverhead,
    clearanceViolations,
  };
}
