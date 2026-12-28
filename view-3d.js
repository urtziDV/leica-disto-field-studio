import { buildScene3D } from './mesh-3d.js';

const DEG_TO_RAD = Math.PI / 180;
const MIN_PITCH_DEG = 2;
const MAX_PITCH_DEG = 89;
const MIN_DISTANCE = 1.2;
const MAX_DISTANCE = 250;
const NEAR_CLIP = 0.1;

function clamp(val, min, max) {
  return Math.max(min, Math.min(max, val));
}

function hexToRgb(hex) {
  const clean = String(hex || '#94a3b8').replace('#', '');
  if (clean.length === 3) {
    return {
      r: parseInt(clean[0] + clean[0], 16),
      g: parseInt(clean[1] + clean[1], 16),
      b: parseInt(clean[2] + clean[2], 16),
    };
  }
  const n = parseInt(clean.slice(0, 6), 16);
  if (!Number.isFinite(n)) return { r: 148, g: 163, b: 184 };
  return { r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255 };
}

function sub(a, b) {
  return { x: a.x - b.x, y: a.y - b.y, z: a.z - b.z };
}

function dot(a, b) {
  return a.x * b.x + a.y * b.y + a.z * b.z;
}

function cross(a, b) {
  return {
    x: a.y * b.z - a.z * b.y,
    y: a.z * b.x - a.x * b.z,
    z: a.x * b.y - a.y * b.x,
  };
}

function normalize(v) {
  const len = Math.hypot(v.x, v.y, v.z);
  if (!Number.isFinite(len) || len < 1e-8) return { x: 0, y: 0, z: 1 };
  return { x: v.x / len, y: v.y / len, z: v.z / len };
}

function computeFaceNormal(verts) {
  if (!verts || verts.length < 3) return { x: 0, y: 0, z: 1 };
  const e1 = sub(verts[1], verts[0]);
  const e2 = sub(verts[2], verts[0]);
  return normalize(cross(e1, e2));
}

const LIGHT_DIR = normalize({ x: -0.45, y: -0.55, z: 0.7 });

export class SurveyView3D {
  constructor(canvas, options = {}) {
    this.canvas = canvas;
    this.ctx = canvas ? canvas.getContext('2d') : null;
    this.project = null;
    this.scene = null;

    this.camera = {
      yawDeg: -42,
      pitchDeg: 32,
      distance: 18,
      targetX: 0,
      targetY: 0,
      targetZ: 1.5,
      fovDeg: 45,
    };

    this.options = {
      wireframe: false,
      wallOpacity: 0.35,
      showClearancePlane: true,
      extrudeDxfLines: false,
      showFloorGrid: true,
      showLabels: true,
      ...options,
    };

    this._drag = null;
    this._bindEvents();
  }

  _maxDistance() {
    return Math.max(MAX_DISTANCE, (this.scene?.bounds?.radius || 10) * 14);
  }

