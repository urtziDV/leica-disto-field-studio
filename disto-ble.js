import { detectDistoModel } from './disto-models.js';

export const DISTO_SERVICE_UUID = '3ab10100-f831-4395-b29d-570977d5bf94';
export const DEVICE_INFO_SERVICE_UUID = '0000180a-0000-1000-8000-00805f9b34fb';
export const BATTERY_SERVICE_UUID = '0000180f-0000-1000-8000-00805f9b34fb';

const BATTERY_LEVEL_CHAR_UUID = '00002a19-0000-1000-8000-00805f9b34fb';
const DIS_MODEL_NUMBER_UUID = '00002a24-0000-1000-8000-00805f9b34fb';
const DIS_SERIAL_NUMBER_UUID = '00002a25-0000-1000-8000-00805f9b34fb';
const DIS_FIRMWARE_REV_UUID = '00002a26-0000-1000-8000-00805f9b34fb';
const DIS_MANUFACTURER_UUID = '00002a29-0000-1000-8000-00805f9b34fb';

export const DISTO_NAME_PREFIXES = [
  'DISTO',
  'Leica',
  'D1',
  'D2',
  'D5',
  'D8',
  'X3',
  'X4',
  'X6',
  'S9',
  'E7',
];

export const DISTO_CHARS = {
  distance: '3ab10101-f831-4395-b29d-570977d5bf94',
  distanceUnit: '3ab10102-f831-4395-b29d-570977d5bf94',
  inclination: '3ab10103-f831-4395-b29d-570977d5bf94',
  inclinationUnit: '3ab10104-f831-4395-b29d-570977d5bf94',
  direction: '3ab10105-f831-4395-b29d-570977d5bf94',
  directionUnit: '3ab10106-f831-4395-b29d-570977d5bf94',
  horizontalIncline: '3ab10107-f831-4395-b29d-570977d5bf94',
  verticalIncline: '3ab10108-f831-4395-b29d-570977d5bf94',
  command: '3ab10109-f831-4395-b29d-570977d5bf94',
  stateResponse: '3ab1010a-f831-4395-b29d-570977d5bf94',
  modelName: '3ab1010c-f831-4395-b29d-570977d5bf94',
  basicMeasurement: '3ab1010d-f831-4395-b29d-570977d5bf94',
  p2pMeasurement: '3ab1010f-f831-4395-b29d-570977d5bf94',
  imuQuaternion: '3ab10110-f831-4395-b29d-570977d5bf94',
  imuAccelRot: '3ab10111-f831-4395-b29d-570977d5bf94',
  extendedTelemetry: '3ab10112-f831-4395-b29d-570977d5bf94',
  serialTx: '3ab10120-f831-4395-b29d-570977d5bf94',
  serialRx: '3ab10121-f831-4395-b29d-570977d5bf94',
  serialCtrl: '3ab10122-f831-4395-b29d-570977d5bf94',
};

export const CHAR_LABELS = {
  [DISTO_CHARS.distance]: 'Distancia directa',
  [DISTO_CHARS.distanceUnit]: 'Unidad de distancia',
  [DISTO_CHARS.inclination]: 'Inclinación',
  [DISTO_CHARS.inclinationUnit]: 'Unidad de inclinación',
  [DISTO_CHARS.direction]: 'Dirección geográfica / Azimut',
  [DISTO_CHARS.directionUnit]: 'Unidad de dirección',
  [DISTO_CHARS.horizontalIncline]: 'Inclinación horizontal',
  [DISTO_CHARS.verticalIncline]: 'Inclinación vertical',
  [DISTO_CHARS.command]: 'Comando (TX)',
  [DISTO_CHARS.stateResponse]: 'Estado / Respuesta',
  [DISTO_CHARS.modelName]: 'Modelo del dispositivo',
  [DISTO_CHARS.basicMeasurement]: 'Medición básica (20 B)',
  [DISTO_CHARS.p2pMeasurement]: 'Medición P2P (DST 360)',
  [DISTO_CHARS.imuQuaternion]: 'IMU Cuaternión (orientación)',
  [DISTO_CHARS.imuAccelRot]: 'IMU Aceleración / Giro',
  [DISTO_CHARS.extendedTelemetry]: 'Telemetría extendida (0112)',
  [DISTO_CHARS.serialTx]: 'Serial BLE · Comandos (TX→DISTO)',
  [DISTO_CHARS.serialRx]: 'Serial BLE · Respuestas (RX)',
  [DISTO_CHARS.serialCtrl]: 'Serial BLE · Eventos',
};

