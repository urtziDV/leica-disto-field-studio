import { DistoBleClient, computeGeometry, parseYetiResponse } from './disto-ble.js';
import { formatBridgePayload, generateAutoCadScript } from './cad-bridge.js';
import {
  DISTO_MODEL_CATALOG,
  parseKeyboardMeasurement,
} from './disto-models.js';
import {
  evaluateLinkHealth,
  evaluateRepeatability,
  evaluateInclinometerSamples,
  evaluateLaserTestResult,
  buildDiagnosticReport,
} from './disto-diagnostics.js';
import {
  DISTO_ERROR_CATEGORIES,
  LEICA_ERROR_INDEX_URL,
  filterDistoErrors,
  extractErrorCodeFromState,
} from './disto-errors.js';
import {
  normalizeAngle,
  closePolygonSegment,
  applyDiagonalToSegments,
  computeOverheadClearance,
  summarizeProject,
} from './survey-geometry.js';
import { generateDxf } from './dxf-exporter.js';
import {
  parseDxf,
  rescaleCadPlan,
  applyMeasurementToCadLine,
  resetCadPlanGeometry,
  summarizeCadPlan,
  buildCadMeasurementsCsv,
} from './dxf-importer.js';
import { generateTechnicalSvg } from './svg-exporter.js';
import {
  createDefaultProject,
  createDemoProject,
  buildProjectCsv,
  loadProjectList,
  saveProject,
  deleteProject,
  saveCadImportToIdb,
  loadCadImportFromIdb,
  deleteCadImportFromIdb,
  exportProjectJson,
  parseProjectJson,
} from './project-store.js';
import { SurveyCanvasView } from './canvas-view.js';
import { SurveyView3D } from './view-3d.js';
import { generateObj3D, generateDxf3D } from './mesh-3d.js';

const COALESCE_WINDOW_MS = 350;
const MAX_LOG_ENTRIES = 250;

function makeId(prefix = 'it') {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
}

const ARM_LABELS = {
  segLength: 'Longitud muro',
  diagLength: 'Diagonal',
  ovX: 'Aéreo X',
  ovY: 'Aéreo Y',
  ovMeasure: 'Aéreo Dist.+Inc.',
  obsX: 'Obstáculo X',
  obsY: 'Obstáculo Y',
  opOffset: 'Acceso offset',
  opWidth: 'Acceso ancho',
};

const els = {
  // Header & BLE
  pillDist: document.getElementById('pillDist'),
  pillInc: document.getElementById('pillInc'),
  pillHoriz: document.getElementById('pillHoriz'),
  pillDirWrap: document.getElementById('pillDirWrap'),
  pillDir: document.getElementById('pillDir'),
  statusBadge: document.getElementById('statusBadge'),
  statusText: document.getElementById('statusText'),
  modelBadge: document.getElementById('modelBadge'),
  deviceMeta: document.getElementById('deviceMeta'),
  unsupportedBanner: document.getElementById('unsupportedBanner'),
  errorBanner: document.getElementById('errorBanner'),
  btnConnect: document.getElementById('btnConnect'),
  btnConnectAll: document.getElementById('btnConnectAll'),
  btnHidMode: document.getElementById('btnHidMode'),
  btnCadBridge: document.getElementById('btnCadBridge'),
  btnDisconnect: document.getElementById('btnDisconnect'),
  btnSimulate: document.getElementById('btnSimulate'),
  hidCaptureBar: document.getElementById('hidCaptureBar'),
  hidForm: document.getElementById('hidForm'),
  hidInput: document.getElementById('hidInput'),
  hidDefaultUnit: document.getElementById('hidDefaultUnit'),
  btnCloseHid: document.getElementById('btnCloseHid'),
  cadBridgeBar: document.getElementById('cadBridgeBar'),
  bridgeStatusText: document.getElementById('bridgeStatusText'),
  bridgeModeSelect: document.getElementById('bridgeModeSelect'),
  bridgeUnitSelect: document.getElementById('bridgeUnitSelect'),
  bridgeDecimalsSelect: document.getElementById('bridgeDecimalsSelect'),
  bridgeSepSelect: document.getElementById('bridgeSepSelect'),
  bridgeOffsetInput: document.getElementById('bridgeOffsetInput'),
  bridgeSuffixSelect: document.getElementById('bridgeSuffixSelect'),
  btnBridgeTest: document.getElementById('btnBridgeTest'),
  btnCloseBridge: document.getElementById('btnCloseBridge'),

  // Main tabs & capture
  mainTabs: Array.from(document.querySelectorAll('.main-tab')),
  tabStudio: document.getElementById('tabStudio'),
  tabBle: document.getElementById('tabBle'),
  tabHelp: document.getElementById('tabHelp'),
  capturePill: document.getElementById('capturePill'),
  captureTargetSelect: document.getElementById('captureTargetSelect'),

  // Project bar
  btnUnitMm: document.getElementById('btnUnitMm'),
  btnUnitM: document.getElementById('btnUnitM'),
  projectNameInput: document.getElementById('projectNameInput'),
  savedProjectsSelect: document.getElementById('savedProjectsSelect'),
  btnNewProject: document.getElementById('btnNewProject'),
  btnLoadDemo: document.getElementById('btnLoadDemo'),
  quickImportDxfInput: document.getElementById('quickImportDxfInput'),
  btnQuickDxf: document.getElementById('btnQuickDxf'),

  // Canvas & Studio KPIs
  surveySvg: document.getElementById('surveySvg'),
  survey3dCanvas: document.getElementById('survey3dCanvas'),
  btnView2d: document.getElementById('btnView2d'),
  btnView3d: document.getElementById('btnView3d'),
  tools2d: document.getElementById('tools2d'),
  tools3d: document.getElementById('tools3d'),
  camPresetBtns: Array.from(document.querySelectorAll('[data-cam-preset]')),
  btn3dFit: document.getElementById('btn3dFit'),
  chk3dWire: document.getElementById('chk3dWire'),
  chk3dClearance: document.getElementById('chk3dClearance'),
  chk3dExtrudeDxf: document.getElementById('chk3dExtrudeDxf'),
  rng3dOpacity: document.getElementById('rng3dOpacity'),
  btnQuickObj: document.getElementById('btnQuickObj'),
  btnQuickDxf3d: document.getElementById('btnQuickDxf3d'),
  btnZoomIn: document.getElementById('btnZoomIn'),
  btnZoomOut: document.getElementById('btnZoomOut'),
  btnFitView: document.getElementById('btnFitView'),
  chkGrid: document.getElementById('chkGrid'),
  chkLabels: document.getElementById('chkLabels'),
  kpiArea: document.getElementById('kpiArea'),
  kpiPerimeter: document.getElementById('kpiPerimeter'),
  kpiBbox: document.getElementById('kpiBbox'),
  kpiClearanceCard: document.getElementById('kpiClearanceCard'),
  kpiZmin: document.getElementById('kpiZmin'),
  kpiClosing: document.getElementById('kpiClosing'),

  // Sub-tabs
  subTabs: Array.from(document.querySelectorAll('.sub-tab')),
  subPanels: {
    perimeter: document.getElementById('subPerimeter'),
    cad: document.getElementById('subCad'),
    overheads: document.getElementById('subOverheads'),
    obstacles: document.getElementById('subObstacles'),
    export: document.getElementById('subExport'),
  },

  // CAD DXF import & live dimensioning
  importDxfInput: document.getElementById('importDxfInput'),
  dxfImportUnitSelect: document.getElementById('dxfImportUnitSelect'),
  cadScaleInfo: document.getElementById('cadScaleInfo'),
  btnLoadSampleDxf: document.getElementById('btnLoadSampleDxf'),
  cadUpdateMode: document.getElementById('cadUpdateMode'),
  cadAnchorSelect: document.getElementById('cadAnchorSelect'),
  cadToleranceInput: document.getElementById('cadToleranceInput'),
  cadSelectedBox: document.getElementById('cadSelectedBox'),
  cadManualMeasureInput: document.getElementById('cadManualMeasureInput'),
  btnCadApplyManual: document.getElementById('btnCadApplyManual'),
  btnCadCalibrateScale: document.getElementById('btnCadCalibrateScale'),
  btnCadClearMeasure: document.getElementById('btnCadClearMeasure'),
  cadProgressText: document.getElementById('cadProgressText'),
  cadFilterSelect: document.getElementById('cadFilterSelect'),
  btnCadResetGeom: document.getElementById('btnCadResetGeom'),
  btnCadExportCsv: document.getElementById('btnCadExportCsv'),
  btnCadRemove: document.getElementById('btnCadRemove'),
  cadLineList: document.getElementById('cadLineList'),

  // Perimeter
  dirBtns: Array.from(document.querySelectorAll('.dir-btn')),
  segAngleInput: document.getElementById('segAngleInput'),
  chkUseHoriz: document.getElementById('chkUseHoriz'),
  chkAutoAddWall: document.getElementById('chkAutoAddWall'),
  segLengthInput: document.getElementById('segLengthInput'),
  segLabelInput: document.getElementById('segLabelInput'),
  btnAddSegment: document.getElementById('btnAddSegment'),
  btnUndoSegment: document.getElementById('btnUndoSegment'),
  btnClosePolygon: document.getElementById('btnClosePolygon'),
  diagVertexSelect: document.getElementById('diagVertexSelect'),
  diagLengthInput: document.getElementById('diagLengthInput'),
  btnApplyDiag: document.getElementById('btnApplyDiag'),
  diagResultMsg: document.getElementById('diagResultMsg'),
  segCount: document.getElementById('segCount'),
  segmentList: document.getElementById('segmentList'),

  // Overheads
  minClearanceInput: document.getElementById('minClearanceInput'),
  ceilingHeightInput: document.getElementById('ceilingHeightInput'),
  ovTypeSelect: document.getElementById('ovTypeSelect'),
  ovLabelInput: document.getElementById('ovLabelInput'),
  ovWidthInput: document.getElementById('ovWidthInput'),
  ovDepthInput: document.getElementById('ovDepthInput'),
  ovXInput: document.getElementById('ovXInput'),
  ovYInput: document.getElementById('ovYInput'),
  ovRefHeightInput: document.getElementById('ovRefHeightInput'),
  ovAzimuthInput: document.getElementById('ovAzimuthInput'),
  ovDistInput: document.getElementById('ovDistInput'),
  ovIncDegInput: document.getElementById('ovIncDegInput'),
  ovPreviewBox: document.getElementById('ovPreviewBox'),
  btnAddOverhead: document.getElementById('btnAddOverhead'),
  ovCount: document.getElementById('ovCount'),
  overheadList: document.getElementById('overheadList'),

  // Obstacles & Openings
  obsTypeSelect: document.getElementById('obsTypeSelect'),
  obsShapeSelect: document.getElementById('obsShapeSelect'),
  obsLabelInput: document.getElementById('obsLabelInput'),
  obsXInput: document.getElementById('obsXInput'),
  obsYInput: document.getElementById('obsYInput'),
  obsWidthInput: document.getElementById('obsWidthInput'),
  obsDepthInput: document.getElementById('obsDepthInput'),
  btnAddObstacle: document.getElementById('btnAddObstacle'),
  obstacleList: document.getElementById('obstacleList'),
  opSegSelect: document.getElementById('opSegSelect'),
  opTypeSelect: document.getElementById('opTypeSelect'),
  opLabelInput: document.getElementById('opLabelInput'),
  opOffsetInput: document.getElementById('opOffsetInput'),
  opWidthInput: document.getElementById('opWidthInput'),
  btnAddOpening: document.getElementById('btnAddOpening'),
  openingList: document.getElementById('openingList'),

  // Export
  dxfUnitSelect: document.getElementById('dxfUnitSelect'),
  chkDxfElevateZ: document.getElementById('chkDxfElevateZ'),
  btnExportDxf: document.getElementById('btnExportDxf'),
  btnExportObj: document.getElementById('btnExportObj'),
  btnExportDxf3d: document.getElementById('btnExportDxf3d'),
  btnExportScr: document.getElementById('btnExportScr'),
  btnExportSvg: document.getElementById('btnExportSvg'),
  btnExportCsv: document.getElementById('btnExportCsv'),
  btnSaveProject: document.getElementById('btnSaveProject'),
  btnExportJson: document.getElementById('btnExportJson'),
  importJsonInput: document.getElementById('importJsonInput'),
  btnDeleteProject: document.getElementById('btnDeleteProject'),
  projectNotesInput: document.getElementById('projectNotesInput'),

  // Arm buttons
  armBtns: Array.from(document.querySelectorAll('.btn-arm')),
  unitLabels: Array.from(document.querySelectorAll('.unit-label')),

  // BLE monitor (Tab 2)
  kpiDistance: document.getElementById('kpiDistance'),
  kpiDistanceSub: document.getElementById('kpiDistanceSub'),
  kpiInclination: document.getElementById('kpiInclination'),
  kpiInclinationSub: document.getElementById('kpiInclinationSub'),
  kpiHorizontal: document.getElementById('kpiHorizontal'),
  kpiVertical: document.getElementById('kpiVertical'),
  historyCount: document.getElementById('historyCount'),
  historyBody: document.getElementById('historyBody'),
  btnCopyCsv: document.getElementById('btnCopyCsv'),
  btnDownloadCsv: document.getElementById('btnDownloadCsv'),
  btnClearHistory: document.getElementById('btnClearHistory'),
  gattBody: document.getElementById('gattBody'),
  cmdButtons: Array.from(document.querySelectorAll('.cmd-btn')),
  cmdForm: document.getElementById('cmdForm'),
  cmdInput: document.getElementById('cmdInput'),
  cmdSend: document.getElementById('cmdSend'),
  cmdChannelInfo: document.getElementById('cmdChannelInfo'),
  btnReadBasic: document.getElementById('btnReadBasic'),
  btnReadImu: document.getElementById('btnReadImu'),
  logCount: document.getElementById('logCount'),
  logList: document.getElementById('logList'),
  btnCopyLog: document.getElementById('btnCopyLog'),
  btnClearLog: document.getElementById('btnClearLog'),

  // Diagnostics & health panel (Tab 2)
  btnReconnectGatt: document.getElementById('btnReconnectGatt'),
  btnCopyDiagReport: document.getElementById('btnCopyDiagReport'),
  btnDownloadDiagReport: document.getElementById('btnDownloadDiagReport'),
  diagLinkCard: document.getElementById('diagLinkCard'),
  diagLinkStatus: document.getElementById('diagLinkStatus'),
  diagLinkDetail: document.getElementById('diagLinkDetail'),
  diagLaserCard: document.getElementById('diagLaserCard'),
  diagLaserStatus: document.getElementById('diagLaserStatus'),
  diagLaserDetail: document.getElementById('diagLaserDetail'),
  btnRunLaserTest: document.getElementById('btnRunLaserTest'),
  diagIncCard: document.getElementById('diagIncCard'),
  diagIncStatus: document.getElementById('diagIncStatus'),
  diagIncDetail: document.getElementById('diagIncDetail'),
  btnToggleIncTest: document.getElementById('btnToggleIncTest'),
  btnCaptureIncAngle: document.getElementById('btnCaptureIncAngle'),
  diagRepCard: document.getElementById('diagRepCard'),
  diagRepStatus: document.getElementById('diagRepStatus'),
  diagRepDetail: document.getElementById('diagRepDetail'),
  btnToggleRepTest: document.getElementById('btnToggleRepTest'),
  btnResetRepTest: document.getElementById('btnResetRepTest'),
  diagErrorCount: document.getElementById('diagErrorCount'),
  diagErrorList: document.getElementById('diagErrorList'),
  btnClearDiagErrors: document.getElementById('btnClearDiagErrors'),

  // Help & Leica errors (Tab 3)
  modelCompatBody: document.getElementById('modelCompatBody'),
  errSearchInput: document.getElementById('errSearchInput'),
  errCategorySelect: document.getElementById('errCategorySelect'),
  errCount: document.getElementById('errCount'),
  errTableBody: document.getElementById('errTableBody'),
  leicaErrorSourceLink: document.getElementById('leicaErrorSourceLink'),
};

