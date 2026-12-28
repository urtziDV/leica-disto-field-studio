import { summarizeProject } from './survey-geometry.js';

const STORAGE_KEY = 'disto_field_projects_v1';

function makeId(prefix = 'id') {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}

export function createDefaultProject(mode = 'nave') {
  const isVivienda = mode === 'vivienda';
  return {
    id: makeId('proj'),
    name: isVivienda ? 'Nueva estancia vivienda' : 'Nueva célula robótica / nave',
    mode: isVivienda ? 'vivienda' : 'nave',
    unit: isVivienda ? 'm' : 'mm',
    ceilingHeightM: isVivienda ? 2.6 : 6.0,
    minClearanceThresholdM: isVivienda ? 2.2 : 3.5,
    closed: false,
    segments: [],
    obstacles: [],
    overheads: [],
    openings: [],
    cadImport: null,
    cadToleranceM: 0.02,
    notes: '',
    updatedAt: new Date().toISOString(),
  };
}

export function createDemoProject(mode = 'nave') {
  if (mode === 'vivienda') {
    return {
      id: 'demo_vivienda_salon',
      name: 'Salón-Comedor Vivienda (Demo)',
      mode: 'vivienda',
      unit: 'm',
      ceilingHeightM: 2.65,
      minClearanceThresholdM: 2.2,
      closed: true,
      segments: [
        { id: 's1', lengthM: 6.4, angleDeg: 0, label: 'Pared fachada' },
        { id: 's2', lengthM: 4.25, angleDeg: 90, label: 'Pared este' },
        { id: 's3', lengthM: 3.1, angleDeg: 180, label: 'Pared comedor' },
        { id: 's4', lengthM: 1.15, angleDeg: 270, label: 'Retranqueo' },
        { id: 's5', lengthM: 3.3, angleDeg: 180, label: 'Pared distribuidor' },
        { id: 's6', lengthM: 3.1, angleDeg: 270, label: 'Pared oeste' },
      ],
      obstacles: [
        { id: 'obs1', type: 'Pilar', shape: 'rect', label: 'Pilar estructural', x: 3.1, y: 3.1, widthM: 0.3, depthM: 0.3 },
      ],
      overheads: [
        { id: 'ov1', type: 'Viga / Cercha', label: 'Viga descolgada', x: 3.2, y: 2.1, widthM: 0.35, depthM: 2.8, zClearanceM: 2.38, mode: 'vertical' },
      ],
      openings: [
        { id: 'op1', segmentIndex: 0, type: 'Ventana', label: 'Ventanal terraza', offsetM: 1.4, widthM: 2.4 },
        { id: 'op2', segmentIndex: 0, type: 'Ventana', label: 'Ventana cocina', offsetM: 4.5, widthM: 1.2 },
        { id: 'op3', segmentIndex: 4, type: 'Puerta', label: 'Puerta entrada', offsetM: 1.1, widthM: 0.92 },
      ],
      notes: 'Ejemplo de vivienda con planta en L y viga descolgada.',
      updatedAt: new Date().toISOString(),
    };
  }

  return {
    id: 'demo_nave_paletizado',
    name: 'Célula de Paletizado – Nave Cliente (Demo)',
    mode: 'nave',
    unit: 'mm',
    ceilingHeightM: 6.2,
    minClearanceThresholdM: 3.5,
    closed: true,
    segments: [
      { id: 'n1', lengthM: 11.4, angleDeg: 0, label: 'Muro sur' },
      { id: 'n2', lengthM: 7.8, angleDeg: 91.2, label: 'Muro este' },
      { id: 'n3', lengthM: 11.24, angleDeg: 180.0, label: 'Muro norte' },
      { id: 'n4', lengthM: 7.798, angleDeg: 270.0, label: 'Muro oeste' },
    ],
    obstacles: [
      { id: 'nobs1', type: 'Pilar', shape: 'rect', label: 'Pilar H1', x: 0.6, y: 3.9, widthM: 0.4, depthM: 0.4 },
      { id: 'nobs2', type: 'Pilar', shape: 'rect', label: 'Pilar H2', x: 10.6, y: 3.9, widthM: 0.4, depthM: 0.4 },
      { id: 'nobs3', type: 'Cuadro eléctrico', shape: 'rect', label: 'Cuadro BT', x: 1.4, y: 7.25, widthM: 1.2, depthM: 0.5 },
    ],
    overheads: [
      { id: 'nov1', type: 'Puente grúa', label: 'Viga puente grúa', x: 5.7, y: 6.1, widthM: 10.2, depthM: 0.45, zClearanceM: 4.65, mode: 'inclined' },
      { id: 'nov2', type: 'Bandeja cables', label: 'Bandeja fuerza', x: 3.2, y: 3.8, widthM: 5.2, depthM: 0.4, zClearanceM: 3.85, mode: 'vertical' },
      { id: 'nov3', type: 'Tubería PCI', label: 'Tubería PCI', x: 7.8, y: 2.3, widthM: 3.8, depthM: 0.35, zClearanceM: 3.22, mode: 'inclined' },
    ],
    openings: [
      { id: 'nop1', segmentIndex: 3, type: 'Entrada/Salida línea', label: 'Entrada transportador', offsetM: 2.2, widthM: 1.1 },
      { id: 'nop2', segmentIndex: 0, type: 'Acceso carretilla', label: 'Acceso palets', offsetM: 6.8, widthM: 2.6 },
    ],
    notes: 'Demo de levantamiento de célula robotizada con tubería PCI por debajo del gálibo mínimo (3500 mm).',
    updatedAt: new Date().toISOString(),
  };
}

