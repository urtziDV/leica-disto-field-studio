import test from 'node:test';
import assert from 'node:assert/strict';
import {
  bytesToHex,
  parseFloat32LE,
  parseUint16LE,
  parseDistance,
  parseInclination,
  computeGeometry,
  parseBasicMeasurement,
  parseQuaternionTilt,
  parseYetiResponse,
  DISTO_CHARS,
  DistoBleClient,
} from '../disto-ble.js';

function makeFloat32View(values) {
  const buffer = new ArrayBuffer(values.length * 4);
  const view = new DataView(buffer);
  values.forEach((v, idx) => view.setFloat32(idx * 4, v, true));
  return view;
}

test('bytesToHex formats uppercase space-separated bytes', () => {
  const view = new DataView(new Uint8Array([0xcd, 0xcc, 0x8c, 0x3f]).buffer);
  assert.equal(bytesToHex(view), 'CD CC 8C 3F');
});

test('parseDistance decodes little-endian float32 meters', () => {
  const view = makeFloat32View([3.456]);
  const result = parseDistance(view);
  assert.ok(result);
  assert.ok(Math.abs(result.meters - 3.456) < 1e-5);
  assert.ok(Math.abs(result.millimeters - 3456) < 0.05);
  assert.ok(Math.abs(result.centimeters - 345.6) < 0.005);
  assert.equal(result.hex.split(' ').length, 4);
});

test('parseDistance returns null for short buffer and NaN', () => {
  const shortView = new DataView(new Uint8Array([0x01, 0x02]).buffer);
  assert.equal(parseDistance(shortView), null);

  const nanView = makeFloat32View([Number.NaN]);
  assert.equal(parseDistance(nanView), null);
});

test('parseInclination decodes radians to degrees and slope percent', () => {
  const view45 = makeFloat32View([Math.PI / 4]);
  const res45 = parseInclination(view45);
  assert.ok(res45);
  assert.ok(Math.abs(res45.degrees - 45) < 1e-4);
  assert.ok(Math.abs(res45.slopePercent - 100) < 1e-3);

  const viewNeg = makeFloat32View([-0.1]);
  const resNeg = parseInclination(viewNeg);
  assert.ok(resNeg);
  assert.ok(Math.abs(resNeg.radians - -0.1) < 1e-5);
  assert.ok(Math.abs(resNeg.degrees - (-0.1 * 180) / Math.PI) < 1e-4);
  assert.ok(resNeg.slopePercent < 0);
});

test('computeGeometry calculates horizontal and vertical projections', () => {
  const geom = computeGeometry(10.0, Math.PI / 6);
  assert.ok(geom);
  assert.ok(Math.abs(geom.horizontalMeters - 8.660254) < 1e-5);
  assert.ok(Math.abs(geom.verticalDeltaMeters - 5.0) < 1e-5);
  assert.equal(computeGeometry(Number.NaN, 0), null);
  assert.equal(computeGeometry(5, Number.POSITIVE_INFINITY), null);
});

test('parseUint16LE and parseBasicMeasurement parse binary payloads', () => {
  const u16View = new DataView(new ArrayBuffer(2));
  u16View.setUint16(0, 513, true);
  assert.equal(parseUint16LE(u16View), 513);
  assert.equal(parseUint16LE(new DataView(new ArrayBuffer(1))), null);

  const basicView = makeFloat32View([1.25, 2.5, 3.75, 4.0, 5.5]);
  const parsed = parseBasicMeasurement(basicView);
  assert.equal(parsed.byteLength, 20);
  assert.equal(parsed.float32Slots.length, 5);
  assert.deepEqual(
    parsed.float32Slots.map((s) => s.value),
    [1.25, 2.5, 3.75, 4.0, 5.5]
  );
  assert.equal(parsed.hex.split(' ').length, 20);
  assert.equal(parseFloat32LE(basicView, 16), 5.5);
});

