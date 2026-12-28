const STATUS_LABEL = {
  idle: 'PENDIENTE',
  ok: 'OK',
  warn: 'AVISO',
  fail: 'FALLO',
};

export function evaluateLinkHealth({ connected = false, deviceInfo = {}, characteristics = [] } = {}) {
  if (!connected) {
    return {
      status: 'idle',
      summary: 'Sin dispositivo conectado',
      checks: [],
    };
  }

  const checks = [];
  checks.push({
    label: 'Enlace GATT',
    status: 'ok',
    detail: 'Conectado y escuchando notificaciones.',
  });

  const modelLabel =
    deviceInfo.detectedModel?.name ||
    deviceInfo.modelName ||
    deviceInfo.name ||
    'Leica DISTO';
  const idParts = [modelLabel];
  if (deviceInfo.firmwareRevision) idParts.push(`FW ${deviceInfo.firmwareRevision}`);
  if (deviceInfo.serialNumber) idParts.push(`S/N ${deviceInfo.serialNumber}`);
  checks.push({
    label: 'Identidad',
    status: 'ok',
    detail: idParts.join(' · '),
  });

  if (Number.isFinite(deviceInfo.batteryLevel)) {
    if (deviceInfo.batteryLevel <= 15) {
      checks.push({
        label: 'Batería BLE',
        status: 'warn',
        detail: `${deviceInfo.batteryLevel}% — posible caché de Windows, pilas 1,2 V (NiMH) o caída de tensión interna.`,
      });
    } else {
      checks.push({
        label: 'Batería BLE',
        status: 'ok',
        detail: `${deviceInfo.batteryLevel}%`,
      });
    }
  } else {
    checks.push({
      label: 'Batería BLE',
      status: 'idle',
      detail: 'Servicio 0x180f no expuesto.',
    });
  }

  const subCount = characteristics.filter((c) => c.subscribed).length;
  const uuids = new Set(characteristics.map((c) => String(c.uuid || '').toLowerCase()));
  const avail = [];
  if (uuids.has('3ab10101-f831-4395-b29d-570977d5bf94')) avail.push('0101');
  if (uuids.has('3ab1010d-f831-4395-b29d-570977d5bf94')) avail.push('010d');
  if (uuids.has('3ab1010f-f831-4395-b29d-570977d5bf94')) avail.push('010f');
  if (uuids.has('3ab10103-f831-4395-b29d-570977d5bf94')) avail.push('0103');
  if (uuids.has('3ab10110-f831-4395-b29d-570977d5bf94')) avail.push('0110');
  if (uuids.has('3ab10111-f831-4395-b29d-570977d5bf94')) avail.push('0111');
  if (uuids.has('3ab1010a-f831-4395-b29d-570977d5bf94')) avail.push('010a');
  if (uuids.has('3ab10109-f831-4395-b29d-570977d5bf94')) avail.push('0109');
  if (uuids.has('3ab10120-f831-4395-b29d-570977d5bf94')) avail.push('0120');
  if (uuids.has('3ab10121-f831-4395-b29d-570977d5bf94')) avail.push('0121');
  if (uuids.has('3ab10122-f831-4395-b29d-570977d5bf94')) avail.push('0122');

  checks.push({
    label: 'Canales GATT',
    status: subCount > 0 ? 'ok' : 'warn',
    detail:
      subCount > 0
        ? `${subCount} suscritos (${avail.join(', ') || 'estándar'}).`
        : 'Sin características suscritas; verifica el emparejamiento.',
  });

  const hasFail = checks.some((c) => c.status === 'fail');
  const hasWarn = checks.some((c) => c.status === 'warn');
  const status = hasFail ? 'fail' : hasWarn ? 'warn' : 'ok';

  return {
    status,
    summary:
      status === 'ok'
        ? 'Enlace y sensores básicos correctos.'
        : status === 'warn'
        ? 'Conectado con avisos a revisar.'
        : 'Fallo crítico en el enlace.',
    checks,
  };
}