const DISTANCE_UNIT_LABELS = {
  0: '0.000 m',
  1: '0.0000 m',
  2: '0.00 m',
  3: '0.0 mm',
  4: "0'00\" 1/32",
  5: "0'00\" 1/16",
  6: "0'00\" 1/8",
  7: "0'00\" 1/4",
  8: '0.00 ft',
  9: '0.000 ft',
  10: '0.00 in',
  11: '0 1/32 in',
  12: '0 1/16 in',
  13: '0 1/8 in',
  14: '0 1/4 in',
  15: '0.000 yd',
};

const INCLINATION_UNIT_LABELS = {
  0: '0.0°',
  1: '0.00°',
  2: '0.0%',
  3: '0.00%',
  4: 'mm/m',
  5: 'in/ft',
  6: 'rad',
};

const UUID_TO_KEY = Object.fromEntries(
  Object.entries(DISTO_CHARS).map(([key, uuid]) => [uuid.toLowerCase(), key])
);

const textDecoder = new TextDecoder('utf-8');
const textEncoder = new TextEncoder();

export function bytesToHex(dataView) {
  if (!dataView || typeof dataView.byteLength !== 'number') {
    return '';
  }
  const bytes = [];
  for (let i = 0; i < dataView.byteLength; i += 1) {
    bytes.push(dataView.getUint8(i).toString(16).padStart(2, '0').toUpperCase());
  }
  return bytes.join(' ');
}

export function parseFloat32LE(dataView, byteOffset = 0) {
  if (!dataView || byteOffset < 0 || dataView.byteLength < byteOffset + 4) {
    return null;
  }
  const value = dataView.getFloat32(byteOffset, true);
  return Number.isFinite(value) ? value : null;
}

export function parseUint16LE(dataView, byteOffset = 0) {
  if (!dataView || byteOffset < 0 || dataView.byteLength < byteOffset + 2) {
    return null;
  }
  return dataView.getUint16(byteOffset, true);
}

export function parseDistance(dataView, byteOffset = 0) {
  const meters = parseFloat32LE(dataView, byteOffset);
  if (meters === null) {
    return null;
  }
  return {
    meters,
    millimeters: meters * 1000,
    centimeters: meters * 100,
    hex: bytesToHex(dataView),
  };
}

export function parseInclination(dataView, byteOffset = 0) {
  const radians = parseFloat32LE(dataView, byteOffset);
  if (radians === null) {
    return null;
  }
  const degrees = (radians * 180) / Math.PI;
  const slopePercent = Math.abs(Math.cos(radians)) < 1e-6 ? null : Math.tan(radians) * 100;
  return {
    radians,
    degrees,
    slopePercent,
    hex: bytesToHex(dataView),
  };
}

export function parseDirection(dataView, byteOffset = 0) {
  const radians = parseFloat32LE(dataView, byteOffset);
  if (radians === null) {
    return null;
  }
  return {
    radians,
    degrees: (radians * 180) / Math.PI,
    hex: bytesToHex(dataView),
  };
}

export function parseQuaternionTilt(dataView) {
  if (!dataView || dataView.byteLength < 16) {
    return null;
  }
  const rawW = parseFloat32LE(dataView, 0);
  const rawX = parseFloat32LE(dataView, 4);
  const rawY = parseFloat32LE(dataView, 8);
  const rawZ = parseFloat32LE(dataView, 12);
  if (rawW === null || rawX === null || rawY === null || rawZ === null) {
    return null;
  }
  const norm = Math.hypot(rawW, rawX, rawY, rawZ);
  if (!Number.isFinite(norm) || norm < 0.75 || norm > 1.25) {
    return null;
  }
  const w = rawW / norm;
  const x = rawX / norm;
  const y = rawY / norm;
  const z = rawZ / norm;

  const sinp = Math.max(-1, Math.min(1, 2 * (w * y - z * x)));
  const pitchRad = Math.asin(sinp);
  const rollRad = Math.atan2(2 * (w * x + y * z), 1 - 2 * (x * x + y * y));
  const pitchDeg = (pitchRad * 180) / Math.PI;
  const rollDeg = (rollRad * 180) / Math.PI;

  return {
    w,
    x,
    y,
    z,
    pitchRad,
    rollRad,
    pitchDeg,
    rollDeg,
    tiltRad: pitchRad,
    tiltDeg: pitchDeg,
    hex: bytesToHex(dataView),
  };
}

export function computeGeometry(distanceMeters, inclinationRad) {
  if (!Number.isFinite(distanceMeters) || !Number.isFinite(inclinationRad)) {
    return null;
  }
  return {
    horizontalMeters: distanceMeters * Math.cos(inclinationRad),
    verticalDeltaMeters: distanceMeters * Math.sin(inclinationRad),
  };
}

