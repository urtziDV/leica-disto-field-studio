import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DISTO_MODEL_CATALOG,
  detectDistoModel,
  parseKeyboardMeasurement,
} from '../disto-models.js';

test('DISTO_MODEL_CATALOG includes D2G and major Leica DISTO families', () => {
  const ids = DISTO_MODEL_CATALOG.map((m) => m.id);
  for (const required of ['D2G', 'D2', 'D1', 'D110', 'D5', 'D510', 'D810', 'X3', 'X4', 'X6', 'S910']) {
    assert.ok(ids.includes(required), `Missing model ${required}`);
  }
  const d2g = DISTO_MODEL_CATALOG.find((m) => m.id === 'D2G');
  assert.equal(d2g.greenLaser, true);
  assert.equal(d2g.hasInclination, true);
  assert.equal(d2g.hasNfc, true);
});

test('detectDistoModel resolves specific models before shorter prefixes', () => {
  assert.equal(detectDistoModel('DISTO D2G').id, 'D2G');
  assert.equal(detectDistoModel('D2G 401234').id, 'D2G');
  assert.equal(detectDistoModel('DISTO D2').id, 'D2');
  assert.equal(detectDistoModel('DISTO X4-1').id, 'X4');
  assert.equal(detectDistoModel('DISTO X6').id, 'X6');
  assert.equal(detectDistoModel('DISTO D5').id, 'D5');
  assert.equal(detectDistoModel('DISTO D510').id, 'D510');
  assert.equal(detectDistoModel('DISTO E7500i').id, 'D510');
  assert.equal(detectDistoModel('DISTO S910').id, 'S910');
  assert.equal(detectDistoModel('DISTO 12345678').id, 'GENERIC');
});

test('parseKeyboardMeasurement handles decimals, units, tabs and angles', () => {
  const dot = parseKeyboardMeasurement('3.452');
  assert.ok(dot && dot.distance);
  assert.ok(Math.abs(dot.distance.meters - 3.452) < 1e-6);
  assert.equal(dot.inclination, null);

  const comma = parseKeyboardMeasurement('3,452');
  assert.ok(Math.abs(comma.distance.meters - 3.452) < 1e-6);

  const explicitM = parseKeyboardMeasurement('3.452 m');
  assert.ok(Math.abs(explicitM.distance.meters - 3.452) < 1e-6);

  const explicitMm = parseKeyboardMeasurement('3452 mm');
  assert.ok(Math.abs(explicitMm.distance.meters - 3.452) < 1e-6);

  const explicitCm = parseKeyboardMeasurement('125.5 cm');
  assert.ok(Math.abs(explicitCm.distance.meters - 1.255) < 1e-6);

  const combo = parseKeyboardMeasurement('4.200\t15.0°');
  assert.ok(Math.abs(combo.distance.meters - 4.2) < 1e-6);
  assert.ok(Math.abs(combo.inclination.degrees - 15.0) < 1e-5);

  const slope = parseKeyboardMeasurement('10%');
  assert.equal(slope.distance, null);
  assert.ok(Math.abs(slope.inclination.slopePercent - 10) < 1e-5);

  const defaultMm = parseKeyboardMeasurement('2450', { defaultUnit: 'mm' });
  assert.ok(Math.abs(defaultMm.distance.meters - 2.45) < 1e-6);

  assert.equal(parseKeyboardMeasurement(''), null);
  assert.equal(parseKeyboardMeasurement('abc'), null);
});