const savedOnBoot = loadProjectList();
const state = {
  project: savedOnBoot[0] || createDemoProject('nave'),
  viewMode: '2d',
  view3dHasFitted: false,
  view3dDirty: true,
  selected: null,
  armedTarget: null, // null | keyof ARM_LABELS
  connected: false,
  deviceInfo: {
    name: null,
    modelName: null,
    detectedModel: null,
    serialNumber: null,
    firmwareRevision: null,
    capabilities: null,
    batteryLevel: null,
    distanceUnitLabel: null,
    inclinationUnitLabel: null,
    hasCommandChar: false,
    commandChannel: null,
    protocol: null,
  },
  latestDistance: null,
  latestInclination: null,
  latestDirection: null,
  lastBasicMeasurement: { hex: null, sequence: null },
  lastDispatchedShot: null,
  hidEnabled: false,
  cadBridgeEnabled: false,
  cadBridgeSupported: false,
  history: [],
  logs: [],
  characteristics: [],
  errorHistory: [],
  laserTest: {
    active: false,
    result: evaluateLaserTestResult({}),
    timer: null,
  },
  incTest: {
    active: false,
    samples: [],
    pollTimer: null,
    pollInFlight: false,
    imuZeroCount: 0,
    passiveHint: false,
  },
  repTest: {
    active: false,
    targetCount: 5,
    samples: [],
    autoTimer: null,
    autoStep: 0,
    autoRunning: false,
  },
  pending: null,
  pendingTimer: null,
};

const canvasView = new SurveyCanvasView(els.surveySvg, {
  onSelect: (sel) => {
    state.selected = sel;
    if (sel?.kind === 'cad-line') {
      state.armedTarget = null;
      els.captureTargetSelect.value = 'cad-line';
      syncCaptureUi();
      activateSubTab('cad');
    }
    renderInspectorLists();
    renderCadPanel();
  },
});

const view3d = new SurveyView3D(els.survey3dCanvas, {
  wireframe: false,
  wallOpacity: 0.35,
  showClearancePlane: true,
  extrudeDxfLines: false,
  showFloorGrid: true,
  showLabels: true,
});

function setViewMode(mode) {
  const is3d = mode === '3d';
  state.viewMode = is3d ? '3d' : '2d';
  els.btnView2d.classList.toggle('active', !is3d);
  els.btnView3d.classList.toggle('active', is3d);
  els.tools2d.hidden = is3d;
  els.tools3d.hidden = !is3d;
  els.surveySvg.toggleAttribute('hidden', is3d);
  els.surveySvg.classList.toggle('is-hidden', is3d);
  els.surveySvg.style.display = is3d ? 'none' : '';
  els.survey3dCanvas.hidden = !is3d;
  els.survey3dCanvas.classList.toggle('is-hidden', !is3d);
  els.survey3dCanvas.style.display = is3d ? 'block' : 'none';
  if (is3d) {
    if (state.view3dDirty || !state.view3dHasFitted) {
      const shouldFit = !state.view3dHasFitted;
      state.view3dHasFitted = true;
      state.view3dDirty = false;
      view3d.setProject(state.project, { fit: shouldFit });
    } else {
      view3d.render();
    }
  } else {
    canvasView.render();
  }
}

function activateSubTab(key) {
  for (const b of els.subTabs) b.classList.toggle('active', b.dataset.subTab === key);
  for (const [k, panel] of Object.entries(els.subPanels)) {
    panel.classList.toggle('active', k === key);
  }
}

function unitFactor() {
  return state.project.unit === 'mm' ? 1000 : 1;
}

function toDisplay(meters) {
  const num = Number(meters);
  if (!Number.isFinite(num)) return '';
  return state.project.unit === 'mm' ? String(Math.round(num * 1000)) : num.toFixed(3);
}

function fromDisplay(value) {
  const num = Number(value);
  if (!Number.isFinite(num)) return NaN;
  return num / unitFactor();
}

function fmtDim(meters) {
  const num = Number(meters);
  if (!Number.isFinite(num)) return '—';
  return state.project.unit === 'mm' ? `${Math.round(num * 1000)} mm` : `${num.toFixed(2)} m`;
}

function formatTime(date = new Date()) {
  return date.toLocaleTimeString('es-ES', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  });
}

function showError(message) {
  if (!message) {
    els.errorBanner.hidden = true;
    els.errorBanner.textContent = '';
    return;
  }
  els.errorBanner.textContent = message;
  els.errorBanner.hidden = false;
}

function downloadFile(content, filename, mimeType) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

function slug(text) {
  return String(text || 'proyecto')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '') || 'proyecto';
}

function syncCaptureUi() {
  for (const btn of els.armBtns) {
    btn.classList.toggle('armed', btn.dataset.arm === state.armedTarget);
  }
  // Remove dynamic armed option if present
  const existingDyn = els.captureTargetSelect.querySelector('option[data-dynamic="1"]');
  if (existingDyn) existingDyn.remove();

  if (state.armedTarget) {
    const opt = document.createElement('option');
    opt.value = `arm:${state.armedTarget}`;
    opt.dataset.dynamic = '1';
    opt.textContent = `Campo: ${ARM_LABELS[state.armedTarget]}`;
    els.captureTargetSelect.appendChild(opt);
    els.captureTargetSelect.value = opt.value;
    els.capturePill.classList.add('armed');
  } else {
    els.capturePill.classList.remove('armed');
    if (els.captureTargetSelect.value !== 'cad-line') {
      els.captureTargetSelect.value = els.chkAutoAddWall.checked ? 'wall' : 'readonly';
    }
  }
}

let loggedIdbFallback = false;
function persistCurrentProject() {
  const res = saveProject(state.project);
  if (state.project.cadImport && res?.strippedCad) {
    saveCadImportToIdb(state.project.id, state.project.cadImport).then((saved) => {
      if (saved && !loggedIdbFallback) {
        loggedIdbFallback = true;
        appendLog({
          level: 'info',
          source: 'STORAGE',
          hex: '',
          message: 'Plano DXF grande guardado en IndexedDB (fuera del límite de 5 MB de localStorage).',
        });
      }
    });
  } else if (!state.project.cadImport) {
    deleteCadImportFromIdb(state.project.id).catch(() => {});
  }
  renderSavedProjectsDropdown();
}

async function restoreCadFromIdbIfNeeded(projectId) {
  if (!projectId || state.project.id !== projectId || state.project.cadImport) return;
  const cad = await loadCadImportFromIdb(projectId);
  if (cad && state.project.id === projectId && !state.project.cadImport) {
    state.project.cadImport = cad;
    renderProjectUi({ fit: true });
  }
}

function renderSavedProjectsDropdown() {
  const list = loadProjectList();
  const frag = document.createDocumentFragment();
  const def = document.createElement('option');
  def.value = '';
  def.textContent = list.length ? `Guardados (${list.length})` : 'Sin guardados';
  frag.appendChild(def);
  for (const p of list) {
    const opt = document.createElement('option');
    opt.value = p.id;
    opt.textContent = `${p.name} [${p.unit}]`;
    if (p.id === state.project.id) opt.selected = true;
    frag.appendChild(opt);
  }
  els.savedProjectsSelect.replaceChildren(frag);
}

function renderProjectUi({ fit = false } = {}) {
  const p = state.project;
  els.btnUnitMm.classList.toggle('active', p.unit === 'mm');
  els.btnUnitM.classList.toggle('active', p.unit === 'm');
  els.projectNameInput.value = p.name;
  els.projectNotesInput.value = p.notes || '';
  els.dxfUnitSelect.value = p.unit;

  for (const lbl of els.unitLabels) {
    lbl.textContent = p.unit;
  }

  els.minClearanceInput.value = toDisplay(p.minClearanceThresholdM);
  els.ceilingHeightInput.value = toDisplay(p.ceilingHeightM);
  if (els.cadToleranceInput) {
    els.cadToleranceInput.value = toDisplay(Number.isFinite(Number(p.cadToleranceM)) ? p.cadToleranceM : 0.02);
  }

  const summary = summarizeProject(p);
  els.kpiArea.textContent = `${summary.areaM2.toFixed(2)} m²`;
  els.kpiPerimeter.textContent = fmtDim(summary.perimeterM);
  els.kpiBbox.textContent = `${fmtDim(summary.boundingBox.widthM)} × ${fmtDim(summary.boundingBox.heightM)}`;
  els.kpiClosing.textContent = fmtDim(summary.closingErrorM);

  els.kpiClearanceCard.classList.remove('kpi-alert', 'kpi-ok');
  if (summary.minClearanceM === null) {
    els.kpiZmin.textContent = '—';
  } else {
    const alerts = summary.clearanceViolations.length;
    els.kpiZmin.textContent = `${fmtDim(summary.minClearanceM)}${alerts > 0 ? ` (${alerts}!)` : ' OK'}`;
    els.kpiClearanceCard.classList.add(alerts > 0 ? 'kpi-alert' : 'kpi-ok');
  }

  renderSegmentSelectors();
  renderInspectorLists();
  renderCadPanel();
  updateOverheadPreview();
  renderSavedProjectsDropdown();
  canvasView.setSelected(state.selected);
  canvasView.setProject(p, { fit });
  if (state.viewMode === '3d') {
    state.view3dDirty = false;
    if (fit) state.view3dHasFitted = true;
    view3d.setProject(p, { fit });
  } else {
    state.view3dDirty = true;
    if (fit) state.view3dHasFitted = false;
  }
  updatePreviewVector();
}

function renderSegmentSelectors() {
  const segs = state.project.segments || [];

  // Diagonal vertex selector (interior vertices 1..n-1)
  const diagFrag = document.createDocumentFragment();
  if (segs.length < 2) {
    const o = document.createElement('option');
    o.value = '';
    o.textContent = 'Añade ≥2 tramos';
    diagFrag.appendChild(o);
  } else {
    for (let i = 1; i < segs.length; i += 1) {
      const o = document.createElement('option');
      o.value = String(i);
      o.textContent = `V${i} (T${i} ↔ T${i + 1})`;
      diagFrag.appendChild(o);
    }
  }
  els.diagVertexSelect.replaceChildren(diagFrag);

  // Openings host wall selector
  const opFrag = document.createDocumentFragment();
  if (segs.length === 0) {
    const o = document.createElement('option');
    o.value = '';
    o.textContent = 'Sin muros';
    opFrag.appendChild(o);
  } else {
    segs.forEach((s, idx) => {
      const o = document.createElement('option');
      o.value = String(idx);
      o.textContent = `T${idx + 1}: ${s.label || fmtDim(s.lengthM)}`;
      opFrag.appendChild(o);
    });
  }
  els.opSegSelect.replaceChildren(opFrag);
}

function makeListRow({ title, sub, selected, alert, onClick, onDelete }) {
  const row = document.createElement('div');
  row.className = 'list-row';
  if (selected) row.classList.add('selected');
  if (alert) row.classList.add('row-alert');

  const main = document.createElement('div');
  main.className = 'list-row-main';
  main.style.cursor = 'pointer';
  main.addEventListener('click', onClick);

  const t = document.createElement('div');
  t.className = 'list-row-title';
  t.textContent = title;

  const s = document.createElement('div');
  s.className = 'list-row-sub';
  s.innerHTML = sub;

  main.append(t, s);

  const del = document.createElement('button');
  del.type = 'button';
  del.className = 'del-btn';
  del.title = 'Eliminar';
  del.textContent = '✕';
  del.addEventListener('click', (e) => {
    e.stopPropagation();
    onDelete();
  });

  row.append(main, del);
  return row;
}

