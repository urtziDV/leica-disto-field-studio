import test from 'node:test';
import assert from 'node:assert/strict';
import {
  formatBridgePayload,
  encodeSendKeysString,
  generateAutoCadScript,
} from '../cad-bridge.js';
import { createDemoProject } from '../project-store.js';

test('formatBridgePayload handles horizontal, direct, vertical, polar, comma and offset', () => {
  const horizMm = formatBridgePayload({
    distanceMeters: 10,
    inclinationRad: Math.PI / 6,
    mode: 'horizontal',
    unit: 'mm',
    decimals: 1,
  });
  assert.equal(horizMm.text, '8660.3');

  const horizM = formatBridgePayload({
    distanceMeters: 10,
    inclinationRad: Math.PI / 6,
    mode: 'horizontal',
    unit: 'm',
    decimals: 3,
  });
  assert.equal(horizM.text, '8.660');

  const direct = formatBridgePayload({
    distanceMeters: 4.5,
    inclinationRad: Math.PI / 4,
    mode: 'direct',
    unit: 'mm',
    decimals: 0,
  });
  assert.equal(direct.text, '4500');

  const vertical = formatBridgePayload({
    distanceMeters: 10,
    inclinationRad: Math.PI / 6,
    mode: 'vertical',
    unit: 'mm',
    decimals: 1,
  });
  assert.equal(vertical.text, '5000.0');

  const polar = formatBridgePayload({
    distanceMeters: 10,
    inclinationRad: Math.PI / 6,
    mode: 'polar',
    unit: 'mm',
    decimals: 1,
    angleDeg: 90,
  });
  assert.equal(polar.text, '@8660.3<90.0');

  const commaOffset = formatBridgePayload({
    distanceMeters: 2.0,
    mode: 'direct',
    unit: 'mm',
    decimals: 1,
    decimalSep: ',',
    offsetMm: 25,
  });
  assert.equal(commaOffset.text, '2025,0');
});

test('encodeSendKeysString escapes metacharacters and blocks injection payloads', () => {
  assert.equal(encodeSendKeysString('+12.5', 'enter'), '{+}12.5{ENTER}');
  assert.equal(encodeSendKeysString('4500', 'tab'), '4500{TAB}');
  assert.equal(encodeSendKeysString('@3000.0<90.0', 'none'), '@3000.0<90.0');

  assert.throws(() => encodeSendKeysString('123; calc.exe', 'enter'));
  assert.throws(() => encodeSendKeysString('$(whoami)', 'enter'));
  assert.throws(() => encodeSendKeysString('abc', 'enter'));
  assert.throws(() => encodeSendKeysString('12\n34', 'enter'));
});

test('generateAutoCadScript emits valid AutoCAD commands with CRLF and no NaN', () => {
  const demo = createDemoProject('nave');
  const scr = generateAutoCadScript(demo, { unit: 'mm' });
  assert.ok(scr.includes('\r\n'));
  assert.ok(scr.includes('_PLINE'));
  assert.ok(scr.includes('_ZOOM'));
  assert.ok(scr.includes('_E'));
  assert.ok(!scr.includes('NaN'));
  assert.ok(!scr.includes('undefined'));
});