export function evaluateRepeatability(samplesMeters = [], specToleranceMm = 1.5) {
  const clean = (Array.isArray(samplesMeters) ? samplesMeters : [])
    .map(Number)
    .filter((n) => Number.isFinite(n) && n > 0);
  const tol = Number.isFinite(Number(specToleranceMm)) && Number(specToleranceMm) > 0
    ? Number(specToleranceMm)
    : 1.5;

  if (clean.length < 2) {
    return {
      count: clean.length,
      status: 'idle',
      summary: `Esperando mediciones (${clean.length}/5 · mín. 2)…`,
      meanM: clean.length === 1 ? clean[0] : null,
      minM: clean.length === 1 ? clean[0] : null,
      maxM: clean.length === 1 ? clean[0] : null,
      rangeMm: null,
      stdDevMm: null,
      specToleranceMm: tol,
    };
  }

  const minM = Math.min(...clean);
  const maxM = Math.max(...clean);
  const meanM = clean.reduce((acc, v) => acc + v, 0) / clean.length;
  const variance = clean.reduce((acc, v) => acc + (v - meanM) ** 2, 0) / (clean.length - 1);
  const stdDevMm = Math.sqrt(variance) * 1000;
  const rangeMm = (maxM - minM) * 1000;

  let status = 'ok';
  if (rangeMm > tol * 4) {
    status = 'fail';
  } else if (rangeMm > tol * 2) {
    status = 'warn';
  }

  const summary =
    status === 'ok'
      ? `Repetibilidad OK · Δ=${rangeMm.toFixed(2)} mm (σ=${stdDevMm.toFixed(2)} mm)`
      : status === 'warn'
      ? `Dispersión moderada · Δ=${rangeMm.toFixed(2)} mm (revisa apoyo/objetivo)`
      : `Dispersión excesiva · Δ=${rangeMm.toFixed(2)} mm (objetivo o sensor inestable)`;

  return {
    count: clean.length,
    status,
    summary,
    meanM,
    minM,
    maxM,
    rangeMm,
    stdDevMm,
    specToleranceMm: tol,
  };
}

export function evaluateInclinometerSamples(samplesDeg = []) {
  const clean = (Array.isArray(samplesDeg) ? samplesDeg : [])
    .map(Number)
    .filter((n) => Number.isFinite(n));

  if (clean.length === 0) {
    return {
      count: 0,
      status: 'idle',
      minDeg: null,
      maxDeg: null,
      spanDeg: 0,
      summary: 'Pulsa «Iniciar test» y mueve/inclina el DISTO.',
    };
  }

  const minDeg = Math.min(...clean);
  const maxDeg = Math.max(...clean);
  const spanDeg = maxDeg - minDeg;

  if (clean.length >= 2 && spanDeg >= 2) {
    return {
      count: clean.length,
      status: 'ok',
      minDeg,
      maxDeg,
      spanDeg,
      summary: `Sensor activo · recorrido ${spanDeg.toFixed(1)}° (${minDeg.toFixed(1)}° a ${maxDeg.toFixed(1)}°).`,
    };
  }

  return {
    count: clean.length,
    status: 'warn',
    minDeg,
    maxDeg,
    spanDeg,
    summary: `Lectura recibida (${clean[clean.length - 1].toFixed(1)}°); inclina >2° para confirmar variación.`,
  };
}

export function evaluateLaserTestResult({
  gotDistance = null,
  errorEntry = null,
  timedOut = false,
  running = false,
} = {}) {
  if (running) {
    return {
      status: 'warn',
      summary: 'Ejecutando secuencia o → g → p…',
    };
  }
  if (gotDistance && Number.isFinite(Number(gotDistance.meters))) {
    return {
      status: 'ok',
      summary: `Láser y receptor OK · ${Number(gotDistance.meters).toFixed(4)} m`,
    };
  }
  if (errorEntry && errorEntry.code) {
    return {
      status: 'fail',
      summary: `Error Leica ${errorEntry.code} (${errorEntry.title}): ${errorEntry.solution}`,
    };
  }
  if (timedOut) {
    return {
      status: 'warn',
      summary: 'Sin respuesta al disparo remoto: el firmware puede bloquear "g" o el láser no emite. Prueba disparando manualmente ON/DIST.',
    };
  }
  return {
    status: 'idle',
    summary: 'Listo para comprobar emisor y receptor láser.',
  };
}

function safe(value, fallback = '—') {
  if (value === null || value === undefined || value === '') return fallback;
  if (typeof value === 'number' && !Number.isFinite(value)) return fallback;
  return String(value);
}