export function parseBasicMeasurement(dataView) {
  if (!dataView || typeof dataView.byteLength !== 'number') {
    return {
      byteLength: 0,
      hex: '',
      float32Slots: [],
      distance: null,
      inclination: null,
      direction: null,
      distanceUnitCode: null,
      inclinationUnitCode: null,
      directionUnitCode: null,
      sequence: null,
      flags: null,
    };
  }

  const float32Slots = [];
  for (let offset = 0; offset + 4 <= dataView.byteLength && offset <= 16; offset += 4) {
    float32Slots.push({
      offset,
      value: parseFloat32LE(dataView, offset),
    });
  }

  let allZero = dataView.byteLength > 0;
  for (let i = 0; i < dataView.byteLength; i += 1) {
    if (dataView.getUint8(i) !== 0) {
      allZero = false;
      break;
    }
  }
  if (allZero) {
    return {
      byteLength: dataView.byteLength,
      hex: bytesToHex(dataView),
      float32Slots,
      distance: null,
      inclination: null,
      direction: null,
      distanceUnitCode: null,
      inclinationUnitCode: null,
      directionUnitCode: null,
      sequence: null,
      flags: null,
    };
  }

  const rawDist = parseFloat32LE(dataView, 0);
  const distance =
    rawDist !== null && rawDist > 0 && rawDist < 500
      ? {
          meters: rawDist,
          millimeters: rawDist * 1000,
          centimeters: rawDist * 100,
          hex: bytesToHex(new DataView(dataView.buffer, dataView.byteOffset, 4)),
        }
      : null;

  const rawInc = dataView.byteLength >= 8 ? parseFloat32LE(dataView, 4) : null;
  const maxAngleRad = 2 * Math.PI + 0.05;
  const inclination =
    rawInc !== null && Math.abs(rawInc) <= maxAngleRad
      ? {
          radians: rawInc,
          degrees: (rawInc * 180) / Math.PI,
          slopePercent: Math.abs(Math.cos(rawInc)) < 1e-6 ? null : Math.tan(rawInc) * 100,
          hex: bytesToHex(new DataView(dataView.buffer, dataView.byteOffset + 4, 4)),
        }
      : null;

  const rawDir = dataView.byteLength >= 12 ? parseFloat32LE(dataView, 8) : null;
  const direction =
    rawDir !== null && Math.abs(rawDir) <= maxAngleRad
      ? {
          radians: rawDir,
          degrees: (rawDir * 180) / Math.PI,
          hex: bytesToHex(new DataView(dataView.buffer, dataView.byteOffset + 8, 4)),
        }
      : null;

  const distanceUnitCode = dataView.byteLength >= 14 ? parseUint16LE(dataView, 12) : null;
  const inclinationUnitCode = dataView.byteLength >= 16 ? parseUint16LE(dataView, 14) : null;
  const directionUnitCode = dataView.byteLength >= 18 ? parseUint16LE(dataView, 16) : null;

  let sequence = null;
  let flags = null;
  if (dataView.byteLength >= 20) {
    const flagsAndSeq = parseUint16LE(dataView, 18);
    if (flagsAndSeq !== null) {
      sequence = flagsAndSeq & 0x3fff;
      flags = (flagsAndSeq >> 14) & 0x03;
    }
  }

  return {
    byteLength: dataView.byteLength,
    hex: bytesToHex(dataView),
    float32Slots,
    distance,
    inclination,
    direction,
    distanceUnitCode,
    inclinationUnitCode,
    directionUnitCode,
    sequence,
    flags,
  };
}

export function formatDistanceUnitCode(code) {
  if (code === null || code === undefined) {
    return 'Desconocida';
  }
  return DISTANCE_UNIT_LABELS[code] ?? `Código ${code}`;
}

export function formatInclinationUnitCode(code) {
  if (code === null || code === undefined) {
    return 'Desconocida';
  }
  return INCLINATION_UNIT_LABELS[code] ?? `Código ${code}`;
}

export function parseYetiResponse(text) {
  const raw = String(text ?? '').trim();
  if (!raw) {
    return { kind: 'text', raw: '' };
  }
  if (/@E_UNKNOWN_CMD/i.test(raw)) {
    return { kind: 'unknownCmd', raw };
  }
  if (/(?:raiseEvent\s*:\s*!|^@OK\b|^OK$)/i.test(raw)) {
    return { kind: 'ack', raw };
  }
  const explicitVer = raw.match(/getSoftwareVersion\s*[:=]\s*([^\r\n]+)/i);
  if (explicitVer) {
    return { kind: 'version', version: explicitVer[1].trim(), raw };
  }
  if (/^(?:v?\d+\.\d+(?:\.\d+)*)(?:\b|$)/i.test(raw) || /\bapp\b.*\d+\.\d+/i.test(raw)) {
    return { kind: 'version', version: raw, raw };
  }
  return { kind: 'text', raw };
}

