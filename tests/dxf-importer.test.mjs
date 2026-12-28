import test from 'node:test';
import assert from 'node:assert/strict';
import {
  parseDxf,
  rescaleCadPlan,
  applyMeasurementToCadLine,
  resetCadPlanGeometry,
  summarizeCadPlan,
  findNearestCadLine,
  buildCadMeasurementsCsv,
} from '../dxf-importer.js';
import { generateDxf } from '../dxf-exporter.js';
import { createDemoProject, saveProject } from '../project-store.js';

const SAMPLE_MODERN_DXF = [
  '0', 'SECTION',
  '2', 'HEADER',
  '9', '$INSUNITS',
  '70', '4',
  '0', 'ENDSEC',
  '0', 'SECTION',
  '2', 'BLOCKS',
  '0', 'BLOCK',
  '2', 'IGNORED_BLOCK',
  '0', 'LINE',
  '8', 'BLK',
  '10', '0', '20', '0',
  '11', '9999', '21', '9999',
  '0', 'ENDBLK',
  '0', 'ENDSEC',
  '0', 'SECTION',
  '2', 'ENTITIES',
  '0', 'LINE',
  '8', 'MUROS',
  '10', '0', '20', '0',
  '11', '4000', '21', '0',
  '0', 'LINE',
  '8', 'MUROS',
  '10', '4000', '20', '0',
  '11', '4000', '21', '3000',
  '0', 'LWPOLYLINE',
  '8', 'PILARES',
  '70', '1',
  '10', '1000', '20', '1000',
  '10', '1400', '20', '1000',
  '10', '1400', '20', '1400',
  '10', '1000', '20', '1400',
  '0', 'CIRCLE',
  '8', 'OBST',
  '10', '2000', '20', '1500',
  '40', '250',
  '0', 'ARC',
  '8', 'PUERTAS',
  '10', '0', '20', '0',
  '40', '900',
  '50', '0',
  '51', '90',
  '0', 'ENDSEC',
  '0', 'EOF',
].join('\r\n');

test('parseDxf parses mm INSUNITS, LINE, LWPOLYLINE, CIRCLE, ARC and ignores BLOCKS', () => {
  const plan = parseDxf(SAMPLE_MODERN_DXF);
  assert.equal(plan.unit, 'mm');
  assert.equal(plan.detectedUnit, 'mm');
  assert.equal(plan.lines.length, 6); // 2 LINEs + 4 closed LWPOLYLINE sides; block line ignored
  assert.equal(plan.circles.length, 1);
  assert.equal(plan.arcs.length, 1);
  assert.ok(Math.abs(plan.lines[0].nominalLengthM - 4.0) < 1e-6);
  assert.ok(Math.abs(plan.circles[0].radiusM - 0.25) < 1e-6);
  assert.ok(Math.abs(plan.arcs[0].radiusM - 0.9) < 1e-6);
});

test('parseDxf round-trips generateDxf output cleanly', () => {
  const demo = createDemoProject('nave');
  const dxf = generateDxf(demo, { unit: 'mm' });
  const parsed = parseDxf(dxf);
  assert.equal(parsed.unit, 'mm');
  assert.ok(parsed.lines.length >= 4);
  assert.ok(parsed.texts.length >= 1);
});

test('applyMeasurementToCadLine supports annotate-only and resize with connected propagation', () => {
  const plan = parseDxf(SAMPLE_MODERN_DXF);
  const lineId = plan.lines[0].id; // (0,0) -> (4,0)

  const ann = applyMeasurementToCadLine(plan, lineId, 4.12, { resizeGeometry: false });
  assert.ok(Math.abs(ann.deltaM - 0.12) < 1e-6);
  assert.ok(Math.abs(ann.cadPlan.lines[0].x2 - 4.0) < 1e-6);
  assert.ok(Math.abs(ann.cadPlan.lines[0].measuredLengthM - 4.12) < 1e-6);

  const res = applyMeasurementToCadLine(plan, lineId, 4.5, {
    resizeGeometry: true,
    propagateConnected: true,
    anchor: 'p1',
  });
  assert.ok(Math.abs(res.cadPlan.lines[0].x2 - 4.5) < 1e-6);
  assert.ok(Math.abs(res.cadPlan.lines[1].x1 - 4.5) < 1e-6); // connected corner moved!
  assert.equal(res.movedVertexCount, 2);

  const restored = resetCadPlanGeometry(res.cadPlan);
  assert.ok(Math.abs(restored.lines[0].x2 - 4.0) < 1e-6);
  assert.ok(Math.abs(restored.lines[1].x1 - 4.0) < 1e-6);

  const summary = summarizeCadPlan(res.cadPlan, 0.02);
  assert.equal(summary.measuredCount, 1);
  assert.equal(summary.outOfToleranceCount, 1);

  const csv = buildCadMeasurementsCsv(res.cadPlan, 'mm', 0.02);
  assert.ok(csv.includes('4500.0'));
  assert.ok(csv.includes('FUERA_TOL'));
});