function renderInspectorLists() {
  const p = state.project;
  const thresholdM = Number(p.minClearanceThresholdM) || 0;

  // Segments
  els.segCount.textContent = String(p.segments.length);
  if (p.segments.length === 0) {
    els.segmentList.innerHTML = '<div class="list-empty">Añade el primer tramo o pulsa «Simular disparo».</div>';
  } else {
    const frag = document.createDocumentFragment();
    p.segments.forEach((seg, idx) => {
      frag.appendChild(
        makeListRow({
          title: `T${idx + 1}${seg.label ? ` · ${seg.label}` : ''}`,
          sub: `${fmtDim(seg.lengthM)} · ${Number(seg.angleDeg).toFixed(1)}°`,
          selected: state.selected?.kind === 'segment' && state.selected?.id === seg.id,
          alert: false,
          onClick: () => {
            state.selected = { kind: 'segment', id: seg.id };
            canvasView.setSelected(state.selected);
            renderInspectorLists();
          },
          onDelete: () => {
            p.segments.splice(idx, 1);
            p.openings = p.openings.filter((o) => o.segmentIndex < p.segments.length);
            p.closed = false;
            persistCurrentProject();
            renderProjectUi();
          },
        })
      );
    });
    els.segmentList.replaceChildren(frag);
  }

  // Overheads
  els.ovCount.textContent = String(p.overheads.length);
  if (p.overheads.length === 0) {
    els.overheadList.innerHTML = '<div class="list-empty">Sin elementos aéreos registrados.</div>';
  } else {
    const sorted = [...p.overheads].sort((a, b) => a.zClearanceM - b.zClearanceM);
    const frag = document.createDocumentFragment();
    sorted.forEach((ov) => {
      const alert = thresholdM > 0 && ov.zClearanceM < thresholdM;
      frag.appendChild(
        makeListRow({
          title: ov.label || ov.type,
          sub: `Z=${fmtDim(ov.zClearanceM)} · ${alert ? '<span class="badge-alert">ALERTA</span>' : '<span class="badge-ok">OK</span>'} · (${fmtDim(ov.x)}, ${fmtDim(ov.y)})`,
          selected: state.selected?.kind === 'overhead' && state.selected?.id === ov.id,
          alert,
          onClick: () => {
            state.selected = { kind: 'overhead', id: ov.id };
            canvasView.setSelected(state.selected);
            renderInspectorLists();
          },
          onDelete: () => {
            p.overheads = p.overheads.filter((item) => item.id !== ov.id);
            persistCurrentProject();
            renderProjectUi();
          },
        })
      );
    });
    els.overheadList.replaceChildren(frag);
  }

  // Obstacles
  if (p.obstacles.length === 0) {
    els.obstacleList.innerHTML = '<div class="list-empty">Sin obstáculos en suelo.</div>';
  } else {
    const frag = document.createDocumentFragment();
    p.obstacles.forEach((obs) => {
      const dimText =
        obs.shape === 'circle'
          ? `Ø ${fmtDim(obs.widthM)}`
          : `${fmtDim(obs.widthM)} × ${fmtDim(obs.depthM)}`;
      frag.appendChild(
        makeListRow({
          title: obs.label || obs.type,
          sub: `${dimText} · (${fmtDim(obs.x)}, ${fmtDim(obs.y)})`,
          selected: state.selected?.kind === 'obstacle' && state.selected?.id === obs.id,
          alert: false,
          onClick: () => {
            state.selected = { kind: 'obstacle', id: obs.id };
            canvasView.setSelected(state.selected);
            renderInspectorLists();
          },
          onDelete: () => {
            p.obstacles = p.obstacles.filter((item) => item.id !== obs.id);
            persistCurrentProject();
            renderProjectUi();
          },
        })
      );
    });
    els.obstacleList.replaceChildren(frag);
  }

  // Openings
  if (p.openings.length === 0) {
    els.openingList.innerHTML = '<div class="list-empty">Sin accesos ni carpinterías.</div>';
  } else {
    const frag = document.createDocumentFragment();
    p.openings.forEach((op) => {
      frag.appendChild(
        makeListRow({
          title: op.label || op.type,
          sub: `T${Number(op.segmentIndex) + 1} · @${fmtDim(op.offsetM)} · Ancho ${fmtDim(op.widthM)}`,
          selected: state.selected?.kind === 'opening' && state.selected?.id === op.id,
          alert: false,
          onClick: () => {
            state.selected = { kind: 'opening', id: op.id };
            canvasView.setSelected(state.selected);
            renderInspectorLists();
          },
          onDelete: () => {
            p.openings = p.openings.filter((item) => item.id !== op.id);
            persistCurrentProject();
            renderProjectUi();
          },
        })
      );
    });
    els.openingList.replaceChildren(frag);
  }
}

function getOverheadMode() {
  const checked = document.querySelector('input[name="ovMode"]:checked');
  return checked ? checked.value : 'vertical';
}

function computeCurrentOverheadDraft() {
  const mode = getOverheadMode();
  const distanceM = fromDisplay(els.ovDistInput.value);
  const refHeightM = fromDisplay(els.ovRefHeightInput.value || 0);
  const originX = fromDisplay(els.ovXInput.value || 0);
  const originY = fromDisplay(els.ovYInput.value || 0);
  const aimAzimuthDeg = Number(els.ovAzimuthInput.value) || 0;
  const incDeg = Number(els.ovIncDegInput.value) || 0;
  const inclinationRad = (incDeg * Math.PI) / 180;

  if (!Number.isFinite(distanceM) || distanceM <= 0) {
    return null;
  }

  return computeOverheadClearance({
    mode,
    distanceM,
    inclinationRad,
    refHeightM: Number.isFinite(refHeightM) ? refHeightM : 0,
    originX: Number.isFinite(originX) ? originX : 0,
    originY: Number.isFinite(originY) ? originY : 0,
    aimAzimuthDeg,
  });
}

function updateOverheadPreview() {
  els.ovPreviewBox.classList.remove('ok', 'alert');
  try {
    const draft = computeCurrentOverheadDraft();
    if (!draft) {
      els.ovPreviewBox.textContent = 'Z_libre estimada: introduce o dispara una distancia';
      return;
    }
    const thresholdM = Number(state.project.minClearanceThresholdM) || 0;
    const isAlert = thresholdM > 0 && draft.zClearanceM < thresholdM;
    const mode = getOverheadMode();
    const extra = mode === 'inclined' ? ` · ΔXY=${fmtDim(draft.horizontalOffsetM)}` : '';
    els.ovPreviewBox.textContent = `Z_libre = ${fmtDim(draft.zClearanceM)}${extra} ${isAlert ? '· ALERTA GÁLIBO' : '· OK'}`;
    els.ovPreviewBox.classList.add(isAlert ? 'alert' : 'ok');
  } catch (err) {
    els.ovPreviewBox.textContent = err.message;
    els.ovPreviewBox.classList.add('alert');
  }
}

function updatePreviewVector() {
  const lenM = fromDisplay(els.segLengthInput.value);
  const angleDeg = Number(els.segAngleInput.value) || 0;
  if (Number.isFinite(lenM) && lenM > 0) {
    canvasView.setPreview({ lengthM: lenM, angleDeg });
  } else {
    canvasView.setPreview(null);
  }
}

function handleIncomingMeasurement(distanceData, inclinationData, sourceLabel = 'BLE X4-1') {
  const distM = distanceData?.meters;
  if (!Number.isFinite(distM)) return;

  const incRad = inclinationData?.radians;
  const horizM = Number.isFinite(incRad) ? distM * Math.cos(incRad) : distM;
  const usedDistM = els.chkUseHoriz.checked && Number.isFinite(incRad) ? horizM : distM;

  // Optional Windows BLE -> AutoCAD / CADCraft keystroke bridge
  if (state.cadBridgeEnabled && state.cadBridgeSupported) {
    try {
      const payload = formatBridgePayload({
        distanceMeters: distM,
        inclinationRad: Number.isFinite(incRad) ? incRad : null,
        mode: els.bridgeModeSelect.value,
        unit: els.bridgeUnitSelect.value,
        decimals: Number(els.bridgeDecimalsSelect.value),
        decimalSep: els.bridgeSepSelect.value,
        offsetMm: Number(els.bridgeOffsetInput.value) || 0,
        angleDeg: Number(els.segAngleInput.value) || 0,
      });
      sendToCadBridge(payload.text, els.bridgeSuffixSelect.value);
    } catch (err) {
      showError(`Puente CAD: ${err.message}`);
    }
  }

  if (state.armedTarget) {
    const target = state.armedTarget;
    if (target === 'segLength') {
      els.segLengthInput.value = toDisplay(usedDistM);
      updatePreviewVector();
    } else if (target === 'diagLength') {
      els.diagLengthInput.value = toDisplay(usedDistM);
    } else if (target === 'ovX') {
      els.ovXInput.value = toDisplay(usedDistM);
    } else if (target === 'ovY') {
      els.ovYInput.value = toDisplay(usedDistM);
    } else if (target === 'ovMeasure') {
      els.ovDistInput.value = toDisplay(distM);
      if (Number.isFinite(incRad)) {
        els.ovIncDegInput.value = inclinationData.degrees.toFixed(1);
      }
      updateOverheadPreview();
    } else if (target === 'obsX') {
      els.obsXInput.value = toDisplay(usedDistM);
    } else if (target === 'obsY') {
      els.obsYInput.value = toDisplay(usedDistM);
    } else if (target === 'opOffset') {
      els.opOffsetInput.value = toDisplay(usedDistM);
    } else if (target === 'opWidth') {
      els.opWidthInput.value = toDisplay(usedDistM);
    }
    state.armedTarget = null;
    syncCaptureUi();
    return;
  }

  // Imported DXF line live measurement & update
  if (els.captureTargetSelect.value === 'cad-line') {
    const cad = state.project.cadImport;
    if (!cad || state.selected?.kind !== 'cad-line') {
      showError('Haz clic primero en una raya del plano DXF para medirla.');
      return;
    }
    applyCadMeasurement(state.selected.id, usedDistM, inclinationData?.degrees ?? null, sourceLabel);
    return;
  }

  // Default behavior: update wall length, auto-add if enabled
  els.segLengthInput.value = toDisplay(usedDistM);
  if (els.chkAutoAddWall.checked && els.captureTargetSelect.value === 'wall') {
    const angleDeg = normalizeAngle(Number(els.segAngleInput.value) || 0);
    state.project.segments.push({
      id: makeId('seg'),
      lengthM: usedDistM,
      angleDeg,
      label: els.segLabelInput.value.trim(),
    });
    state.project.closed = false;
    els.segLabelInput.value = '';
    persistCurrentProject();
    renderProjectUi({ fit: state.project.segments.length <= 2 });
    appendLog({
      level: 'info',
      source: '2D',
      hex: '',
      message: `Tramo añadido (${sourceLabel}): ${fmtDim(usedDistM)} @ ${angleDeg.toFixed(1)}°`,
    });
  } else {
    updatePreviewVector();
  }
}

// ---------- BLE Monitor (Tab 2) ----------
function updateDeviceMeta() {
  const parts = [];
  const detected = state.deviceInfo.detectedModel;
  if (detected && state.connected) {
    els.modelBadge.textContent = `${detected.name}${detected.greenLaser ? ' · Láser verde' : ''}`;
    els.modelBadge.hidden = false;
  } else {
    els.modelBadge.hidden = true;
  }

  if (state.deviceInfo.modelName) parts.push(state.deviceInfo.modelName);
  else if (state.deviceInfo.name) parts.push(state.deviceInfo.name);
  if (state.deviceInfo.firmwareRevision) parts.push(`FW ${state.deviceInfo.firmwareRevision}`);
  if (Number.isFinite(state.deviceInfo.batteryLevel)) parts.push(`Bat: ${state.deviceInfo.batteryLevel}%`);
  if (state.deviceInfo.distanceUnitLabel) parts.push(`Dist: ${state.deviceInfo.distanceUnitLabel}`);
  if (state.deviceInfo.inclinationUnitLabel) parts.push(`Inc: ${state.deviceInfo.inclinationUnitLabel}`);
  if (detected && detected.hasInclination === false) parts.push('Solo distancia');

  if (parts.length > 0 && state.connected) {
    els.deviceMeta.textContent = parts.join(' · ');
    els.deviceMeta.hidden = false;
  } else {
    els.deviceMeta.hidden = true;
  }
}

function updateCommandControls() {
  const enabled = state.connected && state.deviceInfo.hasCommandChar;
  for (const btn of els.cmdButtons) btn.disabled = !enabled;
  els.cmdInput.disabled = !enabled;
  els.cmdSend.disabled = !enabled;
  if (els.btnReadBasic) els.btnReadBasic.disabled = !state.connected;
  if (els.btnReadImu) els.btnReadImu.disabled = !state.connected;
  if (els.cmdChannelInfo) {
    const protoLabel =
      state.deviceInfo.protocol === 'yeti'
        ? 'Yeti'
        : state.deviceInfo.protocol === 'classic'
        ? 'Clásico'
        : '';
    els.cmdChannelInfo.textContent =
      enabled && state.deviceInfo.commandChannel
        ? `Canal activo: ${state.deviceInfo.commandChannel}${protoLabel ? ` (${protoLabel})` : ''}.`
        : '';
  }
}

function stopIncPolling() {
  if (state.incTest.pollTimer) {
    clearInterval(state.incTest.pollTimer);
    state.incTest.pollTimer = null;
  }
  state.incTest.pollInFlight = false;
}

function stopRepAutoFire() {
  if (state.repTest.autoTimer) {
    clearTimeout(state.repTest.autoTimer);
    state.repTest.autoTimer = null;
  }
  state.repTest.autoRunning = false;
  state.repTest.autoStep = 0;
}

function setStatus({ state: statusState, message }) {
  state.connected = statusState === 'connected';
  if (!state.connected) {
    state.lastBasicMeasurement = { hex: null, sequence: null };
    if (state.incTest.active) {
      stopIncPolling();
    }
    if (state.repTest.autoRunning) {
      stopRepAutoFire();
    }
  }
  els.statusBadge.className = `status-badge status-${statusState}`;
  els.statusText.textContent = message;
  els.btnDisconnect.disabled = !state.connected;
  els.btnConnect.disabled = statusState === 'connecting';
  els.btnConnectAll.disabled = statusState === 'connecting';
  els.btnReconnectGatt.disabled = statusState === 'connecting' || !client.lastDevice;
  updateDeviceMeta();
  updateCommandControls();
  renderDiagnostics();
}

function appendLog({ level = 'info', source = 'APP', hex = '', message = '' }) {
  state.logs.unshift({ time: formatTime(), level, source, hex, message });
  if (state.logs.length > MAX_LOG_ENTRIES) state.logs.length = MAX_LOG_ENTRIES;
  renderLogs();
}

function renderLogs() {
  els.logCount.textContent = String(state.logs.length);
  const hasLogs = state.logs.length > 0;
  els.btnCopyLog.disabled = !hasLogs;
  els.btnClearLog.disabled = !hasLogs;
  if (!hasLogs) {
    els.logList.innerHTML = '<div class="log-empty">Aquí aparecerán las notificaciones, tramas hexadecimales y errores GATT.</div>';
    return;
  }
  const frag = document.createDocumentFragment();
  for (const e of state.logs) {
    const row = document.createElement('div');
    row.className = `log-line log-level-${e.level}`;
    const t = document.createElement('span'); t.className = 'log-time'; t.textContent = e.time;
    const s = document.createElement('span'); s.className = 'log-src'; s.textContent = e.source;
    const m = document.createElement('span'); m.className = 'log-msg'; m.textContent = e.message;
    const h = document.createElement('span'); h.className = 'log-hex'; h.textContent = e.hex ? `[${e.hex}]` : '';
    row.append(t, s, m, h);
    frag.appendChild(row);
  }
  els.logList.replaceChildren(frag);
}