function decodeUtf8(dataView) {
  if (!dataView) return '';
  const bytes = new Uint8Array(dataView.buffer, dataView.byteOffset, dataView.byteLength);
  return textDecoder.decode(bytes).replace(/\0/g, '').trim();
}

function shortUuid(uuid) {
  const lower = String(uuid || '').toLowerCase();
  const match = lower.match(/^3ab1([0-9a-f]{4})-/);
  return match ? `0x${match[1]}` : lower.slice(0, 8);
}

export class DistoBleClient {
  constructor(callbacks = {}) {
    this.onStatus = callbacks.onStatus || (() => {});
    this.onLog = callbacks.onLog || (() => {});
    this.onDeviceInfo = callbacks.onDeviceInfo || (() => {});
    this.onCharacteristics = callbacks.onCharacteristics || (() => {});
    this.onReading = callbacks.onReading || (() => {});

    this.device = null;
    this.lastDevice = null;
    this.server = null;
    this.service = null;
    this.commandChar = null;
    this.subscribedChars = [];
    this.charHandlers = new Map();
    this.charMap = new Map();
    this._lastImuLogMs = 0;
    this._lastAccelLogMs = 0;
    this.handleDisconnectBound = this._handleDisconnect.bind(this);
  }

  isSupported() {
    return typeof navigator !== 'undefined' && 'bluetooth' in navigator;
  }

  async connect({ acceptAll = false } = {}) {
    if (!this.isSupported()) {
      throw new Error('Web Bluetooth no está disponible en este navegador u origen.');
    }

    if (this.device) {
      await this.disconnect();
    }

    this.onStatus({ state: 'connecting', message: 'Buscando dispositivo…' });
    this.onLog({
      level: 'info',
      source: 'BLE',
      hex: '',
      message: acceptAll
        ? 'Abriendo selector BLE (todos los dispositivos).'
        : 'Abriendo selector BLE para toda la gama Leica DISTO.',
    });

    const optionalServices = [
      DISTO_SERVICE_UUID,
      DEVICE_INFO_SERVICE_UUID,
      BATTERY_SERVICE_UUID,
    ];

    const requestOptions = acceptAll
      ? { acceptAllDevices: true, optionalServices }
      : {
          filters: [
            { services: [DISTO_SERVICE_UUID] },
            ...DISTO_NAME_PREFIXES.map((namePrefix) => ({ namePrefix })),
          ],
          optionalServices,
        };

    try {
      const device = await navigator.bluetooth.requestDevice(requestOptions);
      this.lastDevice = device;
      await this._attachDevice(device);
    } catch (err) {
      this._cleanupRefs();
      this.onStatus({ state: 'disconnected', message: 'Desconectado' });
      throw err;
    }
  }

  async reconnect() {
    if (!this.lastDevice) {
      throw new Error('No hay ningún dispositivo previo para reconectar.');
    }
    const target = this.lastDevice;
    await this.disconnect();
    this.onStatus({ state: 'connecting', message: 'Reconectando GATT…' });
    this.onLog({
      level: 'info',
      source: 'BLE',
      hex: '',
      message: `Reconectando GATT con ${target.name || 'Leica DISTO'}…`,
    });
    await new Promise((resolve) => setTimeout(resolve, 350));
    try {
      await this._attachDevice(target);
    } catch (err) {
      this._cleanupRefs();
      this.onStatus({ state: 'disconnected', message: 'Desconectado' });
      throw err;
    }
  }

