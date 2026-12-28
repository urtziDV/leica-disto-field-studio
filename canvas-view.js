import { computeVertices, computeOpeningEndpoints, summarizeProject } from './survey-geometry.js';
import { findNearestCadLine } from './dxf-importer.js';

const SVG_NS = 'http://www.w3.org/2000/svg';
const MIN_PPM = 0.001;
const MAX_PPM = 2000;
const MAX_GRID_LINES_PER_AXIS = 120;
const MAX_BG_CAD_SEGMENTS = 20000;
const PATH_CHUNK_SIZE = 4000;
const BUCKET_THRESHOLDS = [5, 1, 0.25, 0.05, 0.01, 0];

function computeRobustBoundsFromLines(lines) {
  let fullMinX = Infinity;
  let fullMaxX = -Infinity;
  let fullMinY = Infinity;
  let fullMaxY = -Infinity;
  for (let i = 0; i < lines.length; i += 1) {
    const l = lines[i];
    if (Number.isFinite(l.x1) && Number.isFinite(l.y1)) {
      if (l.x1 < fullMinX) fullMinX = l.x1;
      if (l.x1 > fullMaxX) fullMaxX = l.x1;
      if (l.y1 < fullMinY) fullMinY = l.y1;
      if (l.y1 > fullMaxY) fullMaxY = l.y1;
    }
    if (Number.isFinite(l.x2) && Number.isFinite(l.y2)) {
      if (l.x2 < fullMinX) fullMinX = l.x2;
      if (l.x2 > fullMaxX) fullMaxX = l.x2;
      if (l.y2 < fullMinY) fullMinY = l.y2;
      if (l.y2 > fullMaxY) fullMaxY = l.y2;
    }
  }
  if (!Number.isFinite(fullMinX)) return null;

  const fullSpanX = fullMaxX - fullMinX;
  const fullSpanY = fullMaxY - fullMinY;

  if (lines.length < 40) {
    return { minX: fullMinX, maxX: fullMaxX, minY: fullMinY, maxY: fullMaxY };
  }

  const sampleCap = 4000;
  const count = Math.min(lines.length, sampleCap);
  const xs = new Float64Array(count);
  const ys = new Float64Array(count);
  const step = lines.length / count;
  let valid = 0;
  for (let k = 0; k < count; k += 1) {
    const l = lines[Math.floor(k * step)];
    const mx = (l.x1 + l.x2) * 0.5;
    const my = (l.y1 + l.y2) * 0.5;
    if (Number.isFinite(mx) && Number.isFinite(my)) {
      xs[valid] = mx;
      ys[valid] = my;
      valid += 1;
    }
  }
  if (valid < 20) {
    return { minX: fullMinX, maxX: fullMaxX, minY: fullMinY, maxY: fullMaxY };
  }

  const sx = xs.subarray(0, valid).sort();
  const sy = ys.subarray(0, valid).sort();
  const lo = Math.floor(valid * 0.02);
  const hi = Math.min(valid - 1, Math.floor(valid * 0.98));
  const rMinX = sx[lo];
  const rMaxX = sx[hi];
  const rMinY = sy[lo];
  const rMaxY = sy[hi];
  const rSpanX = rMaxX - rMinX;
  const rSpanY = rMaxY - rMinY;
  const fullSpan = Math.max(fullSpanX, fullSpanY);
  const robustSpan = Math.max(rSpanX, rSpanY);

  if (robustSpan > 0.5 && fullSpan > 4 * robustSpan) {
    const padX = Math.max(0.5, rSpanX * 0.05);
    const padY = Math.max(0.5, rSpanY * 0.05);
    return {
      minX: rMinX - padX,
      maxX: rMaxX + padX,
      minY: rMinY - padY,
      maxY: rMaxY + padY,
    };
  }
  return { minX: fullMinX, maxX: fullMaxX, minY: fullMinY, maxY: fullMaxY };
}

function el(tag, attrs = {}, text = null) {
  const node = document.createElementNS(SVG_NS, tag);
  for (const [key, value] of Object.entries(attrs)) {
    if (value !== null && value !== undefined) {
      node.setAttribute(key, String(value));
    }
  }
  if (text !== null) {
    node.textContent = text;
  }
  return node;
}

function fmtDim(meters, unit) {
  if (!Number.isFinite(Number(meters))) return '—';
  return unit === 'mm' ? `${Math.round(meters * 1000)}` : `${Number(meters).toFixed(2)}m`;
}

export class SurveyCanvasView {
  constructor(svgElement, { onSelect } = {}) {
    this.svg = svgElement;
    this.onSelect = onSelect || (() => {});
    this.project = null;
    this.showGrid = true;
    this.showLabels = true;
    this.preview = null;
    this.selected = null;

    this.view = {
      centerX: 5.5,
      centerY: 3.5,
      pixelsPerMeter: 56,
    };

    this.isPanning = false;
    this.panStart = null;
    this.dragMoved = false;
    this._cadBucketsCache = new WeakMap();

    this._bindEvents();
  }