function renderCharacteristics(items) {
  state.characteristics = Array.isArray(items) ? items : [];
  renderDiagnostics();
  if (!items || items.length === 0) {
    els.gattBody.innerHTML = '<tr class="empty-row"><td colspan="4">Conecta un dispositivo para inspeccionar el servicio 3ab10100.</td></tr>';
    return;
  }
  const frag = document.createDocumentFragment();
  for (const item of items) {
    const tr = document.createElement('tr');
    const tdId = document.createElement('td'); tdId.className = 'num'; tdId.style.textAlign = 'left'; tdId.textContent = item.shortId;
    const tdName = document.createElement('td'); tdName.textContent = item.label;
    const tdProps = document.createElement('td');
    for (const [k, l] of [['read', 'READ'], ['notify', 'NOTIFY'], ['indicate', 'INDICATE'], ['write', 'WRITE'], ['writeWithoutResponse', 'WRITE_NR']]) {
      if (item.properties[k]) {
        const b = document.createElement('span'); b.className = 'prop-badge'; b.textContent = l; tdProps.appendChild(b);
      }
    }
    const tdState = document.createElement('td');
    if (item.subscribed) tdState.innerHTML = '<span class="prop-sub-ok">Suscrito</span>';
    else if (item.subscribeError) {
      const sp = document.createElement('span'); sp.className = 'prop-sub-err'; sp.textContent = 'Error'; sp.title = item.subscribeError; tdState.appendChild(sp);
    } else tdState.innerHTML = '<span class="prop-sub-none">—</span>';
    tr.append(tdId, tdName, tdProps, tdState);
    frag.appendChild(tr);
  }
  els.gattBody.replaceChildren(frag);
}

function renderBleKpis() {
  if (state.latestDistance) {
    const d = state.latestDistance;
    els.kpiDistance.innerHTML = `${d.meters.toFixed(4)} <span class="kpi-unit">m</span>`;
    els.kpiDistanceSub.textContent = `${d.millimeters.toFixed(1)} mm · ${d.centimeters.toFixed(2)} cm`;
    els.pillDist.textContent = fmtDim(d.meters);
  }
  if (state.latestInclination) {
    const inc = state.latestInclination;
    els.kpiInclination.innerHTML = `${inc.degrees.toFixed(2)} <span class="kpi-unit">°</span>`;
    const slopeText = inc.slopePercent === null ? '∞ %' : `${inc.slopePercent.toFixed(2)} %`;
    els.kpiInclinationSub.textContent = `${slopeText} · ${inc.radians.toFixed(4)} rad`;
    els.pillInc.textContent = `${inc.degrees.toFixed(1)}°`;
  }
  if (state.latestDistance && state.latestInclination) {
    const geom = computeGeometry(state.latestDistance.meters, state.latestInclination.radians);
    if (geom) {
      els.kpiHorizontal.innerHTML = `${geom.horizontalMeters.toFixed(4)} <span class="kpi-unit">m</span>`;
      const sign = geom.verticalDeltaMeters >= 0 ? '+' : '';
      els.kpiVertical.innerHTML = `${sign}${geom.verticalDeltaMeters.toFixed(4)} <span class="kpi-unit">m</span>`;
      els.pillHoriz.textContent = fmtDim(geom.horizontalMeters);
    }
  } else if (state.latestDistance) {
    els.pillHoriz.textContent = fmtDim(state.latestDistance.meters);
  }
  if (state.latestDirection) {
    els.pillDir.textContent = `${state.latestDirection.degrees.toFixed(1)}°`;
    els.pillDirWrap.hidden = false;
  }
}

function isDuplicateShot(meters) {
  const now = Date.now();
  if (
    state.lastDispatchedShot &&
    now - state.lastDispatchedShot.timestamp < 180 &&
    Math.abs(state.lastDispatchedShot.meters - meters) < 0.0005
  ) {
    return true;
  }
  state.lastDispatchedShot = { meters, timestamp: now };
  return false;
}

function queueHistoryEntry(partial, source) {
  if (!state.pending) {
    state.pending = { timestamp: new Date(), distance: null, inclination: null, source };
  }
  if (partial.distance) state.pending.distance = partial.distance;
  if (partial.inclination) state.pending.inclination = partial.inclination;
  if (source === 'Simulación' || source === 'HID Teclado') state.pending.source = source;
  if (state.pendingTimer) clearTimeout(state.pendingTimer);
  if (state.pending.distance && state.pending.inclination) {
    flushPendingEntry();
    return;
  }
  state.pendingTimer = setTimeout(flushPendingEntry, COALESCE_WINDOW_MS);
}

function flushPendingEntry() {
  if (state.pendingTimer) {
    clearTimeout(state.pendingTimer);
    state.pendingTimer = null;
  }
  if (!state.pending) return;
  const { timestamp, distance, inclination, source } = state.pending;
  state.pending = null;
  if (distance && source !== 'Simulación' && isDuplicateShot(distance.meters)) {
    return;
  }
  const geom = distance && inclination ? computeGeometry(distance.meters, inclination.radians) : null;
  state.history.unshift({
    index: state.history.length + 1,
    time: formatTime(timestamp),
    distanceMeters: distance ? distance.meters : null,
    inclinationDeg: inclination ? inclination.degrees : null,
    slopePercent: inclination ? inclination.slopePercent : null,
    horizontalMeters: geom ? geom.horizontalMeters : null,
    verticalDeltaMeters: geom ? geom.verticalDeltaMeters : null,
    source,
  });
  renderHistory();
  const inDiagnosticTest = state.repTest.active || state.incTest.active || state.laserTest.active;
  if (distance) {
    feedDiagnosticsDistance(distance);
    if (!inDiagnosticTest) {
      handleIncomingMeasurement(distance, inclination, source);
    }
  }
  if (inclination) {
    feedDiagnosticsInclination(inclination);
  }
}

function fmtNum(val, dec) {
  return val === null || val === undefined || !Number.isFinite(val) ? '—' : val.toFixed(dec);
}

function renderHistory() {
  els.historyCount.textContent = String(state.history.length);
  const hasRows = state.history.length > 0;
  els.btnCopyCsv.disabled = !hasRows;
  els.btnDownloadCsv.disabled = !hasRows;
  els.btnClearHistory.disabled = !hasRows;
  if (!hasRows) {
    els.historyBody.innerHTML = '<tr class="empty-row"><td colspan="8">Sin mediciones todavía. Conecta tu DISTO o pulsa «Simular disparo».</td></tr>';
    return;
  }
  const frag = document.createDocumentFragment();
  for (const r of state.history) {
    const tr = document.createElement('tr');
    for (const [text, cls] of [
      [String(r.index), ''],
      [r.time, ''],
      [fmtNum(r.distanceMeters, 4), 'num'],
      [fmtNum(r.inclinationDeg, 2), 'num'],
      [fmtNum(r.slopePercent, 2), 'num'],
      [fmtNum(r.horizontalMeters, 4), 'num'],
      [fmtNum(r.verticalDeltaMeters, 4), 'num'],
      [r.source, ''],
    ]) {
      const td = document.createElement('td');
      if (cls) td.className = cls;
      td.textContent = text;
      tr.appendChild(td);
    }
    frag.appendChild(tr);
  }
  els.historyBody.replaceChildren(frag);
}

function buildBleCsv() {
  const header = ['indice', 'hora', 'distancia_m', 'inclinacion_deg', 'pendiente_pct', 'horizontal_m', 'desnivel_m', 'origen'];
  const rows = [...state.history].reverse().map((r) => [
    r.index,
    r.time,
    r.distanceMeters === null ? '' : r.distanceMeters.toFixed(4),
    r.inclinationDeg === null ? '' : r.inclinationDeg.toFixed(2),
    r.slopePercent === null ? '' : r.slopePercent.toFixed(2),
    r.horizontalMeters === null ? '' : r.horizontalMeters.toFixed(4),
    r.verticalDeltaMeters === null ? '' : r.verticalDeltaMeters.toFixed(4),
    r.source,
  ]);
  return [header, ...rows].map((l) => l.join(',')).join('\n');
}

function simulateMeasurement() {
  const isOverheadArm = state.armedTarget === 'ovMeasure';
  const meters = isOverheadArm ? 3.1 + Math.random() * 2.2 : 1.5 + Math.random() * 6.5;
  const degrees = isOverheadArm && getOverheadMode() === 'inclined' ? 28 + Math.random() * 28 : -3 + Math.random() * 6;
  const radians = (degrees * Math.PI) / 180;
  const slopePercent = Math.tan(radians) * 100;

  const distance = { meters, millimeters: meters * 1000, centimeters: meters * 100 };
  const inclination = { radians, degrees, slopePercent };

  state.latestDistance = distance;
  state.latestInclination = inclination;
  renderBleKpis();
  queueHistoryEntry({ distance, inclination }, 'Simulación');
  appendLog({
    level: 'data',
    source: 'SIM',
    hex: '',
    message: `Simulación: ${meters.toFixed(4)} m · ${degrees.toFixed(2)}° (${slopePercent.toFixed(2)}%)`,
  });
}

const client = new DistoBleClient({
  onStatus: setStatus,
  onLog: appendLog,
  onDeviceInfo: (patch) => {
    Object.assign(state.deviceInfo, patch);
    if (patch.detectedModel && patch.detectedModel.hasInclination === false) {
      els.chkUseHoriz.checked = false;
    }
    updateDeviceMeta();
    updateCommandControls();
    renderDiagnostics();
  },
  onCharacteristics: renderCharacteristics,
  onReading: ({ type, data, rawHex, fromRead = false }) => {
    const label = state.deviceInfo.detectedModel?.id && state.deviceInfo.detectedModel.id !== 'GENERIC'
      ? `BLE ${state.deviceInfo.detectedModel.id}`
      : 'BLE DISTO';
    if (type === 'distance') {
      state.latestDistance = data;
      renderBleKpis();
      queueHistoryEntry({ distance: data }, label);
    } else if (type === 'inclination') {
      state.latestInclination = data;
      renderBleKpis();
      queueHistoryEntry({ inclination: data }, label);
    } else if (type === 'direction') {
      state.latestDirection = data;
      renderBleKpis();
    } else if (type === 'horizontalIncline' || type === 'verticalIncline') {
      if (data && Number.isFinite(data.degrees)) {
        state.latestInclination = data;
        renderBleKpis();
        feedDiagnosticsInclination(data);
      }
    } else if (type === 'imuTilt') {
      state.incTest.imuZeroCount = 0;
      state.incTest.passiveHint = false;
      const inclination = {
        radians: data.tiltRad,
        degrees: data.tiltDeg,
        slopePercent: Math.abs(Math.cos(data.tiltRad)) < 1e-6 ? null : Math.tan(data.tiltRad) * 100,
        hex: data.hex,
      };
      state.latestInclination = inclination;
      renderBleKpis();
      feedDiagnosticsInclination(inclination);
    } else if (type === 'basicMeasurement') {
      if (fromRead && rawHex && state.lastBasicMeasurement.hex === rawHex) {
        appendLog({
          level: 'info',
          source: '0x010d',
          hex: '',
          message: `0x010d sin cambio (valor anterior en caché, seq=${data.sequence ?? '—'}).`,
        });
        return;
      }
      if (rawHex && (data.distance || data.inclination || data.sequence !== null)) {
        state.lastBasicMeasurement = { hex: rawHex, sequence: data.sequence };
      }
      if (data.distance) state.latestDistance = data.distance;
      if (data.inclination) state.latestInclination = data.inclination;
      if (data.direction) state.latestDirection = data.direction;
      if (data.distance || data.inclination || data.direction) {
        renderBleKpis();
      }
      if (data.distance || data.inclination) {
        queueHistoryEntry(
          { distance: data.distance || undefined, inclination: data.inclination || undefined },
          label
        );
      }
    } else if (type === 'distanceUnit') {
      state.deviceInfo.distanceUnitLabel = data.label;
      updateDeviceMeta();
    } else if (type === 'inclinationUnit') {
      state.deviceInfo.inclinationUnitLabel = data.label;
      updateDeviceMeta();
    } else if (type === 'stateResponse') {
      const errInfo = extractErrorCodeFromState(data?.text);
      if (errInfo) {
        const alertMsg = `Código Leica ${errInfo.code} — ${errInfo.title}: ${errInfo.solution}`;
        showError(alertMsg);
        appendLog({ level: 'error', source: `E${errInfo.code}`, hex: '', message: alertMsg });
        state.errorHistory.unshift({
          time: formatTime(),
          code: errInfo.code,
          title: errInfo.title,
          cause: errInfo.cause,
          solution: errInfo.solution,
        });
        if (state.laserTest.active) {
          finishLaserTest(evaluateLaserTestResult({ errorEntry: errInfo }));
        }
        renderDiagnostics();
      }
      const yeti = parseYetiResponse(data?.text);
      if (yeti.kind === 'version' && yeti.version) {
        state.deviceInfo.firmwareRevision = yeti.version;
        updateDeviceMeta();
        renderDiagnostics();
      }
    }
  },
});

if (!client.isSupported()) {
  els.unsupportedBanner.hidden = false;
  els.btnConnect.disabled = true;
  els.btnConnectAll.disabled = true;
}

async function handleConnect(acceptAll) {
  showError('');
  try {
    await client.connect({ acceptAll });
  } catch (err) {
    if (err?.name === 'NotFoundError') {
      appendLog({ level: 'info', source: 'BLE', hex: '', message: 'Selección cancelada por el usuario.' });
      return;
    }
    const msg = err?.message || String(err);
    showError(`Error de conexión BLE: ${msg}`);
    appendLog({ level: 'error', source: 'BLE', hex: '', message: msg });
  }
}

// ---------- Wire Events ----------
els.btnConnect.addEventListener('click', () => handleConnect(false));
els.btnConnectAll.addEventListener('click', () => handleConnect(true));
els.btnDisconnect.addEventListener('click', async () => {
  showError('');
  await client.disconnect();
});
els.btnSimulate.addEventListener('click', simulateMeasurement);

// HID Keyboard mode
function setHidMode(enabled) {
  state.hidEnabled = Boolean(enabled);
  els.hidCaptureBar.hidden = !state.hidEnabled;
  els.btnHidMode.classList.toggle('is-active', state.hidEnabled);
  els.btnHidMode.setAttribute('aria-pressed', String(state.hidEnabled));
  if (state.hidEnabled) {
    els.hidDefaultUnit.value = state.project.unit || 'm';
    els.hidInput.focus();
  }
}

function submitHidValue(rawValue) {
  const parsed = parseKeyboardMeasurement(rawValue, {
    defaultUnit: els.hidDefaultUnit.value || 'm',
  });
  if (!parsed) {
    showError(`No se pudo interpretar "${rawValue}" como medición. Ejemplos: 3.452, 3452 mm, 4.200 15.0°`);
    return;
  }
  showError('');
  if (parsed.distance) state.latestDistance = parsed.distance;
  if (parsed.inclination) state.latestInclination = parsed.inclination;
  renderBleKpis();
  queueHistoryEntry(
    { distance: parsed.distance || undefined, inclination: parsed.inclination || undefined },
    'HID Teclado'
  );
  appendLog({
    level: 'data',
    source: 'HID',
    hex: '',
    message: `Teclado HID: "${parsed.raw}" → ${parsed.distance ? `${parsed.distance.meters.toFixed(4)} m` : ''}${parsed.inclination ? ` ${parsed.inclination.degrees.toFixed(2)}°` : ''}`.trim(),
  });
  els.hidInput.value = '';
  els.hidInput.focus();
}