  async _attachDevice(device) {
    this.device = device;
    this.device.addEventListener('gattserverdisconnected', this.handleDisconnectBound);

    this.onLog({
      level: 'info',
      source: 'BLE',
      hex: '',
      message: `Dispositivo seleccionado: ${device.name || 'Sin nombre'} (${device.id})`,
    });
    this.onDeviceInfo({ name: device.name || 'Leica DISTO', id: device.id });

    this.onStatus({ state: 'connecting', message: 'Conectando GATT…' });
    const server = await device.gatt.connect();
    this.server = server;

    const service = await server.getPrimaryService(DISTO_SERVICE_UUID);
    this.service = service;

    const characteristics = await service.getCharacteristics();
    const inventory = [];
    this.commandChar = null;
    this.subscribedChars = [];

    for (const ch of characteristics) {
      const uuid = ch.uuid.toLowerCase();
      const props = {
        read: Boolean(ch.properties.read),
        notify: Boolean(ch.properties.notify),
        indicate: Boolean(ch.properties.indicate),
        write: Boolean(ch.properties.write),
        writeWithoutResponse: Boolean(ch.properties.writeWithoutResponse),
      };
      if (uuid === DISTO_CHARS.command && (props.write || props.writeWithoutResponse)) {
        this.commandChar = ch;
      }
      inventory.push({
        uuid,
        shortId: shortUuid(uuid),
        label: CHAR_LABELS[uuid] || 'Característica desconocida',
        properties: props,
        subscribed: false,
        subscribeError: null,
      });
    }

    const charMap = new Map(characteristics.map((c) => [c.uuid.toLowerCase(), c]));
    this.charMap = charMap;

    // Prefer classic command char (0x0109); fall back to X-series Serial-over-BLE TX (0x0120)
    if (!this.commandChar) {
      const serialTxChar = charMap.get(DISTO_CHARS.serialTx);
      if (serialTxChar && (serialTxChar.properties.write || serialTxChar.properties.writeWithoutResponse)) {
        this.commandChar = serialTxChar;
      }
    }

    await this._readInitialMetadata(charMap, server, device.name || '');

    for (const item of inventory) {
      if (!item.properties.notify && !item.properties.indicate) {
        continue;
      }
      const ch = charMap.get(item.uuid);
      try {
        const handler = (event) => this._handleCharacteristicValue(item.uuid, event.target.value);
        ch.addEventListener('characteristicvaluechanged', handler);
        this.charHandlers.set(item.uuid, { char: ch, handler });
        await ch.startNotifications();
        this.subscribedChars.push(ch);
        item.subscribed = true;
        this.onLog({
          level: 'info',
          source: item.shortId,
          hex: '',
          message: `Suscrito a ${item.label}.`,
        });
      } catch (err) {
        item.subscribeError = err.message;
        this.onLog({
          level: 'warn',
          source: item.shortId,
          hex: '',
          message: `No se pudo suscribir a ${item.label}: ${err.message}`,
        });
      }
    }

    const hasDistance = charMap.has(DISTO_CHARS.distance);
    const hasBasicPacket = charMap.has(DISTO_CHARS.basicMeasurement);
    const hasInclination =
      charMap.has(DISTO_CHARS.inclination) ||
      charMap.has(DISTO_CHARS.horizontalIncline) ||
      charMap.has(DISTO_CHARS.imuQuaternion) ||
      charMap.has(DISTO_CHARS.basicMeasurement);
    const hasDirection = charMap.has(DISTO_CHARS.direction);
    const commandChannel = this.commandChar ? shortUuid(this.commandChar.uuid) : null;
    const protocol =
      this.commandChar && this.commandChar.uuid.toLowerCase() === DISTO_CHARS.serialTx
        ? 'yeti'
        : this.commandChar
        ? 'classic'
        : null;

    this.onCharacteristics(inventory);
    this.onDeviceInfo({
      hasCommandChar: Boolean(this.commandChar),
      commandChannel,
      protocol,
      capabilities: {
        hasDistance,
        hasInclination,
        hasDirection,
        hasCommandChar: Boolean(this.commandChar),
        hasBasicPacket,
      },
    });
    this.onStatus({
      state: 'connected',
      message: `Conectado a ${device.name || 'Leica DISTO'}`,
      deviceName: device.name || 'Leica DISTO',
    });

    if (protocol === 'yeti') {
      try {
        await this.sendCommand('getSoftwareVersion app');
      } catch {
        // Consulta de versión opcional.
      }
    }
  }