export function buildDiagnosticReport({
  timestamp = new Date(),
  deviceInfo = {},
  characteristics = [],
  errorHistory = [],
  linkHealth = null,
  laserResult = null,
  inclinometerResult = null,
  repeatabilityResult = null,
  recentLogs = [],
} = {}) {
  const dateStr =
    timestamp instanceof Date && !Number.isNaN(timestamp.getTime())
      ? timestamp.toLocaleString('es-ES')
      : String(timestamp);

  const lines = [];
  lines.push('======================================================');
  lines.push(' INFORME TECNICO DE DIAGNOSTICO — LEICA DISTO');
  lines.push('======================================================');
  lines.push(`Fecha: ${dateStr}`);
  lines.push('');

  lines.push('1. IDENTIDAD DEL EQUIPO');
  lines.push(`- Modelo detectado: ${safe(deviceInfo.detectedModel?.name || deviceInfo.modelName || deviceInfo.name)}`);
  lines.push(`- Nombre reportado: ${safe(deviceInfo.modelName || deviceInfo.name)}`);
  lines.push(`- Numero de serie : ${safe(deviceInfo.serialNumber)}`);
  lines.push(`- Firmware        : ${safe(deviceInfo.firmwareRevision)}`);
  lines.push(`- Bateria BLE     : ${Number.isFinite(deviceInfo.batteryLevel) ? `${deviceInfo.batteryLevel}%` : 'No expuesta'}`);
  lines.push('');

  lines.push('2. RESULTADOS DE PRUEBAS (SEMAFORO)');
  if (linkHealth) {
    lines.push(`- Enlace y metadatos : [${STATUS_LABEL[linkHealth.status] || 'PENDIENTE'}] ${safe(linkHealth.summary)}`);
    for (const chk of linkHealth.checks || []) {
      lines.push(`    * ${chk.label}: [${STATUS_LABEL[chk.status] || 'PENDIENTE'}] ${chk.detail}`);
    }
  }
  if (laserResult) {
    lines.push(`- Test laser         : [${STATUS_LABEL[laserResult.status] || 'PENDIENTE'}] ${safe(laserResult.summary)}`);
  }
  if (inclinometerResult) {
    lines.push(`- Inclinometro 360   : [${STATUS_LABEL[inclinometerResult.status] || 'PENDIENTE'}] ${safe(inclinometerResult.summary)}`);
  }
  if (repeatabilityResult) {
    lines.push(`- Repetibilidad      : [${STATUS_LABEL[repeatabilityResult.status] || 'PENDIENTE'}] ${safe(repeatabilityResult.summary)}`);
    if (repeatabilityResult.meanM !== null) {
      lines.push(
        `    * Media=${repeatabilityResult.meanM.toFixed(4)} m | Min=${repeatabilityResult.minM.toFixed(4)} m | Max=${repeatabilityResult.maxM.toFixed(4)} m | Tol.=${repeatabilityResult.specToleranceMm} mm`
      );
    }
  }
  lines.push('');

  lines.push(`3. CARACTERISTICAS GATT (${characteristics.length})`);
  if (characteristics.length === 0) {
    lines.push('- Sin caracteristicas descubiertas.');
  } else {
    for (const c of characteristics) {
      const props = Object.entries(c.properties || {})
        .filter(([, v]) => Boolean(v))
        .map(([k]) => k.toUpperCase())
        .join(',');
      const sub = c.subscribed ? 'SUSCRITO' : c.subscribeError ? `ERROR(${c.subscribeError})` : '-';
      lines.push(`- ${safe(c.shortId)} | ${safe(c.label)} | [${props || '—'}] | ${sub}`);
    }
  }
  lines.push('');

  lines.push(`4. FALLOS LEICA DETECTADOS (${errorHistory.length})`);
  if (errorHistory.length === 0) {
    lines.push('- Ningun codigo de error detectado en esta sesion.');
  } else {
    for (const err of errorHistory) {
      lines.push(`- ${safe(err.time)} | Err ${safe(err.code)} — ${safe(err.title)}`);
      lines.push(`    Causa   : ${safe(err.cause)}`);
      lines.push(`    Solucion: ${safe(err.solution)}`);
    }
  }
  lines.push('');

  const sliceLogs = Array.isArray(recentLogs) ? recentLogs.slice(0, 25) : [];
  lines.push(`5. ULTIMOS EVENTOS BLE (${sliceLogs.length})`);
  if (sliceLogs.length === 0) {
    lines.push('- Sin eventos registrados.');
  } else {
    for (const entry of sliceLogs) {
      const hexPart = entry.hex ? ` [${entry.hex}]` : '';
      lines.push(`- ${safe(entry.time)} [${safe(entry.source)}] ${safe(entry.message)}${hexPart}`);
    }
  }

  return lines.join('\n');
}