els.btnHidMode.addEventListener('click', () => setHidMode(!state.hidEnabled));
els.btnCloseHid.addEventListener('click', () => setHidMode(false));
els.hidForm.addEventListener('submit', (event) => {
  event.preventDefault();
  if (els.hidInput.value.trim()) {
    submitHidValue(els.hidInput.value);
  }
});
els.hidInput.addEventListener('keydown', (event) => {
  if (event.key === 'Tab' && els.hidInput.value.trim()) {
    event.preventDefault();
    submitHidValue(els.hidInput.value);
  }
});

// Windows BLE -> AutoCAD / CADCraft keystroke bridge
async function probeCadBridgeStatus() {
  try {
    const res = await fetch('/api/bridge-status', { cache: 'no-store' });
    if (!res.ok) throw new Error('offline');
    const data = await res.json();
    state.cadBridgeSupported = Boolean(data?.supported);
    els.bridgeStatusText.textContent = state.cadBridgeSupported
      ? 'Puente Windows listo — haz clic en AutoCAD o CADCraft'
      : `Solo soportado en Windows (${data?.platform || 'desconocido'})`;
  } catch {
    state.cadBridgeSupported = false;
    els.bridgeStatusText.textContent = 'Solo disponible ejecutando server.js en Windows';
  }
}

async function sendToCadBridge(text, suffix = 'enter') {
  try {
    const res = await fetch('/api/type-cad', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text, suffix }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data.ok) {
      throw new Error(data.error || `HTTP ${res.status}`);
    }
    appendLog({
      level: 'tx',
      source: 'CAD',
      hex: '',
      message: `Puente CAD → "${text}" (${suffix})`,
    });
  } catch (err) {
    showError(`Error en Puente CAD: ${err.message}`);
    appendLog({ level: 'error', source: 'CAD', hex: '', message: err.message });
  }
}

function setCadBridgeMode(enabled) {
  state.cadBridgeEnabled = Boolean(enabled);
  els.cadBridgeBar.hidden = !state.cadBridgeEnabled;
  els.btnCadBridge.classList.toggle('is-active', state.cadBridgeEnabled);
  els.btnCadBridge.setAttribute('aria-pressed', String(state.cadBridgeEnabled));
  if (state.cadBridgeEnabled) {
    els.bridgeUnitSelect.value = state.project.unit || 'mm';
    els.bridgeDecimalsSelect.value = state.project.unit === 'm' ? '3' : '1';
    probeCadBridgeStatus();
  }
}

els.btnCadBridge.addEventListener('click', () => setCadBridgeMode(!state.cadBridgeEnabled));
els.btnCloseBridge.addEventListener('click', () => setCadBridgeMode(false));

els.btnBridgeTest.addEventListener('click', () => {
  if (!state.cadBridgeSupported) {
    showError('El Puente CAD solo está disponible ejecutando server.js en Windows.');
    return;
  }
  els.btnBridgeTest.disabled = true;
  let count = 3;
  els.btnBridgeTest.textContent = `Enviando en ${count}…`;
  const timer = setInterval(async () => {
    count -= 1;
    if (count > 0) {
      els.btnBridgeTest.textContent = `Enviando en ${count}…`;
      return;
    }
    clearInterval(timer);
    els.btnBridgeTest.textContent = 'Probar en 3 s';
    els.btnBridgeTest.disabled = false;
    const sample = els.bridgeUnitSelect.value === 'm' ? '1.235' : '1234.5';
    await sendToCadBridge(sample, els.bridgeSuffixSelect.value);
  }, 1000);
});

// Main tabs
const mainTabPanels = {
  studio: els.tabStudio,
  ble: els.tabBle,
  help: els.tabHelp,
};

for (const tab of els.mainTabs) {
  tab.addEventListener('click', () => {
    const activeKey = tab.dataset.mainTab;
    for (const t of els.mainTabs) t.classList.toggle('active', t === tab);
    for (const [key, panel] of Object.entries(mainTabPanels)) {
      panel.classList.toggle('active', key === activeKey);
    }
    if (activeKey === 'studio') {
      if (state.viewMode === '3d') view3d.render();
      else canvasView.render();
    }
  });
}

// Sub-tabs
for (const st of els.subTabs) {
  st.addEventListener('click', () => {
    for (const b of els.subTabs) b.classList.toggle('active', b === st);
    for (const [k, panel] of Object.entries(els.subPanels)) {
      panel.classList.toggle('active', k === st.dataset.subTab);
    }
  });
}

// Capture target & arm buttons
els.captureTargetSelect.addEventListener('change', () => {
  const val = els.captureTargetSelect.value;
  if (val === 'wall') {
    state.armedTarget = null;
    els.chkAutoAddWall.checked = true;
  } else if (val === 'readonly') {
    state.armedTarget = null;
    els.chkAutoAddWall.checked = false;
  }
  syncCaptureUi();
});

for (const btn of els.armBtns) {
  btn.addEventListener('click', () => {
    const key = btn.dataset.arm;
    state.armedTarget = state.armedTarget === key ? null : key;
    syncCaptureUi();
  });
}

// Project bar
const DRAFT_DIMENSION_INPUTS = [
  els.segLengthInput,
  els.diagLengthInput,
  els.ovWidthInput,
  els.ovDepthInput,
  els.ovXInput,
  els.ovYInput,
  els.ovRefHeightInput,
  els.ovDistInput,
  els.obsXInput,
  els.obsYInput,
  els.obsWidthInput,
  els.obsDepthInput,
  els.opOffsetInput,
  els.opWidthInput,
];

function switchUnit(targetUnit) {
  if (state.project.unit === targetUnit) return;
  const factor = targetUnit === 'mm' ? 1000 : 1 / 1000;
  for (const input of DRAFT_DIMENSION_INPUTS) {
    const raw = input.value.trim();
    if (!raw) continue;
    const num = Number(raw);
    if (!Number.isFinite(num)) continue;
    input.value = targetUnit === 'mm' ? String(Math.round(num * factor)) : (num * factor).toFixed(3);
  }
  state.project.unit = targetUnit;
  els.hidDefaultUnit.value = targetUnit;
  persistCurrentProject();
  renderProjectUi();
  renderBleKpis();
}

els.btnUnitMm.addEventListener('click', () => switchUnit('mm'));
els.btnUnitM.addEventListener('click', () => switchUnit('m'));

els.projectNameInput.addEventListener('input', () => {
  state.project.name = els.projectNameInput.value;
  persistCurrentProject();
});

els.projectNotesInput.addEventListener('input', () => {
  state.project.notes = els.projectNotesInput.value;
  persistCurrentProject();
});

els.savedProjectsSelect.addEventListener('change', () => {
  const id = els.savedProjectsSelect.value;
  if (!id) return;
  const found = loadProjectList().find((p) => p.id === id);
  if (found) {
    state.project = found;
    state.selected = null;
    renderProjectUi({ fit: true });
    restoreCadFromIdbIfNeeded(found.id);
  }
});

els.btnNewProject.addEventListener('click', () => {
  const unit = state.project.unit === 'm' ? 'm' : 'mm';
  const next = createDefaultProject(unit === 'm' ? 'vivienda' : 'nave');
  next.name = 'Nuevo plano';
  next.unit = unit;
  state.project = next;
  state.selected = null;
  renderProjectUi({ fit: true });
});

els.btnLoadDemo.addEventListener('click', () => {
  state.project = createDemoProject(state.project.unit === 'm' ? 'vivienda' : 'nave');
  state.selected = null;
  persistCurrentProject();
  renderProjectUi({ fit: true });
});

// Canvas controls
els.btnView2d.addEventListener('click', () => setViewMode('2d'));
els.btnView3d.addEventListener('click', () => setViewMode('3d'));
els.btnZoomIn.addEventListener('click', () => canvasView.zoom(1.2));
els.btnZoomOut.addEventListener('click', () => canvasView.zoom(1 / 1.2));
els.btnFitView.addEventListener('click', () => canvasView.fitToView());
els.chkGrid.addEventListener('change', () => canvasView.setOptions({ showGrid: els.chkGrid.checked }));
els.chkLabels.addEventListener('change', () => {
  canvasView.setOptions({ showLabels: els.chkLabels.checked });
  view3d.setOptions({ showLabels: els.chkLabels.checked });
});

for (const btn of els.camPresetBtns) {
  btn.addEventListener('click', () => view3d.setPreset(btn.dataset.camPreset));
}
els.btn3dFit.addEventListener('click', () => view3d.fitToScene());
els.chk3dWire.addEventListener('change', () => view3d.setOptions({ wireframe: els.chk3dWire.checked }));
els.chk3dClearance.addEventListener('change', () => view3d.setOptions({ showClearancePlane: els.chk3dClearance.checked }));
els.chk3dExtrudeDxf.addEventListener('change', () => view3d.setOptions({ extrudeDxfLines: els.chk3dExtrudeDxf.checked }));
els.rng3dOpacity.addEventListener('input', () => view3d.setOptions({ wallOpacity: Number(els.rng3dOpacity.value) || 0.35 }));
window.addEventListener('resize', () => {
  if (state.viewMode === '3d') view3d.render();
});

// Direction pad
for (const btn of els.dirBtns) {
  btn.addEventListener('click', () => {
    for (const b of els.dirBtns) b.classList.toggle('active', b === btn);
    els.segAngleInput.value = btn.dataset.angle;
    updatePreviewVector();
  });
}

els.segAngleInput.addEventListener('input', () => {
  const deg = normalizeAngle(Number(els.segAngleInput.value) || 0);
  for (const b of els.dirBtns) {
    b.classList.toggle('active', Math.abs(Number(b.dataset.angle) - deg) < 0.01);
  }
  updatePreviewVector();
});

els.segLengthInput.addEventListener('input', updatePreviewVector);
els.chkAutoAddWall.addEventListener('change', syncCaptureUi);

// Add / undo / close segments
els.btnAddSegment.addEventListener('click', () => {
  showError('');
  const lengthM = fromDisplay(els.segLengthInput.value);
  const angleDeg = normalizeAngle(Number(els.segAngleInput.value) || 0);
  if (!Number.isFinite(lengthM) || lengthM <= 0) {
    showError('Introduce una longitud de tramo mayor que cero.');
    return;
  }
  state.project.segments.push({
    id: makeId('seg'),
    lengthM,
    angleDeg,
    label: els.segLabelInput.value.trim(),
  });
  state.project.closed = false;
  els.segLengthInput.value = '';
  els.segLabelInput.value = '';
  persistCurrentProject();
  renderProjectUi({ fit: state.project.segments.length <= 2 });
});

els.btnUndoSegment.addEventListener('click', () => {
  if (state.project.segments.length === 0) return;
  state.project.segments.pop();
  state.project.openings = state.project.openings.filter((o) => o.segmentIndex < state.project.segments.length);
  state.project.closed = false;
  persistCurrentProject();
  renderProjectUi();
});

els.btnClosePolygon.addEventListener('click', () => {
  const summary = summarizeProject(state.project);
  const closing = closePolygonSegment(summary.vertices);
  if (!closing) {
    state.project.closed = state.project.segments.length >= 3;
    renderProjectUi();
    return;
  }
  state.project.segments.push({
    id: makeId('seg'),
    lengthM: closing.lengthM,
    angleDeg: closing.angleDeg,
    label: 'Cierre',
  });
  state.project.closed = true;
  persistCurrentProject();
  renderProjectUi({ fit: true });
});

// Diagonal triangulation
els.btnApplyDiag.addEventListener('click', () => {
  els.diagResultMsg.className = 'inline-feedback';
  const vertexIndex = Number(els.diagVertexSelect.value);
  const diagM = fromDisplay(els.diagLengthInput.value);
  try {
    const res = applyDiagonalToSegments(state.project.segments, vertexIndex, diagM);
    state.project.segments = res.segments;
    els.diagResultMsg.textContent = `Ángulo V${vertexIndex} = ${res.interiorAngleDeg.toFixed(2)}°`;
    persistCurrentProject();
    renderProjectUi({ fit: true });
  } catch (err) {
    els.diagResultMsg.textContent = err.message;
    els.diagResultMsg.classList.add('err');
  }
});

// Overheads
els.minClearanceInput.addEventListener('change', () => {
  const v = fromDisplay(els.minClearanceInput.value);
  if (Number.isFinite(v) && v >= 0) {
    state.project.minClearanceThresholdM = v;
    persistCurrentProject();
    renderProjectUi();
  }
});

els.ceilingHeightInput.addEventListener('change', () => {
  const v = fromDisplay(els.ceilingHeightInput.value);
  if (Number.isFinite(v) && v >= 0) {
    state.project.ceilingHeightM = v;
    persistCurrentProject();
    renderProjectUi();
  }
});

for (const radio of document.querySelectorAll('input[name="ovMode"]')) {
  radio.addEventListener('change', () => {
    if (radio.value === 'vertical' && radio.checked) {
      els.ovIncDegInput.value = '90';
    }
    updateOverheadPreview();
  });
}

for (const inp of [els.ovRefHeightInput, els.ovDistInput, els.ovIncDegInput, els.ovAzimuthInput, els.ovXInput, els.ovYInput]) {
  inp.addEventListener('input', updateOverheadPreview);
}

els.btnAddOverhead.addEventListener('click', () => {
  showError('');
  try {
    const draft = computeCurrentOverheadDraft();
    if (!draft) {
      showError('Introduce o dispara la distancia láser del elemento aéreo.');
      return;
    }
    const widthM = fromDisplay(els.ovWidthInput.value);
    const depthM = fromDisplay(els.ovDepthInput.value);
    state.project.overheads.push({
      id: makeId('ov'),
      type: els.ovTypeSelect.value,
      label: els.ovLabelInput.value.trim() || els.ovTypeSelect.value,
      x: draft.x,
      y: draft.y,
      widthM: Number.isFinite(widthM) && widthM > 0 ? widthM : 1.0,
      depthM: Number.isFinite(depthM) && depthM > 0 ? depthM : 0.4,
      zClearanceM: draft.zClearanceM,
      mode: getOverheadMode(),
    });
    els.ovLabelInput.value = '';
    els.ovDistInput.value = '';
    persistCurrentProject();
    renderProjectUi();
  } catch (err) {
    showError(err.message);
  }
});