  async _readInitialMetadata(charMap, server, deviceName = '') {
    let modelName = '';
    const modelChar = charMap.get(DISTO_CHARS.modelName);
    if (modelChar && modelChar.properties.read) {
      try {
        const value = await modelChar.readValue();
        modelName = decodeUtf8(value);
        if (modelName) {
          this.onDeviceInfo({ modelName });
          this.onLog({
            level: 'info',
            source: shortUuid(DISTO_CHARS.modelName),
            hex: bytesToHex(value),
            message: `Modelo DISTO: ${modelName}`,
          });
        }
      } catch (err) {
        this.onLog({
          level: 'warn',
          source: shortUuid(DISTO_CHARS.modelName),
          hex: '',
          message: `No se pudo leer el modelo: ${err.message}`,
        });
      }
    }

    // Standard Device Information Service (0x180a)
    let deviceInfoModel = '';
    let serialNumber = '';
    let firmwareRevision = '';
    let manufacturer = '';
    try {
      const disService = await server.getPrimaryService(DEVICE_INFO_SERVICE_UUID);
      const readDis = async (uuid) => {
        try {
          const ch = await disService.getCharacteristic(uuid);
          const value = await ch.readValue();
          return decodeUtf8(value);
        } catch {
          return '';
        }
      };
      deviceInfoModel = await readDis(DIS_MODEL_NUMBER_UUID);
      serialNumber = await readDis(DIS_SERIAL_NUMBER_UUID);
      firmwareRevision = await readDis(DIS_FIRMWARE_REV_UUID);
      manufacturer = await readDis(DIS_MANUFACTURER_UUID);

      if (deviceInfoModel || serialNumber || firmwareRevision || manufacturer) {
        this.onDeviceInfo({
          modelName: modelName || deviceInfoModel || undefined,
          serialNumber: serialNumber || undefined,
          firmwareRevision: firmwareRevision || undefined,
          manufacturer: manufacturer || undefined,
        });
        this.onLog({
          level: 'info',
          source: '0x180a',
          hex: '',
          message: [
            manufacturer && `Fab: ${manufacturer}`,
            deviceInfoModel && `Mod: ${deviceInfoModel}`,
            serialNumber && `S/N: ${serialNumber}`,
            firmwareRevision && `FW: ${firmwareRevision}`,
          ]
            .filter(Boolean)
            .join(' · '),
        });
      }
    } catch {
      // Device Information Service es opcional.
    }

    const detectedModel = detectDistoModel(modelName || deviceInfoModel || deviceName);
    this.onDeviceInfo({ detectedModel });
    this.onLog({
      level: 'info',
      source: 'MODELO',
      hex: '',
      message: `Perfil detectado: ${detectedModel.name}${detectedModel.greenLaser ? ' (Láser verde)' : ''}`,
    });

    const distUnitChar = charMap.get(DISTO_CHARS.distanceUnit);
    if (distUnitChar && distUnitChar.properties.read) {
      try {
        const value = await distUnitChar.readValue();
        const code = parseUint16LE(value);
        const label = formatDistanceUnitCode(code);
        this.onDeviceInfo({ distanceUnitCode: code, distanceUnitLabel: label });
        this.onReading({
          type: 'distanceUnit',
          uuid: DISTO_CHARS.distanceUnit,
          rawHex: bytesToHex(value),
          data: { code, label },
        });
      } catch (err) {
        this.onLog({
          level: 'warn',
          source: shortUuid(DISTO_CHARS.distanceUnit),
          hex: '',
          message: `No se pudo leer la unidad de distancia: ${err.message}`,
        });
      }
    }

    const incUnitChar = charMap.get(DISTO_CHARS.inclinationUnit);
    if (incUnitChar && incUnitChar.properties.read) {
      try {
        const value = await incUnitChar.readValue();
        const code = parseUint16LE(value);
        const label = formatInclinationUnitCode(code);
        this.onDeviceInfo({ inclinationUnitCode: code, inclinationUnitLabel: label });
        this.onReading({
          type: 'inclinationUnit',
          uuid: DISTO_CHARS.inclinationUnit,
          rawHex: bytesToHex(value),
          data: { code, label },
        });
      } catch (err) {
        this.onLog({
          level: 'warn',
          source: shortUuid(DISTO_CHARS.inclinationUnit),
          hex: '',
          message: `No se pudo leer la unidad de inclinación: ${err.message}`,
        });
      }
    }

    try {
      const batteryService = await server.getPrimaryService(BATTERY_SERVICE_UUID);
      const batteryChar = await batteryService.getCharacteristic(BATTERY_LEVEL_CHAR_UUID);
      const value = await batteryChar.readValue();
      const batteryLevel = value.getUint8(0);
      this.onDeviceInfo({ batteryLevel });
      this.onLog({
        level: 'info',
        source: '0x2a19',
        hex: bytesToHex(value),
        message: `Batería: ${batteryLevel}%`,
      });
    } catch {
      // El servicio de batería es opcional y puede no estar expuesto.
    }
  }

