export const LEICA_ERROR_INDEX_URL =
  'https://shop.leica-geosystems.com/es/es-ES/measurement-tools/disto/blog/disto-error-code-index';

export const DISTO_ERROR_CATEGORIES = [
  'Medición',
  'Inclinación',
  'Temperatura',
  'Transferencia',
  'Cálculo',
  'Base / Nivel',
  'Hardware',
];

export const DISTO_ERROR_CODES = [
  {
    code: '156',
    category: 'Inclinación',
    title: 'Inclinación transversal excesiva',
    cause: 'La inclinación lateral (transversal) del instrumento es superior a ±10°.',
    solution: 'Sostén o apoya el DISTO nivelado lateralmente, evitando inclinarlo hacia los lados.',
  },
  {
    code: '160',
    category: 'Inclinación',
    title: 'Ángulo de inclinación principal fuera de rango',
    cause: 'La inclinación principal o el ángulo medido supera el límite permitido (> ±45° según el modo/modelo).',
    solution: 'Realiza la medición manteniendo el ángulo dentro del rango permitido para esa función.',
  },
  {
    code: '162',
    category: 'Inclinación',
    title: 'Error de calibración del inclinómetro',
    cause: 'La calibración no se realizó sobre una superficie horizontal plana o el valor obtenido está fuera de rango.',
    solution: 'Coloca el equipo sobre una superficie completamente plana y horizontal y repite la calibración; si persiste, contacta con soporte Leica.',
  },
  {
    code: '204',
    category: 'Cálculo',
    title: 'Error de cálculo',
    cause: 'Se produjo un fallo en la secuencia de una función matemática (por ejemplo, Pitágoras o áreas).',
    solution: 'Repite las mediciones siguiendo el orden exacto indicado en el manual del usuario.',
  },
  {
    code: '220',
    category: 'Hardware',
    title: 'Error de hardware interno',
    cause: 'Fallo interno detectado por el autodiagnóstico del equipo.',
    solution: 'Reinicia el equipo. Si el mensaje aparece de forma continua, contacta con tu distribuidor o el servicio técnico Leica.',
  },
  {
    code: '240',
    category: 'Transferencia',
    title: 'Error de transferencia de datos',
    cause: 'Interrupción o fallo en la transmisión de datos por Bluetooth.',
    solution: 'Reconecta el DISTO con el portátil o móvil y repite el envío de la medición.',
  },
  {
    code: '252',
    category: 'Temperatura',
    title: 'Temperatura demasiado alta',
    cause: 'El dispositivo supera la temperatura máxima de funcionamiento (> 50 °C).',
    solution: 'Deja enfriar el medidor en un lugar fresco y a la sombra antes de volver a medir.',
  },
  {
    code: '253',
    category: 'Temperatura',
    title: 'Temperatura demasiado baja',
    cause: 'El dispositivo está por debajo de la temperatura mínima de funcionamiento (< 0 °C).',
    solution: 'Deja templar el medidor hasta que vuelva al rango operativo normal.',
  },
  {
    code: '255',
    category: 'Medición',
    title: 'Señal recibida demasiado débil',
    cause: 'La luz láser reflejada es insuficiente, el tiempo de medición es demasiado largo o la distancia está fuera de rango (superficie muy oscura, lejana o con luz solar intensa).',
    solution: 'Cambia la superficie objetivo o coloca una tablilla reflectante / hoja de papel blanco en el punto de medida.',
  },
  {
    code: '256',
    category: 'Medición',
    title: 'Señal recibida demasiado fuerte',
    cause: 'La superficie es excesivamente reflectante (espejo, metal pulido, cristal o lámina retrorreflectante en ángulo recto).',
    solution: 'Apunta a una superficie mate menos reflectante o utiliza la cara de papel blanco de la tablilla de puntería.',
  },
  {
    code: '260',
    category: 'Medición',
    title: 'Haz láser interrumpido',
    cause: 'Un objeto, mano o persona cruzó la trayectoria del láser durante la medición.',
    solution: 'Asegúrate de que no haya obstáculos en la línea de visión del láser y repite el disparo.',
  },
  {
    code: '270',
    category: 'Base / Nivel',
    title: 'Error de comunicación con base inteligente',
    cause: 'Fallo de acoplamiento o comunicación con un adaptador o base inteligente externa.',
    solution: 'Comprueba que el adaptador esté correctamente acoplado y nivelado, y reinicia el dispositivo.',
  },
  {
    code: '301',
    category: 'Base / Nivel',
    title: 'El equipo se movió; nivelación no válida',
    cause: 'El medidor sufrió un movimiento o vibración durante una operación que requería estabilidad.',
    solution: 'Colócalo sobre una superficie firme o trípode, evita tocarlo durante la medición y repite el proceso.',
  },
  {
    code: '302',
    category: 'Base / Nivel',
    title: 'Error de alineación o posicionamiento de base',
    cause: 'Orientación incorrecta o fallo de posición en la base inteligente / adaptador.',
    solution: 'Verifica el posicionamiento de la base o adaptador y reinicia la secuencia de medición.',
  },
  {
    code: '303',
    category: 'Base / Nivel',
    title: 'Límite angular o de rotación superado',
    cause: 'El giro o la inclinación de la base inteligente ha sobrepasado su rango operativo.',
    solution: 'Ajusta la orientación o inclinación dentro de los límites permitidos y vuelve a medir.',
  },
  {
    code: '330',
    category: 'Hardware',
    title: 'Error de procesamiento o módulo externo',
    cause: 'Fallo en el cálculo trigonométrico avanzado o en la comunicación con accesorios (p. ej. DST 360).',
    solution: 'Reinicia el equipo, comprueba la estabilidad de la conexión Bluetooth y vuelve a ejecutar la función.',
  },
  {
    code: '340',
    category: 'Hardware',
    title: 'Error interno de sensor electrónico',
    cause: 'Fallo interno detectado en el sensor de inclinación o el módulo electrónico de medida.',
    solution: 'Apaga y enciende el equipo o restablece los ajustes de fábrica. Si persiste de forma continua, contacta con el servicio técnico Leica.',
  },
];