// Obstacles
els.btnAddObstacle.addEventListener('click', () => {
  showError('');
  const x = fromDisplay(els.obsXInput.value);
  const y = fromDisplay(els.obsYInput.value);
  const widthM = fromDisplay(els.obsWidthInput.value);
  const depthM = fromDisplay(els.obsDepthInput.value);
  if (!Number.isFinite(x) || !Number.isFinite(y) || !Number.isFinite(widthM) || widthM <= 0) {
    showError('Revisa las coordenadas y dimensiones del obstáculo.');
    return;
  }
  state.project.obstacles.push({
    id: makeId('obs'),
    type: els.obsTypeSelect.value,
    shape: els.obsShapeSelect.value,
    label: els.obsLabelInput.value.trim() || els.obsTypeSelect.value,
    x,
    y,
    widthM,
    depthM: Number.isFinite(depthM) && depthM > 0 ? depthM : widthM,
  });
  els.obsLabelInput.value = '';
  persistCurrentProject();
  renderProjectUi();
});

// Openings
els.btnAddOpening.addEventListener('click', () => {
  showError('');
  const segIdx = Number(els.opSegSelect.value);
  const offsetM = fromDisplay(els.opOffsetInput.value);
  const widthM = fromDisplay(els.opWidthInput.value);
  if (!Number.isInteger(segIdx) || segIdx < 0 || segIdx >= state.project.segments.length) {
    showError('Añade primero al menos un muro antes de insertar un acceso.');
    return;
  }
  if (!Number.isFinite(widthM) || widthM <= 0) {
    showError('Introduce un ancho de acceso válido.');
    return;
  }
  state.project.openings.push({
    id: makeId('op'),
    segmentIndex: segIdx,
    type: els.opTypeSelect.value,
    label: els.opLabelInput.value.trim() || els.opTypeSelect.value,
    offsetM: Number.isFinite(offsetM) && offsetM >= 0 ? offsetM : 0,
    widthM,
  });
  els.opLabelInput.value = '';
  persistCurrentProject();
  renderProjectUi();
});

// Exporters
function doExportDxf() {
  const unit = els.dxfUnitSelect.value;
  const elevateOverheadZ = els.chkDxfElevateZ.checked;
  const dxfText = generateDxf(state.project, { unit, elevateOverheadZ });
  downloadFile(dxfText, `${slug(state.project.name)}-${unit}.dxf`, 'application/dxf;charset=ascii');
  appendLog({ level: 'info', source: 'DXF', hex: '', message: `DXF R12 exportado en ${unit} (Z 3D: ${elevateOverheadZ ? 'sí' : 'no'}).` });
}

function doExportObj() {
  const unit = els.dxfUnitSelect.value;
  const extrudeDxfLines = Boolean(els.chk3dExtrudeDxf?.checked);
  const objText = generateObj3D(state.project, { unit, extrudeDxfLines });
  downloadFile(objText, `${slug(state.project.name)}-${unit}.obj`, 'text/plain;charset=utf-8');
  appendLog({ level: 'info', source: '3D', hex: '', message: `Malla 3D .OBJ exportada en ${unit} (extruir DXF: ${extrudeDxfLines ? 'sí' : 'no'}).` });
}

function doExportDxf3d() {
  const unit = els.dxfUnitSelect.value;
  const extrudeDxfLines = Boolean(els.chk3dExtrudeDxf?.checked);
  const dxfText = generateDxf3D(state.project, { unit, extrudeDxfLines });
  downloadFile(dxfText, `${slug(state.project.name)}-3d-${unit}.dxf`, 'application/dxf;charset=ascii');
  appendLog({ level: 'info', source: '3D', hex: '', message: `DXF 3D (3DFACE) exportado en ${unit} (extruir DXF: ${extrudeDxfLines ? 'sí' : 'no'}).` });
}

els.btnQuickDxf.addEventListener('click', doExportDxf);
els.btnExportDxf.addEventListener('click', doExportDxf);
els.btnQuickObj.addEventListener('click', doExportObj);
els.btnExportObj.addEventListener('click', doExportObj);
els.btnQuickDxf3d.addEventListener('click', doExportDxf3d);
els.btnExportDxf3d.addEventListener('click', doExportDxf3d);

els.btnExportScr.addEventListener('click', () => {
  const scrText = generateAutoCadScript(state.project, { unit: els.dxfUnitSelect.value });
  downloadFile(scrText, `${slug(state.project.name)}.scr`, 'text/plain;charset=utf-8');
});

els.btnExportSvg.addEventListener('click', () => {
  const svgText = generateTechnicalSvg(state.project);
  downloadFile(svgText, `${slug(state.project.name)}.svg`, 'image/svg+xml;charset=utf-8');
});

els.btnExportCsv.addEventListener('click', () => {
  const csvText = buildProjectCsv(state.project);
  downloadFile(csvText, `${slug(state.project.name)}-resumen.csv`, 'text/csv;charset=utf-8');
});

els.btnSaveProject.addEventListener('click', () => {
  persistCurrentProject();
  appendLog({ level: 'info', source: 'APP', hex: '', message: `Proyecto guardado: ${state.project.name}` });
});

els.btnExportJson.addEventListener('click', () => {
  downloadFile(exportProjectJson(state.project), `${slug(state.project.name)}.json`, 'application/json;charset=utf-8');
});

els.importJsonInput.addEventListener('change', async () => {
  const file = els.importJsonInput.files?.[0];
  if (!file) return;
  try {
    const text = await file.text();
    state.project = parseProjectJson(text);
    state.selected = null;
    persistCurrentProject();
    renderProjectUi({ fit: true });
    showError('');
  } catch (err) {
    showError(`No se pudo importar el JSON: ${err.message}`);
  } finally {
    els.importJsonInput.value = '';
  }
});

els.btnDeleteProject.addEventListener('click', () => {
  deleteProject(state.project.id);
  const remaining = loadProjectList();
  state.project = remaining[0] || createDefaultProject(state.project.mode);
  state.selected = null;
  renderProjectUi({ fit: true });
});

// BLE Tab CSV / Log / Commands
els.btnCopyCsv.addEventListener('click', async () => {
  try {
    await navigator.clipboard.writeText(buildBleCsv());
    appendLog({ level: 'info', source: 'CSV', hex: '', message: 'Historial BLE copiado al portapapeles.' });
  } catch (err) {
    showError(`No se pudo copiar el CSV: ${err.message}`);
  }
});

els.btnDownloadCsv.addEventListener('click', () => {
  const stamp = new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-');
  downloadFile(buildBleCsv(), `disto-x4-ble-${stamp}.csv`, 'text/csv;charset=utf-8');
});

els.btnClearHistory.addEventListener('click', () => {
  state.history = [];
  renderHistory();
});

els.btnCopyLog.addEventListener('click', async () => {
  const text = [...state.logs]
    .reverse()
    .map((e) => `${e.time} [${e.source}] ${e.message}${e.hex ? ` [${e.hex}]` : ''}`)
    .join('\n');
  try {
    await navigator.clipboard.writeText(text);
    appendLog({ level: 'info', source: 'LOG', hex: '', message: 'Log crudo copiado al portapapeles.' });
  } catch (err) {
    showError(`No se pudo copiar el log: ${err.message}`);
  }
});

els.btnClearLog.addEventListener('click', () => {
  state.logs = [];
  renderLogs();
});

for (const btn of els.cmdButtons) {
  btn.addEventListener('click', async () => {
    showError('');
    try {
      await client.sendCommand(btn.dataset.cmd);
    } catch (err) {
      showError(`Error al enviar comando "${btn.dataset.cmd}": ${err.message}`);
      appendLog({ level: 'error', source: 'TX', hex: '', message: err.message });
    }
  });
}

els.cmdForm.addEventListener('submit', async (event) => {
  event.preventDefault();
  showError('');
  const cmd = els.cmdInput.value.trim();
  if (!cmd) return;
  try {
    await client.sendCommand(cmd);
    els.cmdInput.value = '';
  } catch (err) {
    showError(`Error al enviar comando "${cmd}": ${err.message}`);
    appendLog({ level: 'error', source: 'TX', hex: '', message: err.message });
  }
});

window.addEventListener('resize', () => {
  if (els.tabStudio.classList.contains('active')) {
    canvasView.render();
  }
});

// Register Service Worker for offline PWA support
if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('/sw.js').catch(() => {});
}

// Diagnostics & health panel logic
const SEM_LABELS = {
  idle: 'PENDIENTE',
  ok: 'OK',
  warn: 'AVISO',
  fail: 'FALLO',
};

function applySemaphore(cardEl, badgeEl, status) {
  const safeStatus = SEM_LABELS[status] ? status : 'idle';
  cardEl.className = `diag-card sem-${safeStatus}`;
  badgeEl.className = `sem-badge sem-${safeStatus}`;
  badgeEl.textContent = SEM_LABELS[safeStatus];
}

function feedDiagnosticsDistance(distance) {
  if (!distance || !Number.isFinite(distance.meters)) return;
  if (state.laserTest.active) {
    finishLaserTest(evaluateLaserTestResult({ gotDistance: distance }));
  }
  if (state.repTest.active) {
    state.repTest.samples.push(distance.meters);
    if (state.repTest.samples.length >= state.repTest.targetCount) {
      state.repTest.active = false;
      stopRepAutoFire();
      els.btnToggleRepTest.textContent = 'Iniciar 5 disparos';
      els.btnToggleRepTest.classList.remove('is-active');
      if (state.connected && state.deviceInfo.hasCommandChar && state.deviceInfo.protocol !== 'yeti') {
        client.sendCommand('p').catch(() => {});
      }
    }
    renderDiagnostics();
  }
}

function feedDiagnosticsInclination(inclination) {
  if (!inclination || !Number.isFinite(inclination.degrees)) return;
  if (state.incTest.active) {
    state.incTest.samples.push(inclination.degrees);
    renderDiagnostics();
  }
}

function finishLaserTest(result) {
  if (state.laserTest.timer) {
    clearTimeout(state.laserTest.timer);
    state.laserTest.timer = null;
  }
  state.laserTest.active = false;
  state.laserTest.result = result;
  els.btnRunLaserTest.disabled = false;
  els.btnRunLaserTest.textContent = 'Ejecutar test láser';
  renderDiagnostics();
}

async function runLaserTest() {
  showError('');
  if (state.laserTest.active) return;

  state.laserTest.active = true;
  state.laserTest.result = evaluateLaserTestResult({ running: true });
  els.btnRunLaserTest.disabled = true;
  els.btnRunLaserTest.textContent = 'Probando…';
  renderDiagnostics();

  const hasCmd = state.connected && state.deviceInfo.hasCommandChar;
  const isYeti = state.deviceInfo.protocol === 'yeti';
  const waitMs = hasCmd ? (isYeti ? 4000 : 3500) : 5000;

  state.laserTest.timer = setTimeout(() => {
    if (state.laserTest.active) {
      finishLaserTest(evaluateLaserTestResult({ timedOut: true }));
    }
  }, waitMs);

  if (!hasCmd) {
    state.laserTest.result = {
      status: 'warn',
      summary: state.connected
        ? 'Sin canal de comandos (0109 / 0120). Pulsa ON/DIST en el DISTO en los próximos 5 s…'
        : 'Sin conexión BLE. Pulsa «Simular disparo» o conecta el DISTO para probar.',
    };
    renderDiagnostics();
    return;
  }

  if (isYeti) {
    state.laserTest.result = {
      status: 'warn',
      summary: 'Ejecutando secuencia Yeti: raiseEvent 300 → raiseEvent 10…',
    };
    renderDiagnostics();
    try {
      await client.sendCommand('raiseEvent 300');
      await new Promise((resolve) => setTimeout(resolve, 500));
      if (state.laserTest.active) {
        await client.sendCommand('raiseEvent 10');
      }
      setTimeout(async () => {
        if (state.laserTest.active && state.connected) {
          try {
            await client.readCharacteristic('basicMeasurement');
          } catch {
            // Ignorar si no es legible en este momento.
          }
        }
      }, 1800);
    } catch (err) {
      finishLaserTest({
        status: 'fail',
        summary: `No se pudo enviar secuencia Yeti: ${err.message}`,
      });
    }
    return;
  }

  try {
    await client.sendCommand('o');
    await new Promise((resolve) => setTimeout(resolve, 500));
    if (state.laserTest.active) {
      await client.sendCommand('g');
    }
  } catch (err) {
    finishLaserTest({
      status: 'fail',
      summary: `No se pudo enviar secuencia láser: ${err.message}`,
    });
  } finally {
    try {
      if (state.connected && state.deviceInfo.hasCommandChar) {
        await client.sendCommand('p');
      }
    } catch {
      // Ignorar fallo al apagar láser de cortesía.
    }
  }
}

function getDiagnosticsSnapshot() {
  const specTol = state.deviceInfo.detectedModel?.accuracyMm || 1.5;
  return {
    linkHealth: evaluateLinkHealth({
      connected: state.connected,
      deviceInfo: state.deviceInfo,
      characteristics: state.characteristics,
    }),
    laserResult: state.laserTest.result,
    inclinometerResult: evaluateInclinometerSamples(state.incTest.samples),
    repeatabilityResult: evaluateRepeatability(state.repTest.samples, specTol),
  };
}