  _getCadCache(lines) {
    if (!Array.isArray(lines) || lines.length === 0) return null;
    const cached = this._cadBucketsCache.get(lines);
    if (cached) return cached;

    const buckets = BUCKET_THRESHOLDS.map((minLen) => ({
      minLen,
      maxLen: 0,
      indices: [],
    }));
    const measuredIndices = [];
    let minX = Infinity;
    let maxX = -Infinity;
    let minY = Infinity;
    let maxY = -Infinity;

    for (let i = 0; i < lines.length; i += 1) {
      const l = lines[i];
      if (!Number.isFinite(l.x1) || !Number.isFinite(l.y1) || !Number.isFinite(l.x2) || !Number.isFinite(l.y2)) {
        continue;
      }
      if (l.x1 < minX) minX = l.x1;
      if (l.x1 > maxX) maxX = l.x1;
      if (l.x2 < minX) minX = l.x2;
      if (l.x2 > maxX) maxX = l.x2;
      if (l.y1 < minY) minY = l.y1;
      if (l.y1 > maxY) maxY = l.y1;
      if (l.y2 < minY) minY = l.y2;
      if (l.y2 > maxY) maxY = l.y2;

      const hasMeas = l.measuredLengthM !== null && Number.isFinite(Number(l.measuredLengthM));
      if (hasMeas) {
        measuredIndices.push(i);
        continue;
      }

      const len = Math.hypot(l.x2 - l.x1, l.y2 - l.y1);
      let bIdx = BUCKET_THRESHOLDS.length - 1;
      for (let b = 0; b < BUCKET_THRESHOLDS.length - 1; b += 1) {
        if (len >= BUCKET_THRESHOLDS[b]) {
          bIdx = b;
          break;
        }
      }
      const bucket = buckets[bIdx];
      bucket.indices.push(i);
      if (len > bucket.maxLen) bucket.maxLen = len;
    }

    const entry = {
      buckets,
      measuredIndices,
      bounds: Number.isFinite(minX)
        ? { minX, maxX, minY, maxY, spanX: maxX - minX, spanY: maxY - minY }
        : { minX: 0, maxX: 0, minY: 0, maxY: 0, spanX: 0, spanY: 0 },
    };
    this._cadBucketsCache.set(lines, entry);
    return entry;
  }

  focusLineIfOffscreen(line) {
    if (!line || !Number.isFinite(line.x1) || !Number.isFinite(line.y1) || !Number.isFinite(line.x2) || !Number.isFinite(line.y2)) {
      return;
    }
    const { width, height } = this._getSize();
    const s1 = this._worldToScreen(line.x1, line.y1, width, height);
    const s2 = this._worldToScreen(line.x2, line.y2, width, height);
    const inView1 = s1.x >= 0 && s1.x <= width && s1.y >= 0 && s1.y <= height;
    const inView2 = s2.x >= 0 && s2.x <= width && s2.y >= 0 && s2.y <= height;
    if (inView1 || inView2) return;

    const len = Math.hypot(line.x2 - line.x1, line.y2 - line.y1);
    if (len > 1e-4) {
      const pxLen = len * this.view.pixelsPerMeter;
      if (pxLen < 12 || pxLen > Math.max(width, height) * 2) {
        this.view.pixelsPerMeter = Math.max(MIN_PPM, Math.min(MAX_PPM, (Math.min(width, height) * 0.35) / len));
      }
    }
    this.view.centerX = (line.x1 + line.x2) * 0.5;
    this.view.centerY = (line.y1 + line.y2) * 0.5;
    this.render();
  }

  _bindEvents() {
    this.svg.addEventListener('wheel', (event) => {
      event.preventDefault();
      const factor = event.deltaY < 0 ? 1.15 : 1 / 1.15;
      const rect = this.svg.getBoundingClientRect();
      const mx = event.clientX - rect.left;
      const my = event.clientY - rect.top;
      const before = this._screenToWorld(mx, my, rect.width, rect.height);
      this.view.pixelsPerMeter = Math.max(MIN_PPM, Math.min(MAX_PPM, this.view.pixelsPerMeter * factor));
      const after = this._screenToWorld(mx, my, rect.width, rect.height);
      this.view.centerX += before.x - after.x;
      this.view.centerY += before.y - after.y;
      this.render();
    }, { passive: false });

    this.svg.addEventListener('pointerdown', (event) => {
      if (event.button !== 0 && event.pointerType === 'mouse') return;
      if (event.target.closest('[data-pick-kind]')) {
        return;
      }
      this.isPanning = true;
      this.dragMoved = false;
      this.panStart = {
        x: event.clientX,
        y: event.clientY,
        centerX: this.view.centerX,
        centerY: this.view.centerY,
      };
      this.svg.setPointerCapture?.(event.pointerId);
    });

    this.svg.addEventListener('pointermove', (event) => {
      if (!this.isPanning || !this.panStart) return;
      const dx = event.clientX - this.panStart.x;
      const dy = event.clientY - this.panStart.y;
      if (Math.hypot(dx, dy) > 5) {
        this.dragMoved = true;
      }
      this.view.centerX = this.panStart.centerX - dx / this.view.pixelsPerMeter;
      this.view.centerY = this.panStart.centerY + dy / this.view.pixelsPerMeter;
      this.render();
    });

    const stopPan = (event) => {
      if (this.isPanning) {
        this.isPanning = false;
        this.panStart = null;
        try {
          this.svg.releasePointerCapture?.(event.pointerId);
        } catch {
          // ignore
        }
      }
    };
    this.svg.addEventListener('pointerup', stopPan);
    this.svg.addEventListener('pointercancel', stopPan);

    this.svg.addEventListener('click', (event) => {
      if (this.dragMoved) {
        this.dragMoved = false;
        return;
      }
      const target = event.target.closest('[data-pick-kind]');
      if (target) {
        const kind = target.getAttribute('data-pick-kind');
        const id = target.getAttribute('data-pick-id');
        this.selected = { kind, id };
        this.onSelect(this.selected);
        this.render();
        return;
      }
      if (this.project?.cadImport?.lines?.length) {
        const rect = this.svg.getBoundingClientRect();
        const worldPt = this._screenToWorld(event.clientX - rect.left, event.clientY - rect.top, rect.width, rect.height);
        const hitTolM = Math.max(0.02, 14 / this.view.pixelsPerMeter);
        const hit = findNearestCadLine(this.project.cadImport, worldPt.x, worldPt.y, hitTolM);
        if (hit) {
          this.selected = { kind: 'cad-line', id: hit.id };
          this.onSelect(this.selected);
          this.render();
        }
      }
    });
  }