test('generateDxf exports cadImport lines, circles, arcs and 06_COTAS_DISTO', () => {
  const basePlan = parseDxf(SAMPLE_MODERN_DXF);
  const measured = applyMeasurementToCadLine(basePlan, basePlan.lines[0].id, 4.015, {
    resizeGeometry: true,
    source: 'BLE D2G',
  });
  const dxf = generateDxf(
    {
      name: 'Test CAD',
      unit: 'mm',
      segments: [],
      obstacles: [],
      overheads: [],
      openings: [],
      cadImport: measured.cadPlan,
      cadToleranceM: 0.02,
    },
    { unit: 'mm' }
  );
  assert.ok(dxf.includes('06_COTAS_DISTO'));
  assert.ok(dxf.includes('ARC'));
  assert.ok(dxf.includes('CIRCLE'));
  assert.ok(dxf.includes('4015.0000'));
  assert.ok(!dxf.includes('NaN'));
  assert.ok(!dxf.includes('undefined'));
});

test('findNearestCadLine picks closest segment within tolerance and ignores misses', () => {
  const plan = parseDxf(SAMPLE_MODERN_DXF);
  const hitHoriz = findNearestCadLine(plan, 2.0, 0.08, 0.2);
  assert.ok(hitHoriz);
  assert.equal(hitHoriz.id, plan.lines[0].id);

  const hitVert = findNearestCadLine(plan, 3.92, 1.5, 0.2);
  assert.ok(hitVert);
  assert.equal(hitVert.id, plan.lines[1].id);

  const miss = findNearestCadLine(plan, 2.0, 2.5, 0.2);
  assert.equal(miss, null);
});

test('saveProject handles QuotaExceededError without throwing or mutating in-memory cadImport', () => {
  const prev = globalThis.localStorage;
  let callCount = 0;
  globalThis.localStorage = {
    getItem() {
      return '[]';
    },
    setItem() {
      callCount += 1;
      if (callCount === 1) {
        const err = new Error('Quota exceeded');
        err.name = 'QuotaExceededError';
        throw err;
      }
    },
  };
  try {
    const plan = parseDxf(SAMPLE_MODERN_DXF);
    const project = { ...createDemoProject('nave'), id: 'big_cad_test', cadImport: plan };
    const result = saveProject(project);
    assert.equal(result.ok, true);
    assert.equal(result.strippedCad, true);
    assert.equal(project.cadImport.lines.length, 6);
  } finally {
    if (prev === undefined) delete globalThis.localStorage;
    else globalThis.localStorage = prev;
  }
});

test('rescaleCadPlan fixes $INSUNITS=1 (inches x25.4) DXF to mm and supports factor calibration', () => {
  const inchDxf = [
    '0', 'SECTION',
    '2', 'HEADER',
    '9', '$INSUNITS',
    '70', '1',
    '0', 'ENDSEC',
    '0', 'SECTION',
    '2', 'ENTITIES',
    '0', 'LINE',
    '8', '0',
    '10', '0', '20', '0',
    '11', '650', '21', '0',
    '0', 'CIRCLE',
    '8', '0',
    '10', '325', '20', '325',
    '40', '500',
    '0', 'ARC',
    '8', '0',
    '10', '0', '20', '0',
    '40', '400',
    '50', '0',
    '51', '90',
    '0', 'ENDSEC',
    '0', 'EOF',
  ].join('\r\n');

  const plan = parseDxf(inchDxf);
  assert.equal(plan.detectedUnit, 'in');
  assert.equal(plan.sourceUnit, 'in');
  assert.equal(plan.insunitsCode, 1);
  assert.ok(Math.abs(plan.lines[0].nominalLengthM - 16.51) < 1e-6);

  const inMm = rescaleCadPlan(plan, { targetUnit: 'mm' });
  assert.equal(inMm.sourceUnit, 'mm');
  assert.equal(inMm.unit, 'mm');
  assert.ok(Math.abs(inMm.lines[0].nominalLengthM - 0.65) < 1e-6);
  assert.ok(Math.abs(inMm.circles[0].radiusM - 0.5) < 1e-6);
  assert.ok(Math.abs(inMm.arcs[0].radiusM - 0.4) < 1e-6);
  assert.ok(Math.abs(inMm.boundingBox.widthM - 1.225) < 1e-6);

  const withShot = applyMeasurementToCadLine(plan, plan.lines[0].id, 0.652, { resizeGeometry: false }).cadPlan;
  const calibrated = rescaleCadPlan(withShot, { factor: 0.65 / 16.51 });
  assert.equal(calibrated.sourceUnit, 'custom');
  assert.ok(Math.abs(calibrated.lines[0].nominalLengthM - 0.65) < 1e-6);
  assert.ok(Math.abs(calibrated.lines[0].measuredLengthM - 0.652) < 1e-6);
});
