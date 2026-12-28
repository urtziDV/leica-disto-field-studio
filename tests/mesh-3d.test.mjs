import test from 'node:test';
import assert from 'node:assert/strict';
import { createDemoProject, createDefaultProject } from '../project-store.js';
import { buildScene3D, generateObj3D, generateDxf3D } from '../mesh-3d.js';

test('buildScene3D generates floor, walls, obstacles, overhead alerts, clearance plane, and finite bounds', () => {
  const project = createDemoProject('nave');
  const scene = buildScene3D(project);

  const groups = new Set(scene.faces.map((f) => f.group));
  assert.ok(groups.has('SUELO'), 'missing SUELO group');
  assert.ok(groups.has('MUROS'), 'missing MUROS group');
  assert.ok(groups.has('OBSTACULOS_SUELO'), 'missing OBSTACULOS_SUELO group');
  assert.ok(groups.has('AEREOS_ALERTA'), 'missing AEREOS_ALERTA group');
  assert.ok(groups.has('ELEMENTOS_AEREOS'), 'missing ELEMENTOS_AEREOS group');
  assert.ok(groups.has('ACCESOS'), 'missing ACCESOS group');
  assert.ok(groups.has('GALIBO_MIN'), 'missing GALIBO_MIN guide plane');
  assert.ok(scene.dropLines.length >= 4, 'expected dropLines for overheads');
  assert.ok(scene.labels.length >= 1, 'expected floating labels');

  for (const val of Object.values(scene.bounds)) {
    assert.ok(Number.isFinite(val), `bound value not finite: ${val}`);
  }
});

test('buildScene3D extrudes imported DXF lines when extrudeDxfLines is enabled', () => {
  const project = createDefaultProject('nave');
  project.cadImport = {
    lines: [
      { id: 'l1', x1: 0, y1: 0, x2: 5, y2: 0, measuredLengthM: 5.02 },
      { id: 'l2', x1: 5, y1: 0, x2: 5, y2: 3, measuredLengthM: null },
    ],
    circles: [],
    arcs: [],
  };

  const flat = buildScene3D(project, { extrudeDxfLines: false });
  assert.ok(!flat.faces.some((f) => f.group === 'DXF_EXTRUSION'));
  assert.ok(flat.edges.some((e) => e.isDxf && e.isMeasured));

  const extruded = buildScene3D(project, { extrudeDxfLines: true });
  const dxfFaces = extruded.faces.filter((f) => f.group === 'DXF_EXTRUSION');
  assert.equal(dxfFaces.length, 2);
});

test('generateObj3D outputs valid grouped Wavefront OBJ scaled to mm without NaN/undefined', () => {
  const project = createDemoProject('nave');
  const obj = generateObj3D(project, { unit: 'mm' });

  assert.match(obj, /^g MUROS$/m);
  assert.match(obj, /^v \d+\.\d{4} /m);
  assert.match(obj, /^f \d+ \d+ \d+/m);
  assert.ok(!obj.includes('GALIBO_MIN'), 'guide plane should not be exported to OBJ');
  assert.ok(!obj.includes('NaN'), 'OBJ contains NaN');
  assert.ok(!obj.includes('undefined'), 'OBJ contains undefined');

  // Ceiling height of demo nave is 6.2 m = 6200 mm
  assert.ok(obj.includes('6200.0000'), 'expected mm Z height 6200.0000 in OBJ');
});

test('generateDxf3D outputs AC1009 CRLF DXF with 3DFACE layers and valid EOF', () => {
  const project = createDemoProject('nave');
  const dxf = generateDxf3D(project, { unit: 'mm' });

  assert.ok(dxf.includes('AC1009'));
  assert.ok(dxf.includes('3DFACE'));
  assert.ok(dxf.includes('01_MUROS_3D'));
  assert.ok(dxf.includes('03_AEREOS_ALERTA_3D'));
  assert.ok(dxf.endsWith('EOF\r\n'));
  assert.ok(!dxf.includes('NaN'), 'DXF 3D contains NaN');
  assert.ok(!dxf.includes('undefined'), 'DXF 3D contains undefined');
});

test('buildScene3D caps edges and computes outlier-resistant bounds on large offset DXFs', () => {
  const project = createDefaultProject('m');
  project.segments = [];
  const lines = [];
  // 15,000 lines concentrated inside X=5000..5080, Y=4000..4040
  for (let i = 0; i < 14999; i += 1) {
    const x1 = 5000 + (i % 80);
    const y1 = 4000 + (Math.floor(i / 80) % 40);
    const len = i % 10 === 0 ? 6 : 0.2;
    lines.push({
      id: `l_${i}`,
      x1,
      y1,
      x2: x1 + len,
      y2: y1,
      measuredLengthM: null,
    });
  }
  // Distant outlier at (0, 0)
  lines.push({ id: 'outlier', x1: 0, y1: 0, x2: 1, y2: 0, measuredLengthM: null });
  project.cadImport = { lines, circles: [], arcs: [] };

  const scene = buildScene3D(project);
  assert.ok(scene.edges.length <= 8000, `expected <= 8000 edges, got ${scene.edges.length}`);
  assert.ok(
    scene.bounds.centerX > 5000 && scene.bounds.centerX < 5090,
    `expected centerX near 5040 (not pulled by outlier), got ${scene.bounds.centerX}`
  );
  assert.ok(
    scene.bounds.centerY > 4000 && scene.bounds.centerY < 4050,
    `expected centerY near 4020, got ${scene.bounds.centerY}`
  );
  for (const val of Object.values(scene.bounds)) {
    assert.ok(Number.isFinite(val), `bound value not finite: ${val}`);
  }
});