const ERROR_BY_CODE = new Map(DISTO_ERROR_CODES.map((entry) => [entry.code, entry]));

function normalizeText(value) {
  return String(value ?? '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim();
}

export function lookupDistoError(input) {
  if (input === null || input === undefined) {
    return null;
  }
  const match = String(input).match(/\b(\d{3})\b|@E(\d{3})/i);
  const code = match ? match[1] || match[2] : null;
  if (!code) {
    return null;
  }
  return ERROR_BY_CODE.get(code) ?? null;
}

export function filterDistoErrors(query = '', category = 'all') {
  const normQuery = normalizeText(query);
  const filterByCategory = Boolean(category) && category !== 'all';

  return DISTO_ERROR_CODES.filter((entry) => {
    if (filterByCategory && entry.category !== category) {
      return false;
    }
    if (!normQuery) {
      return true;
    }
    const haystack = normalizeText(
      `${entry.code} ${entry.category} ${entry.title} ${entry.cause} ${entry.solution}`
    );
    return haystack.includes(normQuery);
  });
}

export function extractErrorCodeFromState(stateText) {
  if (!stateText) {
    return null;
  }
  const text = String(stateText).trim();
  const explicitMatch = text.match(/(?:@E|ERR(?:OR)?\s*[:#]?\s*)(\d{3})\b/i);
  if (explicitMatch) {
    return ERROR_BY_CODE.get(explicitMatch[1]) ?? null;
  }
  if (/^\d{3}$/.test(text)) {
    return ERROR_BY_CODE.get(text) ?? null;
  }
  return null;
}
