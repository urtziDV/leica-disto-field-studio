import { computeVertices, computeOpeningEndpoints, summarizeProject } from './survey-geometry.js';

function esc(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function fmtDim(meters, unit) {
  if (!Number.isFinite(Number(meters))) return '—';
  return unit === 'mm' ? `${Math.round(meters * 1000)} mm` : `${Number(meters).toFixed(2)} m`;
}

export function generateTechnicalSvg(project) {
  const unit = project?.unit === 'm' ? 'm' : 'mm';
  const segments = Array.isArray(project?.segments) ? project.segments : [];
  const obstacles = Array.isArray(project?.obstacles) ? project.obstacles : [];
  const overheads = Array.isArray(project?.overheads) ? project.overheads : [];
  const openings = Array.isArray(project?.openings) ? project.openings : [];
  const thresholdM = Number(project?.minClearanceThresholdM) || 0;

  const { vertices } = computeVertices(segments);
  const summary = summarizeProject(project);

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
  for (const obs of obstacles) {
    const hw = (Number(obs.widthM) || 0.4) / 2;
    const hd = (obs.shape === 'circle' ? Number(obs.widthM) || 0.4 : Number(obs.depthM) || 0.4) / 2;
    include(obs.x - hw, obs.y - hd);
    include(obs.x + hw, obs.y + hd);
  }
  for (const ov of overheads) {
    const hw = (Number(ov.widthM) || 0.5) / 2;
    const hd = (Number(ov.depthM) || 0.5) / 2;
    include(ov.x - hw, ov.y - hd);
    include(ov.x + hw, ov.y + hd);
  }
  const cad = project?.cadImport;
  if (cad) {
    for (const l of cad.lines || []) {
      include(l.x1, l.y1);
      include(l.x2, l.y2);
    }
    for (const c of cad.circles || []) {
      include(c.cx - c.radiusM, c.cy - c.radiusM);
      include(c.cx + c.radiusM, c.cy + c.radiusM);
    }
    for (const a of cad.arcs || []) {
      include(a.cx - a.radiusM, a.cy - a.radiusM);
      include(a.cx + a.radiusM, a.cy + a.radiusM);
    }
  }

  if (!Number.isFinite(minX)) {
    minX = 0;
    maxX = 10;
    minY = 0;
    maxY = 6;
  }

  const worldW = Math.max(maxX - minX, 2);
  const worldH = Math.max(maxY - minY, 2);
  const svgW = 1200;
  const svgH = 850;
  const headerH = 44;
  const footerH = 110;
  const pad = 64;
  const drawW = svgW - pad * 2;
  const drawH = svgH - headerH - footerH - pad * 2;
  const scale = Math.min(drawW / worldW, drawH / worldH);

  const offsetX = pad + (drawW - worldW * scale) / 2 - minX * scale;
  const offsetY = headerH + pad + (drawH - worldH * scale) / 2 + maxY * scale;

  const tx = (x) => (offsetX + x * scale).toFixed(2);
  const ty = (y) => (offsetY - y * scale).toFixed(2);

  const parts = [];
  parts.push(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${svgW} ${svgH}" width="${svgW}" height="${svgH}" font-family="system-ui, -apple-system, Segoe UI, sans-serif">`,
    `<rect x="0" y="0" width="${svgW}" height="${svgH}" fill="#ffffff"/>`,
    `<rect x="16" y="16" width="${svgW - 32}" height="${svgH - 32}" fill="none" stroke="#1e293b" stroke-width="2"/>`,
    `<text x="32" y="42" font-size="18" font-weight="700" fill="#0f172a">${esc(project?.name || 'Plano técnico Leica DISTO')}</text>`,
    `<text x="${svgW - 32}" y="42" font-size="12" text-anchor="end" fill="#475569">Modo: ${project?.mode === 'vivienda' ? 'Vivienda / Arquitectura' : 'Nave / Robótica'} · Unidades: ${unit}</text>`,
    `<line x1="16" y1="54" x2="${svgW - 16}" y2="54" stroke="#cbd5e1" stroke-width="1"/>`
  );

  // Imported DXF overlay
  if (cad) {
    const cadTolM = Number.isFinite(Number(project?.cadToleranceM)) ? Number(project.cadToleranceM) : 0.02;
    for (const c of cad.circles || []) {
      parts.push(`<circle cx="${tx(c.cx)}" cy="${ty(c.cy)}" r="${(c.radiusM * scale).toFixed(2)}" fill="none" stroke="#64748b" stroke-width="1.3"/>`);
    }
    for (const a of cad.arcs || []) {
      const r = a.radiusM * scale;
      const startR = (a.startAngleDeg * Math.PI) / 180;
      const endR = (a.endAngleDeg * Math.PI) / 180;
      let sweep = a.endAngleDeg - a.startAngleDeg;
      while (sweep < 0) sweep += 360;
      const largeArc = sweep > 180 ? 1 : 0;
      const x1 = tx(a.cx + a.radiusM * Math.cos(startR));
      const y1 = ty(a.cy + a.radiusM * Math.sin(startR));
      const x2 = tx(a.cx + a.radiusM * Math.cos(endR));
      const y2 = ty(a.cy + a.radiusM * Math.sin(endR));
      parts.push(`<path d="M ${x1} ${y1} A ${r.toFixed(2)} ${r.toFixed(2)} 0 ${largeArc} 0 ${x2} ${y2}" fill="none" stroke="#64748b" stroke-width="1.3"/>`);
    }
    for (const l of cad.lines || []) {
      const hasMeas = l.measuredLengthM !== null && Number.isFinite(Number(l.measuredLengthM));
      const deltaM = hasMeas ? l.measuredLengthM - l.nominalLengthM : 0;
      const alert = hasMeas && cadTolM > 0 && Math.abs(deltaM) > cadTolM;
      const stroke = !hasMeas ? '#475569' : alert ? '#dc2626' : '#059669';
      parts.push(`<line x1="${tx(l.x1)}" y1="${ty(l.y1)}" x2="${tx(l.x2)}" y2="${ty(l.y2)}" stroke="${stroke}" stroke-width="${hasMeas ? '2.8' : '1.4'}"/>`);
      if (hasMeas) {
        const mx = (Number(tx(l.x1)) + Number(tx(l.x2))) / 2;
        const my = (Number(ty(l.y1)) + Number(ty(l.y2))) / 2;
        const label = fmtDim(l.measuredLengthM, unit);
        parts.push(
          `<rect x="${(mx - 34).toFixed(1)}" y="${(my - 9).toFixed(1)}" width="68" height="17" rx="3" fill="#ffffff" stroke="${stroke}" stroke-width="0.9"/>` +
          `<text x="${mx.toFixed(1)}" y="${(my + 3).toFixed(1)}" font-size="9.5" font-weight="700" text-anchor="middle" fill="${stroke}">${esc(label)}</text>`
        );
      }
    }
  }

  // Perimeter
  if (vertices.length >= 2) {
    const pts = vertices.map((v) => `${tx(v.x)},${ty(v.y)}`).join(' ');
    if (summary.isClosed) {
      parts.push(`<polygon points="${pts}" fill="#f8fafc" stroke="#0f172a" stroke-width="3" stroke-linejoin="round"/>`);
    } else {
      parts.push(`<polyline points="${pts}" fill="none" stroke="#0f172a" stroke-width="3" stroke-linejoin="round"/>`);
    }

    for (let i = 0; i < segments.length && i + 1 < vertices.length; i += 1) {
      const a = vertices[i];
      const b = vertices[i + 1];
      const mx = (Number(tx(a.x)) + Number(tx(b.x))) / 2;
      const my = (Number(ty(a.y)) + Number(ty(b.y))) / 2;
      const seg = segments[i];
      parts.push(
        `<g><rect x="${(mx - 38).toFixed(1)}" y="${(my - 10).toFixed(1)}" width="76" height="19" rx="4" fill="#ffffff" stroke="#cbd5e1" stroke-width="0.8"/>` +
        `<text x="${mx.toFixed(1)}" y="${(my + 3.5).toFixed(1)}" font-size="10.5" font-weight="600" text-anchor="middle" fill="#0f172a">${esc(fmtDim(seg.lengthM, unit))}</text></g>`
      );
    }
  }

  // Obstacles
  for (const obs of obstacles) {
    const w = Math.max(0.05, Number(obs.widthM) || 0.4) * scale;
    const d = Math.max(0.05, Number(obs.depthM) || Number(obs.widthM) || 0.4) * scale;
    const cx = Number(tx(obs.x));
    const cy = Number(ty(obs.y));
    if (obs.shape === 'circle') {
      parts.push(`<circle cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="${(w / 2).toFixed(1)}" fill="#cffafe" stroke="#0e7490" stroke-width="1.8"/>`);
    } else {
      parts.push(`<rect x="${(cx - w / 2).toFixed(1)}" y="${(cy - d / 2).toFixed(1)}" width="${w.toFixed(1)}" height="${d.toFixed(1)}" fill="#cffafe" stroke="#0e7490" stroke-width="1.8"/>`);
    }
    parts.push(`<text x="${cx.toFixed(1)}" y="${(cy + d / 2 + 13).toFixed(1)}" font-size="10" text-anchor="middle" fill="#0e7490" font-weight="600">${esc(obs.label || obs.type)}</text>`);
  }

  // Overheads
  for (const ov of overheads) {
    const w = Math.max(0.1, Number(ov.widthM) || 0.6) * scale;
    const d = Math.max(0.1, Number(ov.depthM) || 0.6) * scale;
    const cx = Number(tx(ov.x));
    const cy = Number(ty(ov.y));
    const z = Number(ov.zClearanceM) || 0;
    const alert = thresholdM > 0 && z < thresholdM;
    const stroke = alert ? '#dc2626' : '#d97706';
    const fill = alert ? 'rgba(220,38,38,0.12)' : 'rgba(217,119,6,0.10)';
    parts.push(
      `<rect x="${(cx - w / 2).toFixed(1)}" y="${(cy - d / 2).toFixed(1)}" width="${w.toFixed(1)}" height="${d.toFixed(1)}" fill="${fill}" stroke="${stroke}" stroke-width="2" stroke-dasharray="7 5"/>`,
      `<text x="${cx.toFixed(1)}" y="${(cy - 3).toFixed(1)}" font-size="10.5" text-anchor="middle" fill="${stroke}" font-weight="700">${esc(ov.label || ov.type)}</text>`,
      `<text x="${cx.toFixed(1)}" y="${(cy + 11).toFixed(1)}" font-size="10" text-anchor="middle" fill="${stroke}">Z=${esc(fmtDim(z, unit))}${alert ? ' !' : ''}</text>`
    );
  }

  // Openings
  for (const op of openings) {
    const idx = Number(op.segmentIndex);
    if (!Number.isInteger(idx) || idx < 0 || idx + 1 >= vertices.length) continue;
    const ep = computeOpeningEndpoints(vertices[idx], vertices[idx + 1], op.offsetM, op.widthM);
    if (!ep) continue;
    parts.push(
      `<line x1="${tx(ep.start.x)}" y1="${ty(ep.start.y)}" x2="${tx(ep.end.x)}" y2="${ty(ep.end.y)}" stroke="#059669" stroke-width="6" stroke-linecap="round"/>`,
      `<text x="${tx(ep.mid.x)}" y="${(Number(ty(ep.mid.y)) + 16).toFixed(1)}" font-size="10" text-anchor="middle" fill="#047857" font-weight="600">${esc(op.label || op.type)} (${esc(fmtDim(ep.actualWidthM, unit))})</text>`
    );
  }

  // Title block / footer
  const fy = svgH - footerH;
  const clearanceText =
    summary.minClearanceM !== null
      ? `${fmtDim(summary.minClearanceM, unit)} (${summary.clearanceViolations.length} alertas < ${fmtDim(thresholdM, unit)})`
      : 'Sin elementos aéreos';
  parts.push(
    `<line x1="16" y1="${fy}" x2="${svgW - 16}" y2="${fy}" stroke="#1e293b" stroke-width="1.5"/>`,
    `<rect x="16" y="${fy}" width="${svgW - 32}" height="${footerH - 16}" fill="#f8fafc"/>`,
    `<text x="34" y="${fy + 28}" font-size="12" font-weight="700" fill="#0f172a">SUPERFICIE ÚTIL</text>`,
    `<text x="34" y="${fy + 52}" font-size="18" font-weight="700" fill="#0284c7">${summary.areaM2.toFixed(2)} m²</text>`,
    `<text x="230" y="${fy + 28}" font-size="12" font-weight="700" fill="#0f172a">PERÍMETRO</text>`,
    `<text x="230" y="${fy + 52}" font-size="16" font-weight="600" fill="#0f172a">${esc(fmtDim(summary.perimeterM, unit))}</text>`,
    `<text x="410" y="${fy + 28}" font-size="12" font-weight="700" fill="#0f172a">ENVOLVENTE (L × A)</text>`,
    `<text x="410" y="${fy + 52}" font-size="16" font-weight="600" fill="#0f172a">${esc(fmtDim(summary.boundingBox.widthM, unit))} × ${esc(fmtDim(summary.boundingBox.heightM, unit))}</text>`,
    `<text x="690" y="${fy + 28}" font-size="12" font-weight="700" fill="#0f172a">GÁLIBO Z_min</text>`,
    `<text x="690" y="${fy + 52}" font-size="14" font-weight="700" fill="${summary.clearanceViolations.length > 0 ? '#dc2626' : '#059669'}">${esc(clearanceText)}</text>`,
    `<text x="34" y="${fy + 80}" font-size="10.5" fill="#475569">Error de cierre: ${esc(fmtDim(summary.closingErrorM, unit))} · Techo/Cubierta: ${esc(fmtDim(project?.ceilingHeightM, unit))} · Generado con Leica DISTO X4-1 Field Studio</text>`,
    `</svg>`
  );

  return parts.join('\n');
}
