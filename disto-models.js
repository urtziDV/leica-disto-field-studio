export const DISTO_MODEL_CATALOG = [
  {
    id: 'D2G',
    name: 'Leica DISTO D2G',
    aliases: ['D2G', 'DISTO D2G'],
    maxRangeM: 100,
    accuracyMm: 1.5,
    hasInclination: true,
    hasDirection: false,
    hasPointfinder: false,
    hasNfc: true,
    greenLaser: true,
    modes: ['BLE 6.0', 'NFC', 'HID'],
    notes: 'Láser verde de alta visibilidad, inclinómetro 360° y pieza final abatible.',
  },
  {
    id: 'D2',
    name: 'Leica DISTO D2 / D2-2',
    aliases: ['D2-2', 'D2 NEW', 'DISTO D2', 'D2'],
    maxRangeM: 100,
    accuracyMm: 1.5,
    hasInclination: false,
    hasDirection: false,
    hasPointfinder: false,
    hasNfc: false,
    greenLaser: false,
    modes: ['BLE', 'HID'],
    notes: 'Solo distancia en el D2 clásico (pieza final abatible).',
  },
  {
    id: 'D1',
    name: 'Leica DISTO D1',
    aliases: ['DISTO D1', 'D1'],
    maxRangeM: 40,
    accuracyMm: 2.0,
    hasInclination: false,
    hasDirection: false,
    hasPointfinder: false,
    hasNfc: false,
    greenLaser: false,
    modes: ['BLE'],
    notes: 'Solo distancia básica.',
  },
  {
    id: 'D110',
    name: 'Leica DISTO D110',
    aliases: ['DISTO D110', 'D110'],
    maxRangeM: 60,
    accuracyMm: 1.5,
    hasInclination: false,
    hasDirection: false,
    hasPointfinder: false,
    hasNfc: false,
    greenLaser: false,
    modes: ['BLE'],
    notes: 'Compacto de interior; solo distancia.',
  },
  {
    id: 'D5',
    name: 'Leica DISTO D5',
    aliases: ['DISTO D5', 'D5'],
    maxRangeM: 200,
    accuracyMm: 1.0,
    hasInclination: true,
    hasDirection: false,
    hasPointfinder: true,
    hasNfc: false,
    greenLaser: false,
    modes: ['BLE', 'HID'],
    notes: 'Pointfinder digital e inclinómetro 360°.',
  },
  {
    id: 'D510',
    name: 'Leica DISTO D510 / E7500i',
    aliases: ['D510', 'E7500I', 'E7500'],
    maxRangeM: 200,
    accuracyMm: 1.0,
    hasInclination: true,
    hasDirection: false,
    hasPointfinder: true,
    hasNfc: false,
    greenLaser: false,
    modes: ['BLE'],
    notes: 'Pointfinder digital e inclinómetro 360° (exterior).',
  },
  {
    id: 'D810',
    name: 'Leica DISTO D810 touch',
    aliases: ['D810', 'DISTO D810'],
    maxRangeM: 200,
    accuracyMm: 1.0,
    hasInclination: true,
    hasDirection: false,
    hasPointfinder: true,
    hasNfc: false,
    greenLaser: false,
    modes: ['BLE', 'HID'],
    notes: 'Pantalla táctil, cámara y medición en foto.',
  },
  {
    id: 'X3',
    name: 'Leica DISTO X3 / X3-1',
    aliases: ['X3-1', 'DISTO X3', 'X3'],
    maxRangeM: 150,
    accuracyMm: 1.0,
    hasInclination: true,
    hasDirection: false,
    hasPointfinder: false,
    hasNfc: false,
    greenLaser: false,
    modes: ['BLE', 'HID'],
    notes: 'IP65 rugerizado, inclinómetro 360° y P2P con DST 360.',
  },
  {
    id: 'X4',
    name: 'Leica DISTO X4 / X4-1',
    aliases: ['X4-1', 'DISTO X4', 'X4'],
    maxRangeM: 150,
    accuracyMm: 1.0,
    hasInclination: true,
    hasDirection: false,
    hasPointfinder: true,
    hasNfc: false,
    greenLaser: false,
    modes: ['BLE', 'HID'],
    notes: 'IP65, Pointfinder, inclinómetro 360° y P2P con DST 360.',
  },
  {
    id: 'X6',
    name: 'Leica DISTO X6',
    aliases: ['DISTO X6', 'X6'],
    maxRangeM: 250,
    accuracyMm: 1.0,
    hasInclination: true,
    hasDirection: false,
    hasPointfinder: true,
    hasNfc: false,
    greenLaser: false,
    modes: ['BLE', 'HID'],
    notes: 'IP65 táctil, Pointfinder, inclinómetro 360° y P2P con DST 360.',
  },
  {
    id: 'S910',
    name: 'Leica DISTO S910',
    aliases: ['S910', 'DISTO S910'],
    maxRangeM: 300,
    accuracyMm: 1.0,
    hasInclination: true,
    hasDirection: true,
    hasPointfinder: true,
    hasNfc: false,
    greenLaser: false,
    modes: ['BLE', 'WLAN'],
    notes: 'Smart Base P2P 3D nativo con inclinómetro 360° y azimut.',
  },
];

