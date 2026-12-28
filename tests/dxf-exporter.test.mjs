import test from 'node:test';
import assert from 'node:assert/strict';
import { generateDxf, sanitizeDxfText } from '../dxf-exporter.js';
import { createDemoProject } from '../project-store.js';

test('sanitizeDxfText produces clean ASCII for DXF R12', () => {
  assert.equal(sanitizeDxfText('Tubería PCI Ø50 Δh ±1° m²'), 'Tuberia PCI D50 dh +/-1deg m2');
});

test('generateDxf produces valid R12 DXF in mm for demo nave project', () => {
  const project = createDemoProject('nave');
  const dxf = generateDxf(project, { unit: 'mm', elevateOverheadZ: true });

  assert.ok(dxf.includes('\r\n'));
  assert.ok(dxf.includes('AC1009'));
  assert.ok(dxf.includes('HEADER'));
  assert.ok(dxf.includes('TABLES'));
  assert.ok(dxf.includes('LAYER'));
  assert.ok(dxf.includes('ENTITIES'));
  assert.ok(dxf.endsWith('EOF\r\n'));

  for (const layer of [
    '01_PERIMETRO',
    '02_OBSTACULOS_SUELO',
    '03_ELEMENTOS_AEREOS',
    '03_AEREOS_ALERTA',
    '04_ACCESOS_CARPINTERIAS',
    '05_COTAS_TEXTOS',
  ]) {
    assert.ok(dxf.includes(layer), `Missing layer ${layer}`);
  }

  assert.ok(dxf.includes('POLYLINE'));
  assert.ok(dxf.includes('LINE'));
  assert.ok(dxf.includes('TEXT'));
  assert.ok(dxf.includes('11400.0000')); // 11.4 m scaled to mm
  assert.ok(!dxf.includes('NaN'));
  assert.ok(!dxf.includes('undefined'));
});

test('generateDxf produces valid R12 DXF in meters for demo vivienda project', () => {
  const project = createDemoProject('vivienda');
  const dxf = generateDxf(project, { unit: 'm', elevateOverheadZ: false });

  assert.ok(dxf.includes('AC1009'));
  assert.ok(dxf.includes('6.4000')); // 6.4 m unscaled
  assert.ok(!dxf.includes('6400.0000'));
  assert.ok(!dxf.includes('NaN'));
  assert.ok(!dxf.includes('undefined'));
  assert.ok(dxf.endsWith('EOF\r\n'));
});