function renderDiagnostics() {
  const { linkHealth, laserResult, inclinometerResult, repeatabilityResult } = getDiagnosticsSnapshot();

  // 1. Link & metadata
  applySemaphore(els.diagLinkCard, els.diagLinkStatus, linkHealth.status);
  if (linkHealth.checks.length === 0) {
    els.diagLinkDetail.textContent = linkHealth.summary;
  } else {
    const ul = document.createElement('ul');
    ul.className = 'diag-checks';
    for (const chk of linkHealth.checks) {
      const li = document.createElement('li');
      const strong = document.createElement('strong');
      strong.textContent = `${chk.label}: `;
      li.append(strong, document.createTextNode(chk.detail));
      ul.appendChild(li);
    }
    els.diagLinkDetail.replaceChildren(ul);
  }

  // 2. Laser
  applySemaphore(els.diagLaserCard, els.diagLaserStatus, laserResult.status);
  els.diagLaserDetail.textContent = laserResult.summary;

  // 3. Inclinometer
  applySemaphore(els.diagIncCard, els.diagIncStatus, inclinometerResult.status);
  if (state.incTest.active && state.incTest.passiveHint) {
    els.diagIncDetail.textContent =
      inclinometerResult.count > 0
        ? `[ACTIVO] ${inclinometerResult.summary} · Sin IMU continuo en reposo: inclina el DISTO (>2°) y pulsa ON/DIST o «Capturar ángulo».`
        : '[ACTIVO] Sin IMU continuo en reposo: inclina el DISTO (>2°) y pulsa ON/DIST o «Capturar ángulo».';
  } else {
    els.diagIncDetail.textContent = state.incTest.active
      ? `[ACTIVO] ${inclinometerResult.summary}`
      : inclinometerResult.summary;
  }
  if (els.btnCaptureIncAngle) {
    els.btnCaptureIncAngle.hidden = !state.incTest.active;
  }

  // 4. Repeatability
  applySemaphore(els.diagRepCard, els.diagRepStatus, repeatabilityResult.status);
  const readingsSuffix =
    state.repTest.samples.length > 0
      ? ` · Lecturas: ${state.repTest.samples.map((m) => m.toFixed(3)).join(', ')} m`
      : '';
  els.diagRepDetail.textContent = state.repTest.active
    ? `[ACTIVO ${state.repTest.samples.length}/${state.repTest.targetCount}${
        state.repTest.autoRunning ? ' · disparo auto' : ' · pulsa ON/DIST'
      }] ${repeatabilityResult.summary}${readingsSuffix}`
    : `${repeatabilityResult.summary}${readingsSuffix}`;

  // Error history list
  els.diagErrorCount.textContent = String(state.errorHistory.length);
  els.btnClearDiagErrors.disabled = state.errorHistory.length === 0;
  if (state.errorHistory.length === 0) {
    els.diagErrorList.innerHTML =
      '<div class="list-empty">Ningún código de error Leica detectado en esta sesión.</div>';
  } else {
    const frag = document.createDocumentFragment();
    for (const err of state.errorHistory) {
      const item = document.createElement('div');
      item.className = 'diag-error-item';

      const head = document.createElement('div');
      head.className = 'diag-error-head';
      const badge = document.createElement('span');
      badge.className = 'err-code-badge';
      badge.textContent = `Err ${err.code}`;
      const title = document.createElement('strong');
      title.textContent = err.title;
      const time = document.createElement('span');
      time.className = 'diag-error-meta';
      time.textContent = err.time;
      head.append(badge, title, time);

      const sol = document.createElement('div');
      sol.textContent = `Solución: ${err.solution}`;
      item.append(head, sol);
      frag.appendChild(item);
    }
    els.diagErrorList.replaceChildren(frag);
  }
}

function buildCurrentDiagReport() {
  const snap = getDiagnosticsSnapshot();
  return buildDiagnosticReport({
    timestamp: new Date(),
    deviceInfo: state.deviceInfo,
    characteristics: state.characteristics,
    errorHistory: state.errorHistory,
    linkHealth: snap.linkHealth,
    laserResult: snap.laserResult,
    inclinometerResult: snap.inclinometerResult,
    repeatabilityResult: snap.repeatabilityResult,
    recentLogs: state.logs,
  });
}

els.btnReconnectGatt.addEventListener('click', async () => {
  showError('');
  try {
    await client.reconnect();
  } catch (err) {
    showError(`No se pudo reconectar GATT: ${err.message}`);
    appendLog({ level: 'error', source: 'BLE', hex: '', message: err.message });
  }
});

els.btnCopyDiagReport.addEventListener('click', async () => {
  try {
    await navigator.clipboard.writeText(buildCurrentDiagReport());
    appendLog({ level: 'info', source: 'DIAG', hex: '', message: 'Informe técnico copiado al portapapeles.' });
  } catch (err) {
    showError(`No se pudo copiar el informe: ${err.message}`);
  }
});

els.btnDownloadDiagReport.addEventListener('click', () => {
  const stamp = new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-');
  downloadFile(buildCurrentDiagReport(), `informe-diagnostico-disto-${stamp}.txt`, 'text/plain;charset=utf-8');
});

els.btnRunLaserTest.addEventListener('click', runLaserTest);

function isAllZeroView(dataView) {
  if (!dataView || typeof dataView.byteLength !== 'number' || dataView.byteLength === 0) {
    return true;
  }
  for (let i = 0; i < dataView.byteLength; i += 1) {
    if (dataView.getUint8(i) !== 0) return false;
  }
  return true;
}

async function pollImuOnce() {
  if (!state.connected || !state.incTest.active || state.incTest.pollInFlight) return;
  state.incTest.pollInFlight = true;
  try {
    const incVal = await client.readCharacteristic('inclination');
    if (incVal !== null) {
      state.incTest.imuZeroCount = 0;
      state.incTest.passiveHint = false;
      return;
    }
    const imuVal = await client.readCharacteristic('imuQuaternion');
    if (imuVal !== null) {
      if (isAllZeroView(imuVal)) {
        state.incTest.imuZeroCount += 1;
        if (state.incTest.imuZeroCount >= 2) {
          stopIncPolling();
          state.incTest.passiveHint = true;
          try {
            await client.readCharacteristic('basicMeasurement');
          } catch {
            // Ignorar si no está disponible.
          }
          renderDiagnostics();
        }
      } else {
        state.incTest.imuZeroCount = 0;
        state.incTest.passiveHint = false;
      }
      return;
    }
    await client.readCharacteristic('basicMeasurement');
  } catch {
    // Evitar spam si el dispositivo no admite lectura directa en este instante.
  } finally {
    state.incTest.pollInFlight = false;
  }
}

async function triggerSingleRemoteShot() {
  const isYeti = state.deviceInfo.protocol === 'yeti';
  if (isYeti) {
    await client.sendCommand('raiseEvent 300');
    await new Promise((resolve) => setTimeout(resolve, 400));
    await client.sendCommand('raiseEvent 10');
    setTimeout(async () => {
      if (state.connected && (state.incTest.active || state.repTest.active)) {
        try {
          await client.readCharacteristic('basicMeasurement');
        } catch {
          // Ignorar fallo de lectura auxiliar.
        }
      }
    }, 1400);
    return;
  }
  await client.sendCommand('o');
  await new Promise((resolve) => setTimeout(resolve, 400));
  await client.sendCommand('g');
}

function runRepAutoSequence() {
  stopRepAutoFire();
  if (!state.repTest.active || !state.connected || !state.deviceInfo.hasCommandChar) return;
  state.repTest.autoRunning = true;
  state.repTest.autoStep = 0;
  renderDiagnostics();

  const fireNext = async () => {
    if (!state.repTest.active || !state.connected || state.repTest.samples.length >= state.repTest.targetCount) {
      stopRepAutoFire();
      renderDiagnostics();
      return;
    }
    if (state.repTest.autoStep >= state.repTest.targetCount) {
      stopRepAutoFire();
      renderDiagnostics();
      return;
    }
    state.repTest.autoStep += 1;
    try {
      await triggerSingleRemoteShot();
    } catch (err) {
      appendLog({ level: 'warn', source: 'DIAG', hex: '', message: `Disparo automático repetibilidad: ${err.message}` });
      stopRepAutoFire();
      renderDiagnostics();
      return;
    }
    if (state.repTest.active && state.repTest.samples.length < state.repTest.targetCount && state.repTest.autoStep < state.repTest.targetCount) {
      state.repTest.autoTimer = setTimeout(fireNext, 2200);
    } else {
      state.repTest.autoTimer = setTimeout(() => {
        stopRepAutoFire();
        renderDiagnostics();
      }, 2200);
    }
  };

  fireNext();
}

els.btnToggleIncTest.addEventListener('click', () => {
  state.incTest.active = !state.incTest.active;
  if (state.incTest.active) {
    state.incTest.samples = [];
    state.incTest.imuZeroCount = 0;
    state.incTest.passiveHint = false;
    if (state.latestInclination && Number.isFinite(state.latestInclination.degrees)) {
      state.incTest.samples.push(state.latestInclination.degrees);
    }
    els.btnToggleIncTest.textContent = 'Detener test';
    els.btnToggleIncTest.classList.add('is-active');
    stopIncPolling();
    if (state.connected) {
      pollImuOnce();
      state.incTest.pollTimer = setInterval(pollImuOnce, 400);
    }
  } else {
    stopIncPolling();
    state.incTest.imuZeroCount = 0;
    state.incTest.passiveHint = false;
    els.btnToggleIncTest.textContent = 'Iniciar test';
    els.btnToggleIncTest.classList.remove('is-active');
  }
  renderDiagnostics();
});

els.btnCaptureIncAngle.addEventListener('click', async () => {
  if (!state.incTest.active) return;
  if (!state.connected) {
    simulateMeasurement();
    return;
  }
  showError('');
  try {
    if (state.deviceInfo.hasCommandChar) {
      await triggerSingleRemoteShot();
    } else {
      await client.readCharacteristic('basicMeasurement');
    }
  } catch (err) {
    showError(`No se pudo capturar el ángulo: ${err.message}`);
  }
});

els.btnReadBasic.addEventListener('click', async () => {
  showError('');
  try {
    const val = await client.readCharacteristic('basicMeasurement');
    if (val === null) showError('La característica 0x010d no está disponible o no permite lectura.');
  } catch (err) {
    showError(`Error al leer 0x010d: ${err.message}`);
  }
});

els.btnReadImu.addEventListener('click', async () => {
  showError('');
  try {
    const val = await client.readCharacteristic('imuQuaternion');
    if (val === null) showError('La característica IMU 0x0110 no está disponible o no permite lectura.');
  } catch (err) {
    showError(`Error al leer IMU 0x0110: ${err.message}`);
  }
});

els.btnToggleRepTest.addEventListener('click', () => {
  state.repTest.active = !state.repTest.active;
  if (state.repTest.active) {
    if (state.repTest.samples.length >= state.repTest.targetCount) {
      state.repTest.samples = [];
    }
    els.btnToggleRepTest.textContent = 'Detener';
    els.btnToggleRepTest.classList.add('is-active');
    if (state.connected && state.deviceInfo.hasCommandChar) {
      runRepAutoSequence();
    }
  } else {
    stopRepAutoFire();
    els.btnToggleRepTest.textContent = 'Iniciar 5 disparos';
    els.btnToggleRepTest.classList.remove('is-active');
  }
  renderDiagnostics();
});

els.btnResetRepTest.addEventListener('click', () => {
  stopRepAutoFire();
  state.repTest.active = false;
  state.repTest.samples = [];
  els.btnToggleRepTest.textContent = 'Iniciar 5 disparos';
  els.btnToggleRepTest.classList.remove('is-active');
  renderDiagnostics();
});

els.btnClearDiagErrors.addEventListener('click', () => {
  state.errorHistory = [];
  renderDiagnostics();
});

// Help & Leica error code index
function renderModelCompatTable() {
  const frag = document.createDocumentFragment();
  for (const m of DISTO_MODEL_CATALOG) {
    const tr = document.createElement('tr');
    if (m.id === 'D2G') tr.className = 'row-highlight-d2g';

    const tdName = document.createElement('td');
    const strong = document.createElement('strong');
    strong.textContent = m.name;
    tdName.appendChild(strong);
    if (m.greenLaser) {
      const chip = document.createElement('span');
      chip.className = 'model-chip model-chip-green';
      chip.style.marginLeft = '6px';
      chip.textContent = 'Láser verde';
      tdName.appendChild(chip);
    }

    const tdRange = document.createElement('td');
    tdRange.className = 'num';
    tdRange.style.textAlign = 'left';
    tdRange.textContent = `${m.maxRangeM} m / ±${m.accuracyMm} mm`;

    const tdInc = document.createElement('td');
    tdInc.textContent = m.hasInclination ? 'Sí' : 'No (solo dist.)';

    const tdDir = document.createElement('td');
    tdDir.textContent = m.hasDirection ? 'Sí (nativo)' : m.id === 'X3' || m.id === 'X4' || m.id === 'X6' ? 'Con DST 360' : '—';

    const tdModes = document.createElement('td');
    for (const mode of m.modes) {
      const chip = document.createElement('span');
      chip.className = 'model-chip';
      chip.textContent = mode;
      tdModes.appendChild(chip);
    }

    const tdNotes = document.createElement('td');
    tdNotes.textContent = m.notes;

    tr.append(tdName, tdRange, tdInc, tdDir, tdModes, tdNotes);
    frag.appendChild(tr);
  }
  els.modelCompatBody.replaceChildren(frag);
}

function initErrorCategories() {
  const frag = document.createDocumentFragment();
  const allOpt = document.createElement('option');
  allOpt.value = 'all';
  allOpt.textContent = 'Todas las categorías';
  frag.appendChild(allOpt);
  for (const cat of DISTO_ERROR_CATEGORIES) {
    const opt = document.createElement('option');
    opt.value = cat;
    opt.textContent = cat;
    frag.appendChild(opt);
  }
  els.errCategorySelect.replaceChildren(frag);
  els.leicaErrorSourceLink.href = LEICA_ERROR_INDEX_URL;
}

function renderErrorTable() {
  const items = filterDistoErrors(els.errSearchInput.value, els.errCategorySelect.value);
  els.errCount.textContent = String(items.length);

  if (items.length === 0) {
    els.errTableBody.innerHTML =
      '<tr class="empty-row"><td colspan="4">No hay códigos que coincidan con la búsqueda.</td></tr>';
    return;
  }

  const frag = document.createDocumentFragment();
  for (const entry of items) {
    const tr = document.createElement('tr');

    const tdCode = document.createElement('td');
    const codeBadge = document.createElement('span');
    codeBadge.className = 'err-code-badge';
    codeBadge.textContent = `Err ${entry.code}`;
    tdCode.appendChild(codeBadge);

    const tdCat = document.createElement('td');
    const catBadge = document.createElement('span');
    catBadge.className = 'err-cat-badge';
    catBadge.textContent = entry.category;
    tdCat.appendChild(catBadge);

    const tdCause = document.createElement('td');
    const titleEl = document.createElement('strong');
    titleEl.className = 'err-title';
    titleEl.textContent = entry.title;
    const causeEl = document.createElement('span');
    causeEl.className = 'err-cause';
    causeEl.textContent = entry.cause;
    tdCause.append(titleEl, causeEl);

    const tdSol = document.createElement('td');
    tdSol.textContent = entry.solution;

    tr.append(tdCode, tdCat, tdCause, tdSol);
    frag.appendChild(tr);
  }
  els.errTableBody.replaceChildren(frag);
}

els.errSearchInput.addEventListener('input', renderErrorTable);
els.errCategorySelect.addEventListener('change', renderErrorTable);