  _handleCharacteristicValue(uuid, dataView, { fromRead = false } = {}) {
    const rawHex = bytesToHex(dataView);
    const key = UUID_TO_KEY[uuid];
    const source = shortUuid(uuid);

    if (key === 'distance') {
      const parsed = parseDistance(dataView);
      this.onLog({
        level: 'data',
        source,
        hex: rawHex,
        message: parsed ? `Distancia: ${parsed.meters.toFixed(4)} m` : 'Distancia inválida o paquete corto',
      });
      if (parsed) {
        this.onReading({ type: 'distance', uuid, rawHex, data: parsed });
      }
      return;
    }

    if (key === 'inclination') {
      const parsed = parseInclination(dataView);
      this.onLog({
        level: 'data',
        source,
        hex: rawHex,
        message: parsed
          ? `Inclinación: ${parsed.degrees.toFixed(2)}° (${parsed.radians.toFixed(4)} rad)`
          : 'Inclinación inválida o paquete corto',
      });
      if (parsed) {
        this.onReading({ type: 'inclination', uuid, rawHex, data: parsed });
      }
      return;
    }

    if (key === 'direction') {
      const parsed = parseDirection(dataView);
      this.onLog({
        level: 'data',
        source,
        hex: rawHex,
        message: parsed
          ? `Dirección / Azimut: ${parsed.degrees.toFixed(2)}°`
          : 'Dirección inválida o paquete corto',
      });
      if (parsed) {
        this.onReading({ type: 'direction', uuid, rawHex, data: parsed });
      }
      return;
    }

    if (key === 'distanceUnit') {
      const code = parseUint16LE(dataView);
      const label = formatDistanceUnitCode(code);
      this.onLog({ level: 'info', source, hex: rawHex, message: `Unidad distancia: ${label}` });
      this.onReading({ type: 'distanceUnit', uuid, rawHex, data: { code, label } });
      return;
    }

    if (key === 'inclinationUnit') {
      const code = parseUint16LE(dataView);
      const label = formatInclinationUnitCode(code);
      this.onLog({ level: 'info', source, hex: rawHex, message: `Unidad inclinación: ${label}` });
      this.onReading({ type: 'inclinationUnit', uuid, rawHex, data: { code, label } });
      return;
    }

    if (key === 'horizontalIncline' || key === 'verticalIncline') {
      const parsed = parseInclination(dataView);
      const label = key === 'horizontalIncline' ? 'Inclinación horizontal' : 'Inclinación vertical';
      this.onLog({
        level: 'data',
        source,
        hex: rawHex,
        message: parsed ? `${label}: ${parsed.degrees.toFixed(2)}°` : `${label} (sin float32)`,
      });
      this.onReading({ type: key, uuid, rawHex, data: parsed });
      return;
    }

    if (key === 'stateResponse') {
      const text = decodeUtf8(dataView);
      this.onLog({
        level: 'info',
        source,
        hex: rawHex,
        message: `Respuesta estado: ${text || '(binario)'}`,
      });
      this.onReading({ type: 'stateResponse', uuid, rawHex, data: { text } });
      return;
    }

    if (key === 'basicMeasurement') {
      const parsed = parseBasicMeasurement(dataView);
      const parts = [];
      if (parsed.distance) parts.push(`d=${parsed.distance.meters.toFixed(4)}m`);
      if (parsed.inclination) parts.push(`θ=${parsed.inclination.degrees.toFixed(2)}°`);
      if (parsed.direction) parts.push(`az=${parsed.direction.degrees.toFixed(2)}°`);
      if (parsed.distanceUnitCode !== null) parts.push(`uD=${parsed.distanceUnitCode}`);
      if (parsed.flags !== null) parts.push(`flags=${parsed.flags}`);
      if (parsed.sequence !== null) parts.push(`seq=${parsed.sequence}`);
      if (fromRead) parts.push('[READ]');
      const summary = parts.length > 0 ? parts.join(' ') : `${parsed.byteLength} B`;
      this.onLog({
        level: 'data',
        source,
        hex: rawHex,
        message: `Medición básica (010d): ${summary}`,
      });
      this.onReading({ type: 'basicMeasurement', uuid, rawHex, fromRead, data: parsed });
      return;
    }

    if (key === 'p2pMeasurement') {
      const slots = [];
      for (let offset = 0; offset + 4 <= dataView.byteLength && offset <= 24; offset += 4) {
        const val = parseFloat32LE(dataView, offset);
        slots.push(`[${offset}]=${val === null ? '—' : val.toFixed(3)}`);
      }
      this.onLog({
        level: 'data',
        source,
        hex: rawHex,
        message: `P2P (010f, ${dataView.byteLength} B): ${slots.join(' ')}`,
      });
      this.onReading({ type: 'p2pMeasurement', uuid, rawHex, data: { byteLength: dataView.byteLength } });
      return;
    }

    if (key === 'imuQuaternion') {
      const parsed = parseQuaternionTilt(dataView);
      const now = Date.now();
      if (parsed) {
        if (now - this._lastImuLogMs >= 500) {
          this._lastImuLogMs = now;
          this.onLog({
            level: 'data',
            source,
            hex: '',
            message: `IMU Cuaternión: pitch=${parsed.pitchDeg.toFixed(1)}° roll=${parsed.rollDeg.toFixed(1)}°`,
          });
        }
        this.onReading({ type: 'imuTilt', uuid, rawHex, data: parsed });
      } else if (now - this._lastImuLogMs >= 1000) {
        this._lastImuLogMs = now;
        this.onLog({
          level: 'info',
          source,
          hex: rawHex,
          message: `IMU Cuaternión (${dataView.byteLength} B)`,
        });
      }
      return;
    }

    if (key === 'imuAccelRot') {
      const now = Date.now();
      if (now - this._lastAccelLogMs >= 1000) {
        this._lastAccelLogMs = now;
        this.onLog({
          level: 'info',
          source,
          hex: rawHex,
          message: `IMU Aceleración / Giro (${dataView.byteLength} B)`,
        });
      }
      return;
    }

    if (key === 'serialTx' || key === 'serialRx' || key === 'serialCtrl') {
      const text = decodeUtf8(dataView);
      this.onLog({
        level: 'info',
        source,
        hex: rawHex,
        message: `${CHAR_LABELS[uuid]}: ${text || '(binario)'}`,
      });
      if (text) {
        this.onReading({ type: 'stateResponse', uuid, rawHex, data: { text } });
      }
      return;
    }

    this.onLog({
      level: 'info',
      source,
      hex: rawHex,
      message: `${CHAR_LABELS[uuid] || 'Característica desconocida'} (${dataView.byteLength} B)`,
    });
    this.onReading({ type: 'unknown', uuid, rawHex, data: { byteLength: dataView.byteLength } });
  }