  _bindEvents() {
    if (!this.canvas) return;

    this.canvas.addEventListener('contextmenu', (e) => e.preventDefault());

    this.canvas.addEventListener('pointerdown', (e) => {
      if (e.button !== 0 && e.button !== 2) return;
      this.canvas.setPointerCapture(e.pointerId);
      const isPan = e.button === 2 || e.shiftKey;
      this._drag = {
        pointerId: e.pointerId,
        mode: isPan ? 'pan' : 'orbit',
        lastX: e.clientX,
        lastY: e.clientY,
      };
      this.canvas.style.cursor = 'grabbing';
    });

    this.canvas.addEventListener('pointermove', (e) => {
      if (!this._drag || this._drag.pointerId !== e.pointerId) return;
      const dx = e.clientX - this._drag.lastX;
      const dy = e.clientY - this._drag.lastY;
      this._drag.lastX = e.clientX;
      this._drag.lastY = e.clientY;

      if (this._drag.mode === 'orbit') {
        this.camera.yawDeg -= dx * 0.45;
        this.camera.pitchDeg = clamp(this.camera.pitchDeg + dy * 0.38, MIN_PITCH_DEG, MAX_PITCH_DEG);
      } else {
        const basis = this._getCameraBasis();
        const panScale = this.camera.distance * 0.0018;
        this.camera.targetX -= basis.right.x * dx * panScale - basis.up.x * dy * panScale;
        this.camera.targetY -= basis.right.y * dx * panScale - basis.up.y * dy * panScale;
        this.camera.targetZ -= basis.right.z * dx * panScale - basis.up.z * dy * panScale;
      }
      this.render();
    });

    const endDrag = (e) => {
      if (this._drag && this._drag.pointerId === e.pointerId) {
        this._drag = null;
        this.canvas.style.cursor = 'grab';
      }
    };

    this.canvas.addEventListener('pointerup', endDrag);
    this.canvas.addEventListener('pointercancel', endDrag);

    this.canvas.addEventListener(
      'wheel',
      (e) => {
        e.preventDefault();
        const factor = e.deltaY > 0 ? 1.12 : 1 / 1.12;
        this.camera.distance = clamp(this.camera.distance * factor, MIN_DISTANCE, this._maxDistance());
        this.render();
      },
      { passive: false }
    );
  }

  _rebuildScene() {
    if (!this.project) {
      this.scene = null;
      return;
    }
    this.scene = buildScene3D(this.project, {
      extrudeDxfLines: this.options.extrudeDxfLines,
      showClearancePlane: this.options.showClearancePlane,
    });
  }

  setProject(project, { fit = false } = {}) {
    this.project = project;
    this._rebuildScene();
    if (fit) this.fitToScene();
    else this.render();
  }

  setOptions(patch = {}) {
    const needsRebuild =
      ('extrudeDxfLines' in patch && patch.extrudeDxfLines !== this.options.extrudeDxfLines) ||
      ('showClearancePlane' in patch && patch.showClearancePlane !== this.options.showClearancePlane);
    Object.assign(this.options, patch);
    if (needsRebuild) this._rebuildScene();
    this.render();
  }

  setPreset(preset) {
    if (preset === 'iso') {
      this.camera.yawDeg = -42;
      this.camera.pitchDeg = 32;
    } else if (preset === 'top') {
      this.camera.yawDeg = -90;
      this.camera.pitchDeg = 89;
    } else if (preset === 'front') {
      this.camera.yawDeg = -90;
      this.camera.pitchDeg = 6;
    } else if (preset === 'side') {
      this.camera.yawDeg = 0;
      this.camera.pitchDeg = 6;
    }
    this.fitToScene();
  }

  zoom(factor) {
    if (!Number.isFinite(factor) || factor <= 0) return;
    this.camera.distance = clamp(this.camera.distance / factor, MIN_DISTANCE, this._maxDistance());
    this.render();
  }

  fitToScene() {
    if (!this.scene) {
      this.render();
      return;
    }
    const b = this.scene.bounds;
    this.camera.targetX = b.centerX;
    this.camera.targetY = b.centerY;
    this.camera.targetZ = Math.max(0.8, b.centerZ * 0.85);
    const halfFov = (this.camera.fovDeg * DEG_TO_RAD) / 2;
    const dist = (b.radius / Math.sin(halfFov)) * 1.18;
    this.camera.distance = clamp(dist, MIN_DISTANCE, this._maxDistance());
    this.render();
  }

  _getCameraBasis() {
    const yaw = this.camera.yawDeg * DEG_TO_RAD;
    const pitch = this.camera.pitchDeg * DEG_TO_RAD;
    const target = {
      x: this.camera.targetX,
      y: this.camera.targetY,
      z: this.camera.targetZ,
    };
    const eye = {
      x: target.x + this.camera.distance * Math.cos(pitch) * Math.cos(yaw),
      y: target.y + this.camera.distance * Math.cos(pitch) * Math.sin(yaw),
      z: target.z + this.camera.distance * Math.sin(pitch),
    };
    const forward = normalize(sub(target, eye));
    let worldUp = { x: 0, y: 0, z: 1 };
    let r = cross(forward, worldUp);
    if (Math.hypot(r.x, r.y, r.z) < 1e-4) {
      worldUp = { x: 0, y: 1, z: 0 };
      r = cross(forward, worldUp);
    }
    const right = normalize(r);
    const up = normalize(cross(right, forward));
    return { eye, target, forward, right, up };
  }