function renderCadPanel() {
  const cad = state.project.cadImport;
  const tolM = Number.isFinite(Number(state.project.cadToleranceM)) ? Number(state.project.cadToleranceM) : 0.02;

  if (!cad || !Array.isArray(cad.lines) || cad.lines.length === 0) {
    els.cadProgressText.textContent = 'Sin DXF cargado';
    els.cadSelectedBox.innerHTML = '<div class="list-empty">Carga un .DXF y haz clic en cualquier raya para acotarla.</div>';
    els.cadLineList.innerHTML = '<div class="list-empty">No hay rayas DXF cargadas.</div>';
    els.cadScaleInfo.hidden = true;
    els.cadScaleInfo.classList.remove('warn');
    els.btnCadResetGeom.disabled = true;
    els.btnCadExportCsv.disabled = true;
    els.btnCadRemove.disabled = true;
    els.btnCadApplyManual.disabled = true;
    els.btnCadCalibrateScale.disabled = true;
    els.btnCadClearMeasure.disabled = true;
    return;
  }

  const srcUnit = cad.sourceUnit || cad.detectedUnit || cad.unit || 'm';
  const insInfo = Number(cad.insunitsCode) > 0 ? `$INSUNITS=${cad.insunitsCode}` : 'sin $INSUNITS';
  els.cadScaleInfo.hidden = false;
  if (srcUnit === 'in' || srcUnit === 'ft') {
    const unitName = srcUnit === 'in' ? 'pulgadas (×25,4)' : 'pies (×304,8)';
    els.cadScaleInfo.classList.add('warn');
    els.cadScaleInfo.textContent = `Escala DXF detectada: ${unitName} (${insInfo}). Si se dibujó en mm o m, elige «mm» o «m» arriba o usa «Calibrar escala».`;
  } else if (srcUnit === 'custom') {
    els.cadScaleInfo.classList.remove('warn');
    els.cadScaleInfo.textContent = `Escala DXF calibrada manualmente (${insInfo} · ${(Number(cad.sourceScale || 1) * 1000).toFixed(4)} mm/ud).`;
  } else {
    els.cadScaleInfo.classList.remove('warn');
    els.cadScaleInfo.textContent = `Escala DXF activa: ${srcUnit} (${insInfo}). Si no cuadra, cambia la unidad arriba o usa «Calibrar escala».`;
  }

  els.btnCadResetGeom.disabled = false;
  els.btnCadExportCsv.disabled = false;
  els.btnCadRemove.disabled = false;

  const summary = summarizeCadPlan(cad, tolM);
  els.cadProgressText.textContent = `Medido: ${summary.measuredCount}/${summary.totalLines}${summary.outOfToleranceCount ? ` (${summary.outOfToleranceCount} alerta)` : ''}`;

  const selLine =
    state.selected?.kind === 'cad-line'
      ? cad.lines.find((l) => l.id === state.selected.id) || null
      : null;

  if (!selLine) {
    els.cadSelectedBox.innerHTML = '<div class="list-empty">Haz clic en una raya del plano DXF para seleccionarla.</div>';
    els.btnCadApplyManual.disabled = true;
    els.btnCadCalibrateScale.disabled = true;
    els.btnCadClearMeasure.disabled = true;
  } else {
    els.btnCadApplyManual.disabled = false;
    els.btnCadCalibrateScale.disabled = false;
    els.btnCadClearMeasure.disabled = selLine.measuredLengthM === null;
    const hasMeas = selLine.measuredLengthM !== null && Number.isFinite(Number(selLine.measuredLengthM));
    const deltaM = hasMeas ? selLine.measuredLengthM - selLine.nominalLengthM : 0;
    const outOfTol = hasMeas && tolM > 0 && Math.abs(deltaM) > tolM;
    const sign = deltaM >= 0 ? '+' : '';
    const deltaHtml = hasMeas
      ? `<span class="${outOfTol ? 'cad-delta-alert' : 'cad-delta-ok'}">${sign}${fmtDim(deltaM)}${outOfTol ? ' (FUERA TOL.)' : ' OK'}</span>`
      : '—';

    els.cadSelectedBox.innerHTML =
      `<div><strong>${selLine.id}</strong> · Capa: <code>${selLine.layer}</code></div>` +
      `<div>Nominal CAD: <strong>${fmtDim(selLine.nominalLengthM)}</strong></div>` +
      `<div>Medida DISTO: <strong>${hasMeas ? fmtDim(selLine.measuredLengthM) : 'Pendiente'}</strong></div>` +
      `<div>Desviación Δ: ${deltaHtml}</div>`;
  }

  const filterVal = els.cadFilterSelect.value || 'all';
  const filtered = cad.lines.filter((l) => {
    const hasMeas = l.measuredLengthM !== null && Number.isFinite(Number(l.measuredLengthM));
    if (filterVal === 'pending') return !hasMeas;
    if (filterVal === 'measured') return hasMeas;
    return true;
  });

  if (filtered.length === 0) {
    els.cadLineList.innerHTML = '<div class="list-empty">No hay rayas para este filtro.</div>';
    return;
  }

  const frag = document.createDocumentFragment();
  for (const l of filtered.slice(0, 120)) {
    const hasMeas = l.measuredLengthM !== null && Number.isFinite(Number(l.measuredLengthM));
    const deltaM = hasMeas ? l.measuredLengthM - l.nominalLengthM : 0;
    const outOfTol = hasMeas && tolM > 0 && Math.abs(deltaM) > tolM;
    const sign = deltaM >= 0 ? '+' : '';
    const sub = hasMeas
      ? `${fmtDim(l.nominalLengthM)} → <span class="${outOfTol ? 'badge-alert' : 'badge-ok'}">${fmtDim(l.measuredLengthM)} (${sign}${fmtDim(deltaM)})</span>`
      : `Nominal: ${fmtDim(l.nominalLengthM)} · Pendiente`;

    const row = document.createElement('div');
    row.className = 'list-row';
    if (state.selected?.kind === 'cad-line' && state.selected?.id === l.id) row.classList.add('selected');
    if (outOfTol) row.classList.add('row-alert');
    row.style.cursor = 'pointer';
    row.addEventListener('click', () => {
      state.selected = { kind: 'cad-line', id: l.id };
      state.armedTarget = null;
      els.captureTargetSelect.value = 'cad-line';
      syncCaptureUi();
      canvasView.setSelected(state.selected);
      canvasView.focusLineIfOffscreen(l);
      renderCadPanel();
    });

    const main = document.createElement('div');
    main.className = 'list-row-main';
    const title = document.createElement('div');
    title.className = 'list-row-title';
    title.textContent = `${l.id} · ${l.layer}`;
    const subEl = document.createElement('div');
    subEl.className = 'list-row-sub';
    subEl.innerHTML = sub;
    main.append(title, subEl);
    row.appendChild(main);
    frag.appendChild(row);
  }
  if (filtered.length > 120) {
    const more = document.createElement('div');
    more.className = 'list-empty';
    more.textContent = `Mostrando 120 de ${filtered.length} rayas. Haz clic directamente sobre cualquier raya en el plano.`;
    frag.appendChild(more);
  }
  els.cadLineList.replaceChildren(frag);
}

function applyCadMeasurement(lineId, measuredMeters, inclinationDeg = null, source = 'DISTO') {
  try {
    const resizeGeometry = els.cadUpdateMode.value === 'resize';
    const anchor = els.cadAnchorSelect.value === 'p2' ? 'p2' : 'p1';
    const res = applyMeasurementToCadLine(state.project.cadImport, lineId, measuredMeters, {
      resizeGeometry,
      propagateConnected: true,
      anchor,
      inclinationDeg,
      source,
    });
    state.project.cadImport = res.cadPlan;
    const sign = res.deltaM >= 0 ? '+' : '';
    showError('');
    persistCurrentProject();
    renderProjectUi();
    appendLog({
      level: 'data',
      source: 'DXF',
      hex: '',
      message: `${res.line.id}: ${fmtDim(res.line.nominalLengthM)} → ${fmtDim(measuredMeters)} (${sign}${fmtDim(res.deltaM)})${resizeGeometry ? ` · ${res.movedVertexCount} vért. mov.` : ''}`,
    });
  } catch (err) {
    showError(err.message);
  }
}

function loadDxfTextIntoProject(dxfText, name = 'Plano DXF importado', { clearSurvey = false } = {}) {
  try {
    const unitOverride = els.dxfImportUnitSelect.value || 'auto';
    const parsed = parseDxf(dxfText, { unitOverride });
    if (parsed.lines.length === 0 && parsed.circles.length === 0 && parsed.arcs.length === 0) {
      showError('El archivo DXF no contiene líneas, polilíneas, círculos ni arcos en ENTITIES.');
      return;
    }
    if (clearSurvey) {
      state.project.segments = [];
      state.project.obstacles = [];
      state.project.overheads = [];
      state.project.openings = [];
      state.project.closed = false;
      state.project.name = name;
    } else {
      state.project.name = name;
    }
    state.project.cadImport = parsed;
    if (parsed.sourceUnit && ['mm', 'cm', 'm', 'in', 'ft'].includes(parsed.sourceUnit)) {
      els.dxfImportUnitSelect.value = parsed.sourceUnit;
    }
    if (parsed.unit === 'mm' || parsed.unit === 'm') {
      state.project.unit = parsed.unit;
      els.hidDefaultUnit.value = parsed.unit;
    }
    state.selected = parsed.lines[0] ? { kind: 'cad-line', id: parsed.lines[0].id } : null;
    state.armedTarget = null;
    els.captureTargetSelect.value = 'cad-line';
    syncCaptureUi();
    activateSubTab('cad');
    showError('');
    renderProjectUi({ fit: true });
    persistCurrentProject();
    appendLog({
      level: 'info',
      source: 'DXF',
      hex: '',
      message: `DXF cargado: ${parsed.lines.length} rayas, ${parsed.circles.length} círculos, ${parsed.arcs.length} arcos (${parsed.detectedUnit}).`,
    });
  } catch (err) {
    showError(`Error al leer DXF: ${err.message}`);
  }
}

async function handleDxfFileInput(inputEl) {
  const file = inputEl.files?.[0];
  if (!file) return;
  try {
    const text = await file.text();
    const baseName = file.name.replace(/\.dxf$/i, '');
    loadDxfTextIntoProject(text, baseName, { clearSurvey: true });
  } finally {
    inputEl.value = '';
  }
}

els.importDxfInput.addEventListener('change', () => handleDxfFileInput(els.importDxfInput));
els.quickImportDxfInput.addEventListener('change', () => handleDxfFileInput(els.quickImportDxfInput));

els.btnLoadSampleDxf.addEventListener('click', () => {
  const demoMode = state.project.unit === 'm' ? 'vivienda' : 'nave';
  const sampleDxf = generateDxf(createDemoProject(demoMode), { unit: state.project.unit });
  loadDxfTextIntoProject(sampleDxf, `Croquis ejemplo (${state.project.unit})`, { clearSurvey: true });
});

els.cadToleranceInput.addEventListener('change', () => {
  const v = fromDisplay(els.cadToleranceInput.value);
  if (Number.isFinite(v) && v >= 0) {
    state.project.cadToleranceM = v;
    persistCurrentProject();
    renderProjectUi();
  }
});

els.cadFilterSelect.addEventListener('change', renderCadPanel);

els.dxfImportUnitSelect.addEventListener('change', () => {
  const targetUnit = els.dxfImportUnitSelect.value;
  if (!state.project.cadImport || !targetUnit || targetUnit === 'auto') return;
  try {
    state.project.cadImport = rescaleCadPlan(state.project.cadImport, { targetUnit });
    if (targetUnit === 'mm' || targetUnit === 'm') {
      state.project.unit = targetUnit;
      els.hidDefaultUnit.value = targetUnit;
    }
    showError('');
    persistCurrentProject();
    renderProjectUi({ fit: true });
    appendLog({
      level: 'info',
      source: 'DXF',
      hex: '',
      message: `Plano DXF reescalado en vivo a unidad: ${targetUnit}.`,
    });
  } catch (err) {
    showError(`No se pudo reescalar el DXF: ${err.message}`);
  }
});

els.btnCadApplyManual.addEventListener('click', () => {
  if (state.selected?.kind !== 'cad-line') return;
  const valM = fromDisplay(els.cadManualMeasureInput.value);
  if (!Number.isFinite(valM) || valM <= 0) {
    showError('Introduce una medida manual positiva.');
    return;
  }
  applyCadMeasurement(state.selected.id, valM, null, 'Manual');
  els.cadManualMeasureInput.value = '';
});

els.btnCadCalibrateScale.addEventListener('click', () => {
  if (!state.project.cadImport || state.selected?.kind !== 'cad-line') return;
  const selLine = state.project.cadImport.lines.find((l) => l.id === state.selected.id);
  if (!selLine || !Number.isFinite(selLine.nominalLengthM) || selLine.nominalLengthM <= 0) return;
  const targetM = fromDisplay(els.cadManualMeasureInput.value);
  if (!Number.isFinite(targetM) || targetM <= 0) {
    showError('Introduce primero la medida real de la raya seleccionada para calibrar la escala.');
    return;
  }
  try {
    const factor = targetM / selLine.nominalLengthM;
    state.project.cadImport = rescaleCadPlan(state.project.cadImport, { factor });
    els.cadManualMeasureInput.value = '';
    showError('');
    persistCurrentProject();
    renderProjectUi({ fit: true });
    appendLog({
      level: 'info',
      source: 'DXF',
      hex: '',
      message: `Escala DXF calibrada (×${factor.toFixed(6)}) tomando ${selLine.id} = ${fmtDim(targetM)}.`,
    });
  } catch (err) {
    showError(`No se pudo calibrar la escala: ${err.message}`);
  }
});

els.btnCadClearMeasure.addEventListener('click', () => {
  if (!state.project.cadImport || state.selected?.kind !== 'cad-line') return;
  const target = state.project.cadImport.lines.find((l) => l.id === state.selected.id);
  if (!target) return;
  target.measuredLengthM = null;
  target.inclinationDeg = null;
  target.source = null;
  target.measuredAt = null;
  persistCurrentProject();
  renderProjectUi();
});

els.btnCadResetGeom.addEventListener('click', () => {
  if (!state.project.cadImport) return;
  state.project.cadImport = resetCadPlanGeometry(state.project.cadImport, { clearMeasurements: false });
  persistCurrentProject();
  renderProjectUi({ fit: true });
});

els.btnCadExportCsv.addEventListener('click', () => {
  if (!state.project.cadImport) return;
  const csv = buildCadMeasurementsCsv(state.project.cadImport, state.project.unit, state.project.cadToleranceM);
  downloadFile(csv, `${slug(state.project.name)}-cotas-dxf.csv`, 'text/csv;charset=utf-8');
});

els.btnCadRemove.addEventListener('click', () => {
  state.project.cadImport = null;
  if (state.selected?.kind === 'cad-line') state.selected = null;
  els.captureTargetSelect.value = els.chkAutoAddWall.checked ? 'wall' : 'readonly';
  persistCurrentProject();
  renderProjectUi({ fit: true });
});

// Initial render
renderModelCompatTable();
initErrorCategories();
renderErrorTable();
renderDiagnostics();
syncCaptureUi();
renderProjectUi({ fit: true });
restoreCadFromIdbIfNeeded(state.project.id);
probeCadBridgeStatus();
restoreCadFromIdbIfNeeded(state.project.id);