  _getSize() {
    const rect = this.svg.getBoundingClientRect();
    return {
      width: rect.width > 10 ? rect.width : 800,
      height: rect.height > 10 ? rect.height : 460,
    };
  }

  _worldToScreen(wx, wy, width, height) {
    return {
      x: width / 2 + (wx - this.view.centerX) * this.view.pixelsPerMeter,
      y: height / 2 - (wy - this.view.centerY) * this.view.pixelsPerMeter,
    };
  }

  _screenToWorld(sx, sy, width, height) {
    return {
      x: this.view.centerX + (sx - width / 2) / this.view.pixelsPerMeter,
      y: this.view.centerY - (sy - height / 2) / this.view.pixelsPerMeter,
    };
  }

  setProject(project, { fit = false } = {}) {
    this.project = project;
    if (fit) {
      this.fitToView();
      return;
    }
    this.render();
  }

  setPreview(preview) {
    this.preview = preview;
    this.render();
  }

  setSelected(selected) {
    this.selected = selected;
    this.render();
  }

  setOptions({ showGrid, showLabels }) {
    if (typeof showGrid === 'boolean') this.showGrid = showGrid;
    if (typeof showLabels === 'boolean') this.showLabels = showLabels;
    this.render();
  }

  zoom(factor) {
    this.view.pixelsPerMeter = Math.max(MIN_PPM, Math.min(MAX_PPM, this.view.pixelsPerMeter * factor));
    this.render();
  }

  fitToView() {
    const project = this.project;
    if (!project) return;
    const { width, height } = this._getSize();
    const hasSegments = (project.segments || []).length > 0;
    const { vertices } = hasSegments ? computeVertices(project.segments) : { vertices: [] };

    let minX = Infinity;
    let maxX = -Infinity;
    let minY = Infinity;
    let maxY = -Infinity;
    const include = (x, y) => {
      if (!Number.isFinite(x) || !Number.isFinite(y)) return;
      minX = Math.min(minX, x);
      maxX = Math.max(maxX, x);
      minY = Math.min(minY, y);
      maxY = Math.max(maxY, y);
    };

    for (const v of vertices) include(v.x, v.y);
    for (const obs of project.obstacles || []) {
      const hw = (Number(obs.widthM) || 0.4) / 2;
      const hd = (obs.shape === 'circle' ? Number(obs.widthM) || 0.4 : Number(obs.depthM) || 0.4) / 2;
      include(obs.x - hw, obs.y - hd);
      include(obs.x + hw, obs.y + hd);
    }
    for (const ov of project.overheads || []) {
      const hw = (Number(ov.widthM) || 0.5) / 2;
      const hd = (Number(ov.depthM) || 0.5) / 2;
      include(ov.x - hw, ov.y - hd);
      include(ov.x + hw, ov.y + hd);
    }
    const cad = project.cadImport;
    if (cad) {
      if ((cad.lines || []).length > 0) {
        const rb = computeRobustBoundsFromLines(cad.lines);
        if (rb) {
          include(rb.minX, rb.minY);
          include(rb.maxX, rb.maxY);
        }
      } else {
        for (const c of cad.circles || []) {
          include(c.cx - c.radiusM, c.cy - c.radiusM);
          include(c.cx + c.radiusM, c.cy + c.radiusM);
        }
        for (const a of cad.arcs || []) {
          include(a.cx - a.radiusM, a.cy - a.radiusM);
          include(a.cx + a.radiusM, a.cy + a.radiusM);
        }
      }
    }

    if (!Number.isFinite(minX) || (maxX - minX < 0.2 && maxY - minY < 0.2)) {
      this.view.centerX = 3;
      this.view.centerY = 2;
      this.view.pixelsPerMeter = 60;
      this.render();
      return;
    }

    const spanX = Math.max(maxX - minX, 1);
    const spanY = Math.max(maxY - minY, 1);
    const pad = 76;
    const scaleX = Math.max(10, width - pad * 2) / spanX;
    const scaleY = Math.max(10, height - pad * 2) / spanY;
    this.view.pixelsPerMeter = Math.max(MIN_PPM, Math.min(MAX_PPM, Math.min(scaleX, scaleY)));
    this.view.centerX = (minX + maxX) / 2;
    this.view.centerY = (minY + maxY) / 2;
    this.render();
  }