const GENERIC_MODEL_PROFILE = {
  id: 'GENERIC',
  name: 'Leica DISTO (Genérico)',
  aliases: [],
  maxRangeM: null,
  accuracyMm: null,
  hasInclination: null,
  hasDirection: null,
  hasPointfinder: null,
  hasNfc: false,
  greenLaser: false,
  modes: ['BLE', 'HID'],
  notes: 'Perfil genérico compatible con servicio BLE 3ab10100 y modo Teclado HID.',
};

// Order matters so specific IDs match before shorter prefixes (D2G before D2, D510 before D5, D110 before D1)
const MATCH_ORDER = [
  'D2G',
  'D110',
  'D510',
  'D810',
  'S910',
  'X4',
  'X3',
  'X6',
  'D5',
  'D2',
  'D1',
];

const MODEL_BY_ID = new Map(DISTO_MODEL_CATALOG.map((m) => [m.id, m]));

export function detectDistoModel(nameOrModelString) {
  const upper = String(nameOrModelString ?? '').toUpperCase().trim();
  if (!upper) {
    return { ...GENERIC_MODEL_PROFILE };
  }

  for (const id of MATCH_ORDER) {
    const model = MODEL_BY_ID.get(id);
    if (!model) continue;
    for (const alias of model.aliases) {
      const escaped = alias.toUpperCase().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const regex = new RegExp(`(?:^|[^A-Z0-9])${escaped}(?:[^A-Z0-9]|$)`);
      if (regex.test(upper)) {
        return { ...model };
      }
    }
  }

  return { ...GENERIC_MODEL_PROFILE };
}

function unitToMeters(value, unitToken) {
  const u = String(unitToken || '').toLowerCase();
  if (u === 'mm') return value / 1000;
  if (u === 'cm') return value / 100;
  if (u === 'ft' || u === "'") return value * 0.3048;
  if (u === 'in' || u === '"') return value * 0.0254;
  return value;
}

export function parseKeyboardMeasurement(rawText, { defaultUnit = 'm' } = {}) {
  const raw = String(rawText ?? '').trim();
  if (!raw) {
    return null;
  }

  const normalized = raw.replace(/\r?\n/g, '\t').trim();
  let distanceMeters = null;
  let inclinationRad = null;
  let inclinationDeg = null;
  let slopePercent = null;

  // Split explicit columns first (tabs, semicolons, pipes)
  const columns = normalized
    .split(/[\t;|]+/)
    .map((s) => s.trim())
    .filter(Boolean);

  // If a single column contains multiple value+unit pairs (e.g. "4.200 m 15.0°"), tokenize them
  const tokens =
    columns.length === 1
      ? columns[0].match(/[+-]?\d+(?:[.,]\d+)?\s*(?:mm|cm|m|ft|in|deg|°|%)?/gi) || [columns[0]]
      : columns;

  for (const token of tokens) {
    const cleaned = token.trim();
    if (!cleaned) continue;

    // Match number + optional unit
    const match = cleaned.match(/^([+-]?\d+(?:[.,]\d+)?)\s*(mm|cm|m|ft|in|deg|°|%|'|")?$/i);
    if (!match) continue;

    const num = Number(match[1].replace(',', '.'));
    if (!Number.isFinite(num)) continue;
    const unit = (match[2] || '').toLowerCase();

    if (unit === '°' || unit === 'deg') {
      inclinationDeg = num;
      inclinationRad = (num * Math.PI) / 180;
      slopePercent = Math.abs(Math.cos(inclinationRad)) < 1e-6 ? null : Math.tan(inclinationRad) * 100;
      continue;
    }

    if (unit === '%') {
      slopePercent = num;
      inclinationRad = Math.atan(num / 100);
      inclinationDeg = (inclinationRad * 180) / Math.PI;
      continue;
    }

    if (distanceMeters === null && num > 0) {
      const effectiveUnit = unit || defaultUnit;
      distanceMeters = unitToMeters(num, effectiveUnit);
    }
  }

  if (distanceMeters === null && inclinationRad === null) {
    return null;
  }

  return {
    distance:
      distanceMeters !== null
        ? {
            meters: distanceMeters,
            millimeters: distanceMeters * 1000,
            centimeters: distanceMeters * 100,
            hex: 'HID',
          }
        : null,
    inclination:
      inclinationRad !== null
        ? {
            radians: inclinationRad,
            degrees: inclinationDeg,
            slopePercent,
            hex: 'HID',
          }
        : null,
    raw,
  };
}