function csvCell(value) {
  const str = String(value ?? '').replace(/"/g, '""');
  return /[",\n\r]/.test(str) ? `"${str}"` : str;
}

export function buildProjectCsv(project) {
  const summary = summarizeProject(project);
  const unit = project?.unit === 'm' ? 'm' : 'mm';
  const thresholdM = Number(project?.minClearanceThresholdM) || 0;
  const lines = [];

  lines.push(['SECCION', 'PROYECTO', 'MODO', 'UNIDADES', 'AREA_M2', 'PERIMETRO_M', 'ANCHO_M', 'FONDO_M', 'CIERRE_M', 'Z_MIN_M', 'UMBRAL_Z_M'].join(','));
  lines.push(
    [
      'RESUMEN',
      csvCell(project?.name || ''),
      csvCell(project?.mode || 'nave'),
      unit,
      summary.areaM2.toFixed(3),
      summary.perimeterM.toFixed(3),
      summary.boundingBox.widthM.toFixed(3),
      summary.boundingBox.heightM.toFixed(3),
      summary.closingErrorM.toFixed(4),
      summary.minClearanceM === null ? '' : summary.minClearanceM.toFixed(3),
      thresholdM.toFixed(3),
    ].join(',')
  );

  lines.push('');
  lines.push(['SECCION', 'INDICE', 'ETIQUETA', 'LONGITUD_M', 'ANGULO_DEG'].join(','));
  (project?.segments || []).forEach((s, idx) => {
    lines.push(['MURO', idx + 1, csvCell(s.label || `T${idx + 1}`), Number(s.lengthM).toFixed(4), Number(s.angleDeg).toFixed(2)].join(','));
  });

  lines.push('');
  lines.push(['SECCION', 'TIPO', 'FORMA', 'ETIQUETA', 'X_M', 'Y_M', 'ANCHO_M', 'FONDO_M'].join(','));
  (project?.obstacles || []).forEach((o) => {
    lines.push(['OBSTACULO', csvCell(o.type), csvCell(o.shape), csvCell(o.label), Number(o.x).toFixed(3), Number(o.y).toFixed(3), Number(o.widthM).toFixed(3), Number(o.depthM).toFixed(3)].join(','));
  });

  lines.push('');
  lines.push(['SECCION', 'TIPO', 'ETIQUETA', 'X_M', 'Y_M', 'ANCHO_M', 'FONDO_M', 'Z_LIBRE_M', 'ESTADO'].join(','));
  (project?.overheads || []).forEach((ov) => {
    const z = Number(ov.zClearanceM);
    const status = thresholdM > 0 && z < thresholdM ? 'ALERTA' : 'OK';
    lines.push(['AEREO', csvCell(ov.type), csvCell(ov.label), Number(ov.x).toFixed(3), Number(ov.y).toFixed(3), Number(ov.widthM).toFixed(3), Number(ov.depthM).toFixed(3), z.toFixed(3), status].join(','));
  });

  lines.push('');
  lines.push(['SECCION', 'MURO', 'TIPO', 'ETIQUETA', 'OFFSET_M', 'ANCHO_M'].join(','));
  (project?.openings || []).forEach((op) => {
    lines.push(['ACCESO', Number(op.segmentIndex) + 1, csvCell(op.type), csvCell(op.label), Number(op.offsetM).toFixed(3), Number(op.widthM).toFixed(3)].join(','));
  });

  return lines.join('\n');
}

function getStorage() {
  try {
    if (typeof localStorage !== 'undefined') {
      return localStorage;
    }
  } catch {
    return null;
  }
  return null;
}

export function loadProjectList() {
  const storage = getStorage();
  if (!storage) return [];
  try {
    const raw = storage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveProject(project) {
  const storage = getStorage();
  if (!storage || !project?.id) {
    return { ok: false, strippedCad: Boolean(project?.cadImport) };
  }
  const list = loadProjectList();
  const updated = { ...project, updatedAt: new Date().toISOString() };
  const idx = list.findIndex((p) => p.id === updated.id);
  if (idx >= 0) {
    list[idx] = updated;
  } else {
    list.unshift(updated);
  }

  try {
    storage.setItem(STORAGE_KEY, JSON.stringify(list));
    return { ok: true, strippedCad: false };
  } catch {
    // QuotaExceededError: retry without cadImport on current project (keep in-memory untouched)
    try {
      const compactCurrent = list.map((p) =>
        p.id === updated.id ? { ...p, cadImport: null } : p
      );
      storage.setItem(STORAGE_KEY, JSON.stringify(compactCurrent));
      return { ok: true, strippedCad: true };
    } catch {
      // Still full: strip cadImport from all stored projects
      try {
        const compactAll = list.map((p) => ({ ...p, cadImport: null }));
        storage.setItem(STORAGE_KEY, JSON.stringify(compactAll));
        return { ok: true, strippedCad: true };
      } catch {
        return { ok: false, strippedCad: true };
      }
    }
  }
}

export function deleteProject(id) {
  const storage = getStorage();
  if (!storage) return;
  const list = loadProjectList().filter((p) => p.id !== id);
  try {
    storage.setItem(STORAGE_KEY, JSON.stringify(list));
  } catch {
    // Ignore storage write errors during delete
  }
  deleteCadImportFromIdb(id).catch(() => {});
}

// ---------- IndexedDB fallback for large AutoCAD DXF files ----------
const IDB_NAME = 'disto_field_cad_db';
const IDB_STORE = 'cad_plans';
const IDB_VERSION = 1;

function openCadIdb() {
  if (typeof indexedDB === 'undefined') {
    return Promise.resolve(null);
  }
  return new Promise((resolve) => {
    try {
      const req = indexedDB.open(IDB_NAME, IDB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(IDB_STORE)) {
          db.createObjectStore(IDB_STORE);
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

export async function saveCadImportToIdb(projectId, cadImport) {
  if (!projectId || !cadImport) return false;
  const db = await openCadIdb();
  if (!db) return false;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(IDB_STORE, 'readwrite');
      tx.objectStore(IDB_STORE).put(cadImport, projectId);
      tx.oncomplete = () => resolve(true);
      tx.onerror = () => resolve(false);
    } catch {
      resolve(false);
    }
  });
}

export async function loadCadImportFromIdb(projectId) {
  if (!projectId) return null;
  const db = await openCadIdb();
  if (!db) return null;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(IDB_STORE, 'readonly');
      const req = tx.objectStore(IDB_STORE).get(projectId);
      req.onsuccess = () => resolve(req.result || null);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

export async function deleteCadImportFromIdb(projectId) {
  if (!projectId) return false;
  const db = await openCadIdb();
  if (!db) return false;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(IDB_STORE, 'readwrite');
      tx.objectStore(IDB_STORE).delete(projectId);
      tx.oncomplete = () => resolve(true);
      tx.onerror = () => resolve(false);
    } catch {
      resolve(false);
    }
  });
}

export function exportProjectJson(project) {
  return JSON.stringify(project, null, 2);
}

export function parseProjectJson(jsonText) {
  const data = JSON.parse(jsonText);
  if (!data || typeof data !== 'object' || !Array.isArray(data.segments)) {
    throw new Error('El archivo JSON no tiene un formato de proyecto válido.');
  }
  return {
    id: data.id || makeId('proj'),
    name: String(data.name || 'Proyecto importado'),
    mode: data.mode === 'vivienda' ? 'vivienda' : 'nave',
    unit: data.unit === 'm' ? 'm' : 'mm',
    ceilingHeightM: Number.isFinite(Number(data.ceilingHeightM)) ? Number(data.ceilingHeightM) : 6.0,
    minClearanceThresholdM: Number.isFinite(Number(data.minClearanceThresholdM)) ? Number(data.minClearanceThresholdM) : 3.5,
    closed: Boolean(data.closed),
    segments: data.segments,
    obstacles: Array.isArray(data.obstacles) ? data.obstacles : [],
    overheads: Array.isArray(data.overheads) ? data.overheads : [],
    openings: Array.isArray(data.openings) ? data.openings : [],
    cadImport: data.cadImport && Array.isArray(data.cadImport.lines) ? data.cadImport : null,
    cadToleranceM: Number.isFinite(Number(data.cadToleranceM)) ? Number(data.cadToleranceM) : 0.02,
    notes: String(data.notes || ''),
    updatedAt: new Date().toISOString(),
  };
}