  _gridStepMeters() {
    const px = Math.max(MIN_PPM, this.view.pixelsPerMeter);
    const raw = 60 / px;
    const pow = 10 ** Math.floor(Math.log10(raw));
    const norm = raw / pow;
    if (norm <= 1) return pow;
    if (norm <= 2) return 2 * pow;
    if (norm <= 5) return 5 * pow;
    return 10 * pow;
  }

  render() {
    const { width, height } = this._getSize();
    this.svg.setAttribute('viewBox', `0 0 ${width} ${height}`);

    const frag = document.createDocumentFragment();
    frag.appendChild(el('rect', { x: 0, y: 0, width, height, fill: '#080e16' }));

    const topLeft = this._screenToWorld(0, 0, width, height);
    const bottomRight = this._screenToWorld(width, height, width, height);

    // Adaptive grid
    if (this.showGrid) {
      const step = this._gridStepMeters();
      const gridGroup = el('g', { stroke: '#162334', 'stroke-width': 1 });
      const startX = Math.floor(topLeft.x / step) * step;
      const endX = Math.ceil(bottomRight.x / step) * step;
      const startY = Math.floor(bottomRight.y / step) * step;
      const endY = Math.ceil(topLeft.y / step) * step;
      const majorStep = step * 5;

      let countX = 0;
      for (let gx = startX; gx <= endX + step * 0.1 && countX < MAX_GRID_LINES_PER_AXIS; gx += step, countX += 1) {
        const s = this._worldToScreen(gx, 0, width, height);
        const major = Math.abs(gx / majorStep - Math.round(gx / majorStep)) < 1e-4;
        gridGroup.appendChild(
          el('line', {
            x1: s.x.toFixed(1),
            y1: 0,
            x2: s.x.toFixed(1),
            y2: height,
            stroke: major ? '#1e3047' : '#121d2b',
          })
        );
      }
      let countY = 0;
      for (let gy = startY; gy <= endY + step * 0.1 && countY < MAX_GRID_LINES_PER_AXIS; gy += step, countY += 1) {
        const s = this._worldToScreen(0, gy, width, height);
        const major = Math.abs(gy / majorStep - Math.round(gy / majorStep)) < 1e-4;
        gridGroup.appendChild(
          el('line', {
            x1: 0,
            y1: s.y.toFixed(1),
            x2: width,
            y2: s.y.toFixed(1),
            stroke: major ? '#1e3047' : '#121d2b',
          })
        );
      }
      frag.appendChild(gridGroup);
    }

    // Origin axes (only emit when near viewport to avoid huge SVG coordinates)
    const originS = this._worldToScreen(0, 0, width, height);
    if (originS.x > -200 && originS.x < width + 200 && originS.y > -200 && originS.y < height + 200) {
      const axisLen = Math.min(48, Math.max(24, this.view.pixelsPerMeter * 0.8));
      frag.appendChild(
        el('line', { x1: originS.x.toFixed(1), y1: originS.y.toFixed(1), x2: (originS.x + axisLen).toFixed(1), y2: originS.y.toFixed(1), stroke: '#ef4444', 'stroke-width': 2 }),
        el('text', { x: (originS.x + axisLen + 5).toFixed(1), y: (originS.y + 4).toFixed(1), fill: '#f87171', 'font-size': 10, 'font-family': 'monospace' }, '+X'),
        el('line', { x1: originS.x.toFixed(1), y1: originS.y.toFixed(1), x2: originS.x.toFixed(1), y2: (originS.y - axisLen).toFixed(1), stroke: '#22c55e', 'stroke-width': 2 }),
        el('text', { x: (originS.x - 6).toFixed(1), y: (originS.y - axisLen - 5).toFixed(1), fill: '#4ade80', 'font-size': 10, 'font-family': 'monospace' }, '+Y')
      );
    }

    const project = this.project;
    if (!project) {
      this.svg.replaceChildren(frag);
      return;
    }

    const unit = project.unit === 'm' ? 'm' : 'mm';
    const segments = project.segments || [];
    const obstacles = project.obstacles || [];
    const overheads = project.overheads || [];
    const openings = project.openings || [];
    const thresholdM = Number(project.minClearanceThresholdM) || 0;
    const summary = summarizeProject(project);
    const vertices = summary.vertices;

    // Imported AutoCAD / CADCraft DXF overlay (batched single-path rendering for large drawings)
    const cad = project.cadImport;
    if (cad) {
      const cadTolM = Number.isFinite(Number(project.cadToleranceM)) ? Number(project.cadToleranceM) : 0.02;
      const marginM = 20 / this.view.pixelsPerMeter;
      const vMinX = topLeft.x - marginM;
      const vMaxX = bottomRight.x + marginM;
      const vMinY = bottomRight.y - marginM;
      const vMaxY = topLeft.y + marginM;

      // Batch visible circles
      const circleParts = [];
      for (const c of cad.circles || []) {
        if (c.cx + c.radiusM < vMinX || c.cx - c.radiusM > vMaxX || c.cy + c.radiusM < vMinY || c.cy - c.radiusM > vMaxY) {
          continue;
        }
        const rPx = Math.max(1.2, c.radiusM * this.view.pixelsPerMeter);
        if (rPx < 0.8) continue;
        const sc = this._worldToScreen(c.cx, c.cy, width, height);
        circleParts.push(
          el('circle', {
            cx: sc.x.toFixed(1),
            cy: sc.y.toFixed(1),
            r: rPx.toFixed(1),
            fill: 'none',
            stroke: '#64748b',
            'stroke-width': 1.3,
            'pointer-events': 'none',
          })
        );
      }
      if (circleParts.length > 0) {
        const cg = el('g');
        cg.append(...circleParts.slice(0, 600));
        frag.appendChild(cg);
      }

      // Batch all visible arcs into a single SVG path
      const arcD = [];
      for (const a of cad.arcs || []) {
        if (a.cx + a.radiusM < vMinX || a.cx - a.radiusM > vMaxX || a.cy + a.radiusM < vMinY || a.cy - a.radiusM > vMaxY) {
          continue;
        }
        const rPx = a.radiusM * this.view.pixelsPerMeter;
        if (rPx < 0.8) continue;
        const sr = (a.startAngleDeg * Math.PI) / 180;
        const er = (a.endAngleDeg * Math.PI) / 180;
        let sweep = a.endAngleDeg - a.startAngleDeg;
        while (sweep < 0) sweep += 360;
        const largeArc = sweep > 180 ? 1 : 0;
        const p1 = this._worldToScreen(a.cx + a.radiusM * Math.cos(sr), a.cy + a.radiusM * Math.sin(sr), width, height);
        const p2 = this._worldToScreen(a.cx + a.radiusM * Math.cos(er), a.cy + a.radiusM * Math.sin(er), width, height);
        arcD.push(`M${p1.x.toFixed(1)} ${p1.y.toFixed(1)}A${rPx.toFixed(1)} ${rPx.toFixed(1)} 0 ${largeArc} 0 ${p2.x.toFixed(1)} ${p2.y.toFixed(1)}`);
      }
      if (arcD.length > 0) {
        frag.appendChild(
          el('path', {
            d: arcD.join(''),
            fill: 'none',
            stroke: '#64748b',
            'stroke-width': 1.3,
            'pointer-events': 'none',
          })
        );
      }

      // Cull and cap background CAD texts
      if (this.showLabels && (cad.texts || []).length > 0) {
        let shownTexts = 0;
        for (const t of cad.texts) {
          if (shownTexts >= 150) break;
          if (t.x < vMinX || t.x > vMaxX || t.y < vMinY || t.y > vMaxY) continue;
          const st = this._worldToScreen(t.x, t.y, width, height);
          frag.appendChild(
            el(
              'text',
              {
                x: st.x.toFixed(1),
                y: st.y.toFixed(1),
                fill: '#64748b',
                'font-size': 9,
                'font-family': 'monospace',
                'pointer-events': 'none',
              },
              t.text
            )
          );
          shownTexts += 1;
        }
      }

      // LOD bucketed unmeasured/unselected lines + chunked SVG paths (fast at 400k+ lines)
      const cadLines = cad.lines || [];
      const ppm = this.view.pixelsPerMeter;
      const cache = this._getCadCache(cadLines);
      const vpSpanX = bottomRight.x - topLeft.x;
      const vpSpanY = topLeft.y - bottomRight.y;
      const vpCoversLarge =
        cache && (cache.bounds.spanX <= 0 || vpSpanX >= cache.bounds.spanX * 0.35 || vpSpanY >= cache.bounds.spanY * 0.35);

      const baseChunks = [];
      let baseLineD = [];
      let bgCount = 0;

      if (cache) {
        for (let b = 0; b < cache.buckets.length && bgCount < MAX_BG_CAD_SEGMENTS; b += 1) {
          const bucket = cache.buckets[b];
          if (bucket.indices.length === 0 || bucket.maxLen * ppm < 0.7) continue;

          const remaining = MAX_BG_CAD_SEGMENTS - bgCount;
          const indices = bucket.indices;
          const stride = vpCoversLarge && indices.length > remaining ? indices.length / remaining : 1;
          const limit = stride > 1 ? remaining : indices.length;

          for (let k = 0; k < limit && bgCount < MAX_BG_CAD_SEGMENTS; k += 1) {
            const idx = stride > 1 ? indices[Math.floor(k * stride)] : indices[k];
            const l = cadLines[idx];
            if (this.selected?.kind === 'cad-line' && this.selected?.id === l.id) continue;

            const minX = l.x1 < l.x2 ? l.x1 : l.x2;
            const maxX = l.x1 > l.x2 ? l.x1 : l.x2;
            if (maxX < vMinX || minX > vMaxX) continue;
            const minY = l.y1 < l.y2 ? l.y1 : l.y2;
            const maxY = l.y1 > l.y2 ? l.y1 : l.y2;
            if (maxY < vMinY || minY > vMaxY) continue;

            if (Math.hypot(l.x2 - l.x1, l.y2 - l.y1) * ppm < 0.75) continue;

            const s1 = this._worldToScreen(l.x1, l.y1, width, height);
            const s2 = this._worldToScreen(l.x2, l.y2, width, height);
            baseLineD.push(`M${s1.x.toFixed(1)} ${s1.y.toFixed(1)}L${s2.x.toFixed(1)} ${s2.y.toFixed(1)}`);
            bgCount += 1;

            if (baseLineD.length >= PATH_CHUNK_SIZE) {
              baseChunks.push(baseLineD.join(''));
              baseLineD = [];
            }
          }
        }
      }
      if (baseLineD.length > 0) {
        baseChunks.push(baseLineD.join(''));
      }

      for (const d of baseChunks) {
        frag.appendChild(
          el('path', {
            d,
            fill: 'none',
            stroke: '#cbd5e1',
            'stroke-width': 1.25,
            'stroke-linecap': 'round',
            'pointer-events': 'none',
          })
        );
      }

      // Always render measured & selected lines on top (never capped or length-culled)
      const specialIndices = new Set(cache ? cache.measuredIndices : []);
      let selectedCadLine = null;
      if (this.selected?.kind === 'cad-line' && this.selected?.id) {
        for (let i = 0; i < cadLines.length; i += 1) {
          if (cadLines[i].id === this.selected.id) {
            specialIndices.add(i);
            break;
          }
        }
      }

      const overlays = [];
      let pillCount = 0;

      for (const idx of specialIndices) {
        const l = cadLines[idx];
        if (!l) continue;
        const isSelected = this.selected?.kind === 'cad-line' && this.selected?.id === l.id;
        const hasMeas = l.measuredLengthM !== null && Number.isFinite(Number(l.measuredLengthM));
        const s1 = this._worldToScreen(l.x1, l.y1, width, height);
        const s2 = this._worldToScreen(l.x2, l.y2, width, height);
        const deltaM = hasMeas ? l.measuredLengthM - l.nominalLengthM : 0;
        const outOfTol = hasMeas && cadTolM > 0 && Math.abs(deltaM) > cadTolM;
        const stroke = isSelected ? '#38bdf8' : outOfTol ? '#f87171' : '#34d399';
        const strokeWidth = isSelected ? 4.2 : 3.0;

        overlays.push(
          el('line', {
            x1: s1.x.toFixed(1),
            y1: s1.y.toFixed(1),
            x2: s2.x.toFixed(1),
            y2: s2.y.toFixed(1),
            stroke,
            'stroke-width': strokeWidth,
            'stroke-linecap': 'round',
            'pointer-events': 'none',
          })
        );

        if (isSelected) {
          selectedCadLine = { line: l, s1, s2 };
        }

        if (this.showLabels && (isSelected || (hasMeas && pillCount < 80))) {
          const mx = (s1.x + s2.x) / 2;
          const my = (s1.y + s2.y) / 2;
          const unitSuffix = unit === 'mm' ? 'mm' : '';
          const label = hasMeas
            ? `${fmtDim(l.measuredLengthM, unit)}${unitSuffix}`
            : `CAD: ${fmtDim(l.nominalLengthM, unit)}${unitSuffix}`;
          const pillW = Math.max(54, label.length * 6.4 + 12);
          overlays.push(
            el('rect', {
              x: (mx - pillW / 2).toFixed(1),
              y: (my - 10).toFixed(1),
              width: pillW.toFixed(1),
              height: 18,
              rx: 4,
              fill: isSelected ? 'rgba(12,38,58,0.95)' : outOfTol ? 'rgba(127,29,29,0.94)' : 'rgba(6,78,59,0.94)',
              stroke,
              'stroke-width': 1,
              'pointer-events': 'none',
            }),
            el(
              'text',
              {
                x: mx.toFixed(1),
                y: (my + 3).toFixed(1),
                fill: isSelected ? '#e0f2fe' : outOfTol ? '#fecaca' : '#d1fae5',
                'font-size': 10,
                'font-weight': 700,
                'font-family': 'monospace',
                'text-anchor': 'middle',
                'pointer-events': 'none',
              },
              label
            )
          );
          if (!isSelected) pillCount += 1;
        }
      }

      for (const node of overlays) {
        frag.appendChild(node);
      }

      if (selectedCadLine) {
        const { s1, s2 } = selectedCadLine;
        frag.appendChild(
          el('circle', { cx: s1.x.toFixed(1), cy: s1.y.toFixed(1), r: 5.5, fill: '#34d399', stroke: '#080e16', 'stroke-width': 1.5, 'pointer-events': 'none' }),
          el('text', { x: (s1.x + 8).toFixed(1), y: (s1.y - 7).toFixed(1), fill: '#6ee7b7', 'font-size': 10, 'font-weight': 700, 'font-family': 'monospace', 'pointer-events': 'none' }, 'P1'),
          el('circle', { cx: s2.x.toFixed(1), cy: s2.y.toFixed(1), r: 5.5, fill: '#f59e0b', stroke: '#080e16', 'stroke-width': 1.5, 'pointer-events': 'none' }),
          el('text', { x: (s2.x + 8).toFixed(1), y: (s2.y - 7).toFixed(1), fill: '#fde68a', 'font-size': 10, 'font-weight': 700, 'font-family': 'monospace', 'pointer-events': 'none' }, 'P2')
        );
      }
    }

    // Closed polygon fill
    if (vertices.length >= 3 && summary.isClosed) {
      const pts = vertices.map((v) => {
        const s = this._worldToScreen(v.x, v.y, width, height);
        return `${s.x.toFixed(1)},${s.y.toFixed(1)}`;
      }).join(' ');
      frag.appendChild(el('polygon', { points: pts, fill: 'rgba(56, 189, 248, 0.06)', stroke: 'none' }));
    }

    // Perimeter segments
    for (let i = 0; i < segments.length && i + 1 < vertices.length; i += 1) {
      const seg = segments[i];
      const a = this._worldToScreen(vertices[i].x, vertices[i].y, width, height);
      const b = this._worldToScreen(vertices[i + 1].x, vertices[i + 1].y, width, height);
      const isSelected = this.selected?.kind === 'segment' && this.selected?.id === seg.id;

      frag.appendChild(
        el('line', {
          x1: a.x.toFixed(1),
          y1: a.y.toFixed(1),
          x2: b.x.toFixed(1),
          y2: b.y.toFixed(1),
          stroke: isSelected ? '#38bdf8' : '#e6edf6',
          'stroke-width': isSelected ? 4.5 : 3,
          'stroke-linecap': 'round',
          style: 'cursor:pointer',
          'data-pick-kind': 'segment',
          'data-pick-id': seg.id,
        })
      );

      if (this.showLabels) {
        const mx = (a.x + b.x) / 2;
        const my = (a.y + b.y) / 2;
        const label = `T${i + 1}: ${fmtDim(seg.lengthM, unit)}${unit === 'mm' ? 'mm' : ''}`;
        const pillW = Math.max(54, label.length * 6.4 + 10);
        frag.appendChild(
          el('rect', {
            x: (mx - pillW / 2).toFixed(1),
            y: (my - 10).toFixed(1),
            width: pillW.toFixed(1),
            height: 18,
            rx: 4,
            fill: 'rgba(11,17,26,0.9)',
            stroke: isSelected ? '#38bdf8' : '#2d415a',
            'stroke-width': 1,
            style: 'cursor:pointer',
            'data-pick-kind': 'segment',
            'data-pick-id': seg.id,
          }),
          el(
            'text',
            {
              x: mx.toFixed(1),
              y: (my + 3).toFixed(1),
              fill: isSelected ? '#7dd3fc' : '#e6edf6',
              'font-size': 10,
              'font-weight': 600,
              'font-family': 'monospace',
              'text-anchor': 'middle',
              'pointer-events': 'none',
            },
            label
          )
        );
      }
    }

    // Closing gap dashed indicator
    if (vertices.length >= 2 && summary.closingErrorM > 0.005) {
      const last = this._worldToScreen(vertices[vertices.length - 1].x, vertices[vertices.length - 1].y, width, height);
      const first = this._worldToScreen(vertices[0].x, vertices[0].y, width, height);
      frag.appendChild(
        el('line', {
          x1: last.x.toFixed(1),
          y1: last.y.toFixed(1),
          x2: first.x.toFixed(1),
          y2: first.y.toFixed(1),
          stroke: '#f59e0b',
          'stroke-width': 1.5,
          'stroke-dasharray': '5 5',
          'stroke-opacity': 0.75,
        })
      );
    }

    // Floor obstacles
    for (const obs of obstacles) {
      const s = this._worldToScreen(obs.x, obs.y, width, height);
      const w = Math.max(8, (Number(obs.widthM) || 0.4) * this.view.pixelsPerMeter);
      const d = Math.max(8, (Number(obs.depthM) || Number(obs.widthM) || 0.4) * this.view.pixelsPerMeter);
      const isSelected = this.selected?.kind === 'obstacle' && this.selected?.id === obs.id;

      if (obs.shape === 'circle') {
        frag.appendChild(
          el('circle', {
            cx: s.x.toFixed(1),
            cy: s.y.toFixed(1),
            r: (w / 2).toFixed(1),
            fill: 'rgba(56,189,248,0.22)',
            stroke: isSelected ? '#ffffff' : '#38bdf8',
            'stroke-width': isSelected ? 2.5 : 1.8,
            style: 'cursor:pointer',
            'data-pick-kind': 'obstacle',
            'data-pick-id': obs.id,
          })
        );
      } else {
        frag.appendChild(
          el('rect', {
            x: (s.x - w / 2).toFixed(1),
            y: (s.y - d / 2).toFixed(1),
            width: w.toFixed(1),
            height: d.toFixed(1),
            rx: 2,
            fill: 'rgba(56,189,248,0.22)',
            stroke: isSelected ? '#ffffff' : '#38bdf8',
            'stroke-width': isSelected ? 2.5 : 1.8,
            style: 'cursor:pointer',
            'data-pick-kind': 'obstacle',
            'data-pick-id': obs.id,
          })
        );
      }

      if (this.showLabels) {
        frag.appendChild(
          el(
            'text',
            {
              x: s.x.toFixed(1),
              y: (s.y + d / 2 + 12).toFixed(1),
              fill: '#7dd3fc',
              'font-size': 10,
              'font-weight': 600,
              'text-anchor': 'middle',
              'pointer-events': 'none',
            },
            obs.label || obs.type
          )
        );
      }
    }

    // Overhead elements
    for (const ov of overheads) {
      const s = this._worldToScreen(ov.x, ov.y, width, height);
      const w = Math.max(12, (Number(ov.widthM) || 0.6) * this.view.pixelsPerMeter);
      const d = Math.max(12, (Number(ov.depthM) || 0.6) * this.view.pixelsPerMeter);
      const z = Number(ov.zClearanceM) || 0;
      const alert = thresholdM > 0 && z < thresholdM;
      const isSelected = this.selected?.kind === 'overhead' && this.selected?.id === ov.id;
      const stroke = alert ? '#f87171' : '#f59e0b';
      const fill = alert ? 'rgba(248,113,113,0.16)' : 'rgba(245,158,11,0.10)';

      frag.appendChild(
        el('rect', {
          x: (s.x - w / 2).toFixed(1),
          y: (s.y - d / 2).toFixed(1),
          width: w.toFixed(1),
          height: d.toFixed(1),
          rx: 3,
          fill,
          stroke: isSelected ? '#ffffff' : stroke,
          'stroke-width': isSelected ? 2.6 : alert ? 2.3 : 1.7,
          'stroke-dasharray': '7 4',
          style: 'cursor:pointer',
          'data-pick-kind': 'overhead',
          'data-pick-id': ov.id,
        })
      );

      if (this.showLabels) {
        const zTag = `Z=${fmtDim(z, unit)}${unit === 'mm' ? 'mm' : ''}${alert ? ' !' : ''}`;
        const pillText = `${ov.label || ov.type} · ${zTag}`;
        const pillW = Math.max(72, pillText.length * 6 + 12);
        frag.appendChild(
          el('rect', {
            x: (s.x - pillW / 2).toFixed(1),
            y: (s.y - 10).toFixed(1),
            width: pillW.toFixed(1),
            height: 19,
            rx: 4,
            fill: alert ? 'rgba(127,29,29,0.92)' : 'rgba(69,26,3,0.88)',
            stroke,
            'stroke-width': 1,
            'pointer-events': 'none',
          }),
          el(
            'text',
            {
              x: s.x.toFixed(1),
              y: (s.y + 3).toFixed(1),
              fill: alert ? '#fecaca' : '#fde68a',
              'font-size': 10,
              'font-weight': 700,
              'font-family': 'monospace',
              'text-anchor': 'middle',
              'pointer-events': 'none',
            },
            pillText
          )
        );
      }
    }

    // Wall openings / accesses
    for (const op of openings) {
      const idx = Number(op.segmentIndex);
      if (!Number.isInteger(idx) || idx < 0 || idx + 1 >= vertices.length) continue;
      const ep = computeOpeningEndpoints(vertices[idx], vertices[idx + 1], op.offsetM, op.widthM);
      if (!ep) continue;
      const s1 = this._worldToScreen(ep.start.x, ep.start.y, width, height);
      const s2 = this._worldToScreen(ep.end.x, ep.end.y, width, height);
      const sm = this._worldToScreen(ep.mid.x, ep.mid.y, width, height);
      const isSelected = this.selected?.kind === 'opening' && this.selected?.id === op.id;

      frag.appendChild(
        el('line', {
          x1: s1.x.toFixed(1),
          y1: s1.y.toFixed(1),
          x2: s2.x.toFixed(1),
          y2: s2.y.toFixed(1),
          stroke: isSelected ? '#ffffff' : '#34d399',
          'stroke-width': isSelected ? 8 : 6,
          'stroke-linecap': 'round',
          style: 'cursor:pointer',
          'data-pick-kind': 'opening',
          'data-pick-id': op.id,
        })
      );

      if (this.showLabels) {
        frag.appendChild(
          el(
            'text',
            {
              x: sm.x.toFixed(1),
              y: (sm.y + 16).toFixed(1),
              fill: '#6ee7b7',
              'font-size': 9.5,
              'font-weight': 600,
              'text-anchor': 'middle',
              'pointer-events': 'none',
            },
            `${op.label || op.type} (${fmtDim(ep.actualWidthM, unit)}${unit === 'mm' ? 'mm' : ''})`
          )
        );
      }
    }

    // Ghost preview vector
    if (this.preview && Number.isFinite(this.preview.lengthM) && this.preview.lengthM > 0) {
      const startW = vertices[vertices.length - 1] || { x: 0, y: 0 };
      const rad = (Number(this.preview.angleDeg) || 0) * (Math.PI / 180);
      const endW = {
        x: startW.x + this.preview.lengthM * Math.cos(rad),
        y: startW.y + this.preview.lengthM * Math.sin(rad),
      };
      const a = this._worldToScreen(startW.x, startW.y, width, height);
      const b = this._worldToScreen(endW.x, endW.y, width, height);
      frag.appendChild(
        el('line', {
          x1: a.x.toFixed(1),
          y1: a.y.toFixed(1),
          x2: b.x.toFixed(1),
          y2: b.y.toFixed(1),
          stroke: '#38bdf8',
          'stroke-width': 2.2,
          'stroke-dasharray': '6 4',
          'pointer-events': 'none',
        }),
        el('circle', { cx: b.x.toFixed(1), cy: b.y.toFixed(1), r: 4, fill: '#38bdf8', 'pointer-events': 'none' })
      );
    }

    // Vertices
    vertices.forEach((v, idx) => {
      const s = this._worldToScreen(v.x, v.y, width, height);
      const isLast = idx === vertices.length - 1;
      frag.appendChild(
        el('circle', {
          cx: s.x.toFixed(1),
          cy: s.y.toFixed(1),
          r: isLast ? 5 : 3.5,
          fill: idx === 0 ? '#34d399' : isLast ? '#38bdf8' : '#e6edf6',
          stroke: '#080e16',
          'stroke-width': 1.5,
          'pointer-events': 'none',
        })
      );
      if (this.showLabels && (idx < vertices.length - 1 || !summary.isClosed)) {
        frag.appendChild(
          el(
            'text',
            {
              x: (s.x + 7).toFixed(1),
              y: (s.y - 7).toFixed(1),
              fill: '#93a4bc',
              'font-size': 9.5,
              'font-family': 'monospace',
              'pointer-events': 'none',
            },
            `V${idx}`
          )
        );
      }
    });

    this.svg.replaceChildren(frag);
  }
}
