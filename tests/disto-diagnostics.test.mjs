import test from 'node:test';
import assert from 'node:assert/strict';
import {
  evaluateLinkHealth,
  evaluateRepeatability,
  evaluateInclinometerSamples,
  evaluateLaserTestResult,
  buildDiagnosticReport,
} from '../disto-diagnostics.js';

test('evaluateLinkHealth handles disconnected, low battery warning and healthy state', () => {
  const idle = evaluateLinkHealth({ connected: false });
  assert.equal(idle.status, 'idle');

  const lowBat = evaluateLinkHealth({
    connected: true,
    deviceInfo: {
      modelName: 'DISTO X4-1',
      batteryLevel: 3,
      serialNumber: '123456',
      firmwareRevision: '1.2',
    },
    characteristics: [
      { uuid: '3ab10101-f831-4395-b29d-570977d5bf94', subscribed: true },
    ],
  });
  assert.equal(lowBat.status, 'warn');
  const batCheck = lowBat.checks.find((c) => c.label === 'Batería BLE');
  assert.ok(batCheck && batCheck.detail.includes('3%'));
  assert.match(batCheck.detail, /caché|NiMH|tensión/i);

  const healthy = evaluateLinkHealth({
    connected: true,
    deviceInfo: {
      detectedModel: { name: 'Leica DISTO D2G' },
      batteryLevel: 92,
    },
    characteristics: [
      { uuid: '3ab10101-f831-4395-b29d-570977d5bf94', subscribed: true },
      { uuid: '3ab10103-f831-4395-b29d-570977d5bf94', subscribed: true },
    ],
  });
  assert.equal(healthy.status, 'ok');
});

test('evaluateRepeatability classifies tight and noisy sample sets', () => {
  const pending = evaluateRepeatability([3.0], 1.5);
  assert.equal(pending.status, 'idle');

  const tight = evaluateRepeatability([5.0, 5.001, 5.0005, 4.9995, 5.0002], 1.5);
  assert.equal(tight.status, 'ok');
  assert.ok(Math.abs(tight.meanM - 5.00024) < 1e-4);
  assert.ok(Math.abs(tight.rangeMm - 1.5) < 0.05);
  assert.ok(tight.stdDevMm > 0 && tight.stdDevMm < 1);

  const noisy = evaluateRepeatability([5.0, 5.012, 4.998, 5.005, 5.002], 1.5);
  assert.equal(noisy.status, 'fail');
  assert.ok(noisy.rangeMm > 6);
});

test('evaluateInclinometerSamples detects sensor movement', () => {
  assert.equal(evaluateInclinometerSamples([]).status, 'idle');
  assert.equal(evaluateInclinometerSamples([10.0]).status, 'warn');
  assert.equal(evaluateInclinometerSamples([10.0, 10.5]).status, 'warn');
  const moving = evaluateInclinometerSamples([0.2, 12.6, 28.4]);
  assert.equal(moving.status, 'ok');
  assert.ok(Math.abs(moving.spanDeg - 28.2) < 1e-4);
});

test('evaluateLaserTestResult handles ok, error, timeout and running states', () => {
  assert.equal(evaluateLaserTestResult({ running: true }).status, 'warn');
  assert.equal(evaluateLaserTestResult({ gotDistance: { meters: 2.3456 } }).status, 'ok');
  assert.equal(
    evaluateLaserTestResult({
      errorEntry: { code: '255', title: 'Señal débil', solution: 'Usa tablilla' },
    }).status,
    'fail'
  );
  assert.equal(evaluateLaserTestResult({ timedOut: true }).status, 'warn');
  assert.equal(evaluateLaserTestResult({}).status, 'idle');
});

test('buildDiagnosticReport formats complete clean text without NaN or undefined', () => {
  const report = buildDiagnosticReport({
    timestamp: new Date('2026-12-28T18:20:00Z'),
    deviceInfo: {
      detectedModel: { name: 'Leica DISTO X4-1' },
      serialNumber: 'SN-998877',
      firmwareRevision: '2.0.1',
      batteryLevel: 3,
    },
    characteristics: [
      {
        shortId: '0x0101',
        label: 'Distancia',
        properties: { read: true, notify: true },
        subscribed: true,
      },
    ],
    errorHistory: [
      {
        time: '18:21:00',
        code: '255',
        title: 'Señal recibida demasiado débil',
        cause: 'Sin retorno láser',
        solution: 'Comprueba emisor láser',
      },
    ],
    linkHealth: evaluateLinkHealth({
      connected: true,
      deviceInfo: { modelName: 'DISTO X4-1', batteryLevel: 3 },
      characteristics: [{ uuid: '3ab10101-f831-4395-b29d-570977d5bf94', subscribed: true }],
    }),
    laserResult: evaluateLaserTestResult({
      errorEntry: { code: '255', title: 'Señal débil', solution: 'Comprueba emisor láser' },
    }),
    inclinometerResult: evaluateInclinometerSamples([0.0, 14.5]),
    repeatabilityResult: evaluateRepeatability([3.0, 3.001, 3.0005], 1.5),
    recentLogs: [{ time: '18:21:00', source: '0x010a', message: 'Err 255', hex: '40 45' }],
  });

  assert.ok(report.includes('Leica DISTO X4-1'));
  assert.ok(report.includes('SN-998877'));
  assert.ok(report.includes('2.0.1'));
  assert.ok(report.includes('Err 255'));
  assert.ok(report.includes('3%'));
  assert.ok(!report.includes('NaN'));
  assert.ok(!report.includes('undefined'));
});
