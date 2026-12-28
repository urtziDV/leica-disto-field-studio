import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeVertices,
  computePolygonArea,
  solveDiagonalAngle,
  applyDiagonalToSegments,
  computeOverheadClearance,
  summarizeProject,
} from '../survey-geometry.js';

test('computeVertices and computePolygonArea for a 10 x 6 m rectangle', () => {
  const segments = [
    { id: 's1', lengthM: 10, angleDeg: 0 },
    { id: 's2', lengthM: 6, angleDeg: 90 },
    { id: 's3', lengthM: 10, angleDeg: 180 },
    { id: 's4', lengthM: 6, angleDeg: 270 },
  ];
  const { vertices, closingVector, perimeterM, boundingBox } = computeVertices(segments);
  assert.equal(vertices.length, 5);
  assert.ok(Math.abs(closingVector.distanceM) < 1e-9);
  assert.equal(perimeterM, 32);
  assert.ok(Math.abs(boundingBox.widthM - 10) < 1e-9);
  assert.ok(Math.abs(boundingBox.heightM - 6) < 1e-9);

  const area = computePolygonArea(vertices.slice(0, -1));
  assert.ok(Math.abs(area - 60) < 1e-9);
});

test('solveDiagonalAngle handles 3-4-5, equilateral and rejects invalid triangles', () => {
  assert.ok(Math.abs(solveDiagonalAngle(3, 4, 5) - 90) < 1e-6);
  assert.ok(Math.abs(solveDiagonalAngle(5, 5, 5) - 60) < 1e-6);
  assert.throws(() => solveDiagonalAngle(3, 4, 10), /desigualdad triangular/i);
  assert.throws(() => solveDiagonalAngle(-1, 4, 5), /positivos/i);
});

test('applyDiagonalToSegments updates interior angle and rotates following segments', () => {
  const segments = [
    { id: 's1', lengthM: 3, angleDeg: 0 },
    { id: 's2', lengthM: 4, angleDeg: 90 },
    { id: 's3', lengthM: 3, angleDeg: 180 },
  ];
  // With diagonal 5, 3-4-5 stays 90 deg
  const res90 = applyDiagonalToSegments(segments, 1, 5);
  assert.ok(Math.abs(res90.interiorAngleDeg - 90) < 1e-4);
  assert.ok(Math.abs(res90.deltaDeg) < 1e-4);

  // With equilateral 4-4-4, interior angle is 60 deg so s2 turns from 90 to 120 deg
  const segsEq = [
    { id: 'a', lengthM: 4, angleDeg: 0 },
    { id: 'b', lengthM: 4, angleDeg: 90 },
    { id: 'c', lengthM: 4, angleDeg: 180 },
  ];
  const res60 = applyDiagonalToSegments(segsEq, 1, 4);
  assert.ok(Math.abs(res60.interiorAngleDeg - 60) < 1e-4);
  assert.ok(Math.abs(res60.segments[1].angleDeg - 120) < 1e-4);
  assert.ok(Math.abs(res60.segments[2].angleDeg - 210) < 1e-4);
});

test('computeOverheadClearance calculates vertical and inclined Pointfinder values', () => {
  const vert = computeOverheadClearance({
    mode: 'vertical',
    distanceM: 3.0,
    refHeightM: 1.2,
    originX: 2,
    originY: 4,
  });
  assert.ok(Math.abs(vert.zClearanceM - 4.2) < 1e-9);
  assert.equal(vert.horizontalOffsetM, 0);
  assert.equal(vert.x, 2);
  assert.equal(vert.y, 4);

  const inc = computeOverheadClearance({
    mode: 'inclined',
    distanceM: 5.0,
    inclinationRad: Math.PI / 6,
    refHeightM: 1.2,
    originX: 1,
    originY: 2,
    aimAzimuthDeg: 0,
  });
  assert.ok(Math.abs(inc.zClearanceM - 3.7) < 1e-6);
  assert.ok(Math.abs(inc.horizontalOffsetM - 4.330127) < 1e-5);
  assert.ok(Math.abs(inc.x - 5.330127) < 1e-5);
  assert.ok(Math.abs(inc.y - 2) < 1e-6);
});

test('summarizeProject reports minClearanceM, criticalOverhead and violations', () => {
  const summary = summarizeProject({
    minClearanceThresholdM: 3.5,
    ceilingHeightM: 6,
    segments: [
      { id: 's1', lengthM: 10, angleDeg: 0 },
      { id: 's2', lengthM: 5, angleDeg: 90 },
      { id: 's3', lengthM: 10, angleDeg: 180 },
      { id: 's4', lengthM: 5, angleDeg: 270 },
    ],
    overheads: [
      { id: 'o1', label: 'Viga alta', zClearanceM: 4.5 },
      { id: 'o2', label: 'PCI baja', zClearanceM: 3.1 },
    ],
  });
  assert.ok(Math.abs(summary.areaM2 - 50) < 1e-6);
  assert.equal(summary.isClosed, true);
  assert.equal(summary.minClearanceM, 3.1);
  assert.equal(summary.criticalOverhead.id, 'o2');
  assert.equal(summary.clearanceViolations.length, 1);
  assert.equal(summary.volumeM3, 300);
});