test('parseBasicMeasurement decodes 20-byte Leica compound packet (3ab1010d)', () => {
  const buffer = new ArrayBuffer(20);
  const view = new DataView(buffer);
  view.setFloat32(0, 4.25, true); // distance (m)
  view.setFloat32(4, Math.PI / 6, true); // inclination (30 deg)
  view.setFloat32(8, Math.PI / 2, true); // direction (90 deg)
  view.setUint16(12, 9, true); // distance unit code
  view.setUint16(14, 1, true); // inclination unit code
  view.setUint16(16, 0, true); // direction unit code
  view.setUint16(18, (1 << 14) | 42, true); // flags=1, seq=42

  const parsed = parseBasicMeasurement(view);
  assert.equal(parsed.byteLength, 20);
  assert.ok(parsed.distance);
  assert.ok(Math.abs(parsed.distance.meters - 4.25) < 1e-5);
  assert.ok(parsed.inclination);
  assert.ok(Math.abs(parsed.inclination.degrees - 30) < 1e-4);
  assert.ok(parsed.direction);
  assert.ok(Math.abs(parsed.direction.degrees - 90) < 1e-4);
  assert.equal(parsed.distanceUnitCode, 9);
  assert.equal(parsed.inclinationUnitCode, 1);
  assert.equal(parsed.directionUnitCode, 0);
  assert.equal(parsed.sequence, 42);
  assert.equal(parsed.flags, 1);
});

test('parseQuaternionTilt decodes identity, 30 deg pitch and rejects non-unit quaternions', () => {
  const idView = makeFloat32View([1, 0, 0, 0]);
  const idRes = parseQuaternionTilt(idView);
  assert.ok(idRes);
  assert.ok(Math.abs(idRes.pitchDeg) < 1e-4);
  assert.ok(Math.abs(idRes.rollDeg) < 1e-4);

  const half = (30 * Math.PI) / 180 / 2;
  const pitchView = makeFloat32View([Math.cos(half), 0, Math.sin(half), 0]);
  const pitchRes = parseQuaternionTilt(pitchView);
  assert.ok(pitchRes);
  assert.ok(Math.abs(pitchRes.tiltDeg - 30) < 1e-3);

  const invalidView = makeFloat32View([5, 5, 5, 5]);
  assert.equal(parseQuaternionTilt(invalidView), null);
  assert.equal(parseQuaternionTilt(new DataView(new ArrayBuffer(8))), null);
});

test('parseYetiResponse classifies unknownCmd, version and ack replies', () => {
  assert.equal(parseYetiResponse('@E_UNKNOWN_CMD\r\n').kind, 'unknownCmd');
  const ver1 = parseYetiResponse('1.2.1.45');
  assert.equal(ver1.kind, 'version');
  assert.equal(ver1.version, '1.2.1.45');
  const ver2 = parseYetiResponse('getSoftwareVersion: 1.4.2');
  assert.equal(ver2.kind, 'version');
  assert.equal(ver2.version, '1.4.2');
  assert.equal(parseYetiResponse('raiseEvent: !').kind, 'ack');
  assert.equal(parseYetiResponse('hello').kind, 'text');
});

test('parseBasicMeasurement ignores all-zero 20-byte packets but preserves real 0.00 deg tilt', () => {
  const zeroView = new DataView(new ArrayBuffer(20));
  const zeroParsed = parseBasicMeasurement(zeroView);
  assert.equal(zeroParsed.distance, null);
  assert.equal(zeroParsed.inclination, null);
  assert.equal(zeroParsed.direction, null);

  const flatShot = new DataView(new ArrayBuffer(20));
  flatShot.setFloat32(0, 3.25, true); // real distance with 0.00 deg inclination
  flatShot.setFloat32(4, 0, true);
  const flatParsed = parseBasicMeasurement(flatShot);
  assert.ok(flatParsed.distance);
  assert.ok(Math.abs(flatParsed.distance.meters - 3.25) < 1e-5);
  assert.ok(flatParsed.inclination);
  assert.equal(flatParsed.inclination.degrees, 0);
});

test('DistoBleClient tags readCharacteristic(basicMeasurement) with fromRead=true vs notifications false', async () => {
  const events = [];
  const client = new DistoBleClient({
    onReading: (ev) => events.push(ev),
  });
  const view = new DataView(new ArrayBuffer(20));
  view.setFloat32(0, 2.692, true);
  view.setUint16(12, 0, true);
  view.setUint16(18, 7, true);

  client.charMap.set(DISTO_CHARS.basicMeasurement, {
    properties: { read: true },
    readValue: async () => view,
  });

  await client.readCharacteristic('basicMeasurement');
  client._handleCharacteristicValue(DISTO_CHARS.basicMeasurement, view);

  assert.equal(events.length, 2);
  assert.equal(events[0].type, 'basicMeasurement');
  assert.equal(events[0].fromRead, true);
  assert.equal(events[1].type, 'basicMeasurement');
  assert.equal(events[1].fromRead, false);
});