  async sendCommand(commandText) {
    if (!this.commandChar) {
      throw new Error('La característica de comandos (3ab10109 / 3ab10120) no está disponible.');
    }
    const clean = String(commandText || '').trim();
    if (!clean) {
      return;
    }
    const payload = textEncoder.encode(`${clean}\r\n`);
    const hex = bytesToHex(new DataView(payload.buffer, payload.byteOffset, payload.byteLength));

    if (this.commandChar.properties.write && typeof this.commandChar.writeValueWithResponse === 'function') {
      await this.commandChar.writeValueWithResponse(payload);
    } else if (
      this.commandChar.properties.writeWithoutResponse &&
      typeof this.commandChar.writeValueWithoutResponse === 'function'
    ) {
      await this.commandChar.writeValueWithoutResponse(payload);
    } else {
      await this.commandChar.writeValue(payload);
    }

    this.onLog({
      level: 'tx',
      source: shortUuid(this.commandChar.uuid),
      hex,
      message: `Comando enviado: "${clean}\\r\\n"`,
    });
  }

  async readCharacteristic(keyOrUuid) {
    const uuid = (DISTO_CHARS[keyOrUuid] || String(keyOrUuid || '')).toLowerCase();
    const ch = this.charMap.get(uuid);
    if (!ch || !ch.properties?.read) {
      return null;
    }
    const val = await ch.readValue();
    this._handleCharacteristicValue(uuid, val, { fromRead: true });
    return val;
  }

  async disconnect() {
    for (const { char, handler } of this.charHandlers.values()) {
      char.removeEventListener('characteristicvaluechanged', handler);
      try {
        if (this.device?.gatt?.connected) {
          await char.stopNotifications();
        }
      } catch {
        // Ignorar errores al detener notificaciones durante el cierre.
      }
    }
    this.charHandlers.clear();
    this.subscribedChars = [];

    if (this.device) {
      this.device.removeEventListener('gattserverdisconnected', this.handleDisconnectBound);
      if (this.device.gatt?.connected) {
        this.device.gatt.disconnect();
      }
    }

    this._cleanupRefs();
    this.onCharacteristics([]);
    this.onDeviceInfo({ hasCommandChar: false, commandChannel: null, protocol: null, detectedModel: null, capabilities: null });
    this.onStatus({ state: 'disconnected', message: 'Desconectado' });
    this.onLog({ level: 'info', source: 'BLE', hex: '', message: 'Conexión cerrada.' });
  }

  _handleDisconnect() {
    for (const { char, handler } of this.charHandlers.values()) {
      char.removeEventListener('characteristicvaluechanged', handler);
    }
    this.charHandlers.clear();
    this.subscribedChars = [];
    if (this.device) {
      this.device.removeEventListener('gattserverdisconnected', this.handleDisconnectBound);
    }
    this._cleanupRefs();
    this.onCharacteristics([]);
    this.onDeviceInfo({ hasCommandChar: false, commandChannel: null, protocol: null, detectedModel: null, capabilities: null });
    this.onStatus({ state: 'disconnected', message: 'Dispositivo desconectado' });
    this.onLog({ level: 'warn', source: 'BLE', hex: '', message: 'El Leica DISTO se ha desconectado.' });
  }

  _cleanupRefs() {
    this.device = null;
    this.lastDevice = null;
    this.server = null;
    this.service = null;
    this.commandChar = null;
    this.charMap = new Map();
  }
}