  _projectPoint(p, basis, cx, cy, focal) {
    const rel = sub(p, basis.eye);
    const vz = dot(rel, basis.forward);
    if (vz <= NEAR_CLIP) return null;
    const vx = dot(rel, basis.right);
    const vy = dot(rel, basis.up);
    return {
      x: cx + (vx / vz) * focal,
      y: cy - (vy / vz) * focal,
      z: vz,
    };
  }

  _resizeCanvas() {
    const rect = this.canvas.getBoundingClientRect();
    const cssW = Math.max(1, Math.round(rect.width));
    const cssH = Math.max(1, Math.round(rect.height));
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const targetW = Math.round(cssW * dpr);
    const targetH = Math.round(cssH * dpr);
    if (this.canvas.width !== targetW || this.canvas.height !== targetH) {
      this.canvas.width = targetW;
      this.canvas.height = targetH;
    }
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    return { width: cssW, height: cssH };
  }

  _drawLine3D(ctx, p1, p2, basis, cx, cy, focal) {
    const a = this._projectPoint(p1, basis, cx, cy, focal);
    const b = this._projectPoint(p2, basis, cx, cy, focal);
    if (!a || !b) return;
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();
  }

  _drawFloorGrid(ctx, bounds, basis, cx, cy, focal) {
    const span = Math.max(bounds.maxX - bounds.minX, bounds.maxY - bounds.minY, 8);
    const raw = span / 16;
    const pow = 10 ** Math.floor(Math.log10(raw));
    const norm = raw / pow;
    const step = norm <= 1 ? pow : norm <= 2 ? 2 * pow : norm <= 5 ? 5 * pow : 10 * pow;
    const pad = step * 3;
    const minX = Math.floor((bounds.minX - pad) / step) * step;
    const maxX = Math.ceil((bounds.maxX + pad) / step) * step;
    const minY = Math.floor((bounds.minY - pad) / step) * step;
    const maxY = Math.ceil((bounds.maxY + pad) / step) * step;

    ctx.lineWidth = 0.8;
    const regularLines = [];
    const axisLines = [];
    let countX = 0;
    for (let x = minX; x <= maxX + step * 0.1 && countX < 60; x += step, countX += 1) {
      const target = Math.abs(x) < 1e-6 ? axisLines : regularLines;
      target.push([{ x, y: minY, z: 0 }, { x, y: maxY, z: 0 }, 'rgba(56, 189, 248, 0.35)']);
    }
    let countY = 0;
    for (let y = minY; y <= maxY + step * 0.1 && countY < 60; y += step, countY += 1) {
      const target = Math.abs(y) < 1e-6 ? axisLines : regularLines;
      target.push([{ x: minX, y, z: 0 }, { x: maxX, y, z: 0 }, 'rgba(248, 113, 113, 0.35)']);
    }

    if (regularLines.length > 0) {
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.13)';
      ctx.beginPath();
      for (let i = 0; i < regularLines.length; i += 1) {
        const a = this._projectPoint(regularLines[i][0], basis, cx, cy, focal);
        const b = this._projectPoint(regularLines[i][1], basis, cx, cy, focal);
        if (!a || !b) continue;
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x, b.y);
      }
      ctx.stroke();
    }

    for (let i = 0; i < axisLines.length; i += 1) {
      ctx.strokeStyle = axisLines[i][2];
      this._drawLine3D(ctx, axisLines[i][0], axisLines[i][1], basis, cx, cy, focal);
    }
  }

  _drawAxisTriad(ctx, bounds, basis, cx, cy, focal) {
    const distFromOrigin = Math.hypot(bounds.centerX, bounds.centerY);
    const farFromOrigin = distFromOrigin > bounds.radius * 3;
    const origin = farFromOrigin
      ? { x: bounds.minX, y: bounds.minY, z: 0 }
      : { x: 0, y: 0, z: 0 };
    const len = clamp(bounds.radius * 0.12, 1.0, 12.0);
    const axes = [
      { to: { x: origin.x + len, y: origin.y, z: origin.z }, color: '#f87171', label: 'X' },
      { to: { x: origin.x, y: origin.y + len, z: origin.z }, color: '#34d399', label: 'Y' },
      { to: { x: origin.x, y: origin.y, z: origin.z + len }, color: '#38bdf8', label: 'Z' },
    ];
    ctx.font = 'bold 11px ui-monospace, SFMono-Regular, Menlo, monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (const ax of axes) {
      ctx.strokeStyle = ax.color;
      ctx.lineWidth = 2;
      this._drawLine3D(ctx, origin, ax.to, basis, cx, cy, focal);
      const tip = this._projectPoint(ax.to, basis, cx, cy, focal);
      if (tip) {
        ctx.fillStyle = ax.color;
        ctx.fillText(ax.label, tip.x + 6, tip.y - 6);
      }
    }
  }

  render() {
    if (!this.canvas || !this.ctx) return;
    if (this.canvas.hidden) return;
    const { width, height } = this._resizeCanvas();
    const ctx = this.ctx;

    // Background gradient matching dark Field Studio theme
    const grad = ctx.createLinearGradient(0, 0, 0, height);
    grad.addColorStop(0, '#070d16');
    grad.addColorStop(1, '#0d1828');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, width, height);

    if (!this.scene) {
      ctx.fillStyle = '#93a4bc';
      ctx.font = '13px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('Sin geometría para mostrar en 3D.', width / 2, height / 2);
      return;
    }

    const cx = width / 2;
    const cy = height / 2;
    const focal = (Math.min(width, height) * 0.5) / Math.tan((this.camera.fovDeg * DEG_TO_RAD) / 2);
    const basis = this._getCameraBasis();

    // Floor grid
    if (this.options.showFloorGrid) {
      this._drawFloorGrid(ctx, this.scene.bounds, basis, cx, cy, focal);
    }

    // Floor/DXF edges batched by (color, width) for fast Canvas 2D stroking
    const edgeBatches = new Map();
    for (const edge of this.scene.edges) {
      const color = edge.color || '#64748b';
      const w = edge.width || 1;
      const key = `${color}|${w}`;
      let batch = edgeBatches.get(key);
      if (!batch) {
        batch = { color, width: w, edges: [] };
        edgeBatches.set(key, batch);
      }
      batch.edges.push(edge);
    }
    for (const batch of edgeBatches.values()) {
      ctx.strokeStyle = batch.color;
      ctx.lineWidth = batch.width;
      ctx.beginPath();
      for (let i = 0; i < batch.edges.length; i += 1) {
        const edge = batch.edges[i];
        const a = this._projectPoint({ x: edge.x1, y: edge.y1, z: edge.z1 }, basis, cx, cy, focal);
        const b = this._projectPoint({ x: edge.x2, y: edge.y2, z: edge.z2 }, basis, cx, cy, focal);
        if (!a || !b) continue;
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x, b.y);
      }
      ctx.stroke();
    }

    // Project & depth-sort faces (Painter's algorithm)
    const drawList = [];
    for (const face of this.scene.faces) {
      const verts = face.vertices;
      if (!verts || verts.length < 3) continue;
      const proj = [];
      let sumDepth = 0;
      let valid = true;
      for (const v of verts) {
        const pv = this._projectPoint(v, basis, cx, cy, focal);
        if (!pv) {
          valid = false;
          break;
        }
        proj.push(pv);
        sumDepth += pv.z;
      }
      if (!valid) continue;

      const avgDepth = sumDepth / proj.length;
      const normal = computeFaceNormal(verts);
      const ndotl = Math.abs(dot(normal, LIGHT_DIR));
      const shade = 0.58 + 0.42 * ndotl;

      drawList.push({
        face,
        proj,
        depth: avgDepth + (face.group === 'SUELO' ? 500 : 0),
        shade,
      });
    }

    drawList.sort((a, b) => b.depth - a.depth);

    for (const item of drawList) {
      const { face, proj, shade } = item;
      ctx.beginPath();
      ctx.moveTo(proj[0].x, proj[0].y);
      for (let i = 1; i < proj.length; i += 1) {
        ctx.lineTo(proj[i].x, proj[i].y);
      }
      ctx.closePath();

      const alpha = face.translucent
        ? clamp(this.options.wallOpacity, 0.05, 0.98)
        : Number.isFinite(face.opacity)
          ? face.opacity
          : 0.9;

      if (!this.options.wireframe) {
        const rgb = hexToRgb(face.color || '#94a3b8');
        const r = Math.min(255, Math.round(rgb.r * shade));
        const g = Math.min(255, Math.round(rgb.g * shade));
        const b = Math.min(255, Math.round(rgb.b * shade));
        ctx.fillStyle = `rgba(${r}, ${g}, ${b}, ${alpha})`;
        ctx.fill();
      }

      ctx.strokeStyle = this.options.wireframe
        ? face.isGuide
          ? 'rgba(248, 113, 113, 0.65)'
          : face.color || '#cbd5e1'
        : face.stroke || 'rgba(226, 232, 240, 0.45)';
      ctx.lineWidth = face.isGuide ? 1.2 : this.options.wireframe ? 1.05 : 0.9;
      if (face.isGuide) ctx.setLineDash([5, 4]);
      else ctx.setLineDash([]);
      ctx.stroke();
    }
    ctx.setLineDash([]);

    // Vertical drop lines from overhead elements to Z=0
    if (this.scene.dropLines.length > 0) {
      ctx.setLineDash([4, 4]);
      ctx.lineWidth = 1.1;
      for (const dl of this.scene.dropLines) {
        ctx.strokeStyle = dl.alert ? 'rgba(248, 113, 113, 0.85)' : 'rgba(245, 158, 11, 0.65)';
        this._drawLine3D(
          ctx,
          { x: dl.x1, y: dl.y1, z: dl.z1 },
          { x: dl.x2, y: dl.y2, z: dl.z2 },
          basis,
          cx,
          cy,
          focal
        );
      }
      ctx.setLineDash([]);
    }

    // World origin axis triad (shifted to bounds corner when far from origin)
    this._drawAxisTriad(ctx, this.scene.bounds, basis, cx, cy, focal);

    // Floating labels
    if (this.options.showLabels && this.scene.labels.length > 0) {
      ctx.font = '600 11px system-ui, -apple-system, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      for (const lbl of this.scene.labels) {
        const pt = this._projectPoint({ x: lbl.x, y: lbl.y, z: lbl.z }, basis, cx, cy, focal);
        if (!pt || pt.x < -80 || pt.x > width + 80 || pt.y < -40 || pt.y > height + 40) continue;
        const text = String(lbl.text || '');
        const metrics = ctx.measureText(text);
        const pw = metrics.width + 10;
        const ph = 18;
        ctx.fillStyle = lbl.alert ? 'rgba(127, 29, 29, 0.9)' : 'rgba(11, 17, 26, 0.82)';
        ctx.strokeStyle = lbl.alert ? '#f87171' : 'rgba(148, 163, 184, 0.45)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.roundRect(pt.x - pw / 2, pt.y - ph / 2, pw, ph, 4);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = lbl.alert ? '#fecaca' : '#e6edf6';
        ctx.fillText(text, pt.x, pt.y + 0.5);
      }
    }

    // HUD hint
    ctx.font = '11px ui-monospace, SFMono-Regular, Menlo, monospace';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'bottom';
    ctx.fillStyle = 'rgba(147, 164, 188, 0.8)';
    ctx.fillText(
      `Arrastrar: orbitar · Shift/Btn der.: desplazar · Rueda: zoom · H=${this.scene.wallHeightM.toFixed(2)} m`,
      10,
      height - 8
    );
  }
}
