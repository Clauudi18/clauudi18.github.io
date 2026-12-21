/* ============================================================
   Maniquí interactivo de la página Work
   - Dibuja un busto de sastre en SVG (aspecto 3D con degradados).
   - Reparte el torso en N trozos irregulares (Voronoi con bordes ondulados),
     de forma automática según el número de secciones de data/mannequin.json.
   - Hover: el trozo cambia de color y su título se resalta.
   - Clic / Enter: se abre una ventana con título, descripción y fotos.
   Sin librerías externas.
   ============================================================ */
(function () {
  'use strict';

  const CX = 500;                 // eje central del maniquí
  const TOP = 112, HEM = 662;     // altura del torso (de la base del cuello al bajo)
  const BBOX = { x0: 330, x1: 670, y0: 20, y1: 690 };
  // Contorno del busto (trazado de la ilustración elegida)
  const SIL_D = 'M481,44 L473,48 L466,55 L463,61 L460,86 L457,95 L450,103 L436,111 L427,113 L422,116 L411,119 L406,122 L392,126 L390,128 L381,131 L375,137 L371,145 L371,167 L375,186 L381,199 L382,205 L388,217 L394,225 L395,246 L398,263 L405,278 L410,284 L411,290 L415,298 L416,305 L426,335 L426,340 L432,367 L431,374 L426,388 L401,428 L387,458 L386,464 L381,476 L381,481 L378,491 L376,509 L376,527 L382,574 L385,582 L392,614 L399,635 L412,647 L437,653 L442,652 L456,655 L486,657 L492,663 L499,666 L506,667 L519,664 L528,656 L570,652 L595,646 L606,636 L610,628 L618,599 L618,593 L624,571 L624,562 L628,539 L628,513 L626,500 L617,464 L614,459 L611,449 L601,428 L576,385 L575,360 L579,344 L579,339 L584,324 L585,316 L589,306 L590,298 L595,284 L601,276 L607,264 L611,248 L609,221 L612,217 L613,212 L617,205 L618,199 L623,189 L629,165 L629,151 L626,143 L617,133 L612,130 L568,114 L554,107 L545,100 L542,93 L540,82 L539,62 L535,54 L529,48 L520,44 Z';
  const IMG = { x: 350, y: 30, w: 306, h: 824 };   // capas de dibujo (líneas y sombra)

  const NS = 'http://www.w3.org/2000/svg';
  const svgEl = (name, attrs = {}, parent) => {
    const el = document.createElementNS(NS, name);
    for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v);
    if (parent) parent.appendChild(el);
    return el;
  };
  const f1 = (n) => Math.round(n * 10) / 10;

  function silhouettePath() { return SIL_D; }

  // ---------- Aleatorio con semilla (misma distribución para el mismo número) ----------
  function rng(seed) {
    let a = seed >>> 0;
    return () => {
      a = (a + 0x6d2b79f5) >>> 0;
      let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  // Deformación suave aplicada a TODOS los vértices: los bordes compartidos
  // siguen coincidiendo y las líneas de corte salen ondulantes, no rectas.
  function warp(x, y) {
    return [
      x + 7 * Math.sin(y * 0.038 + 1.3) + 3 * Math.sin(y * 0.11 + x * 0.045),
      y + 6 * Math.sin(x * 0.034 + 0.4) + 3 * Math.cos(x * 0.09 - y * 0.05),
    ];
  }

  // ---------- Geometría ----------
  function clipHalf(poly, nx, ny, c) {
    const out = [];
    for (let i = 0; i < poly.length; i++) {
      const a = poly[i], b = poly[(i + 1) % poly.length];
      const da = nx * a[0] + ny * a[1] - c, db = nx * b[0] + ny * b[1] - c;
      if (da <= 0) out.push(a);
      if ((da < 0 && db > 0) || (da > 0 && db < 0)) {
        const t = da / (da - db);
        out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]);
      }
    }
    return out;
  }

  function voronoiCell(i, seeds) {
    let poly = [[BBOX.x0, BBOX.y0], [BBOX.x1, BBOX.y0], [BBOX.x1, BBOX.y1], [BBOX.x0, BBOX.y1]];
    const s = seeds[i];
    for (let j = 0; j < seeds.length && poly.length; j++) {
      if (j === i) continue;
      const nx = seeds[j][0] - s[0], ny = seeds[j][1] - s[1];
      const mx = (seeds[j][0] + s[0]) / 2, my = (seeds[j][1] + s[1]) / 2;
      poly = clipHalf(poly, nx, ny, nx * mx + ny * my);
    }
    return poly;
  }

  // Subdivide cada arista siempre en el mismo orden (de menor a mayor) para que
  // las dos piezas vecinas dibujen exactamente la misma curva.
  function wavyPath(poly) {
    const R = (v) => Math.round(v * 1000) / 1000;
    const pts = [];
    for (let i = 0; i < poly.length; i++) {
      const a = [R(poly[i][0]), R(poly[i][1])];
      const b = [R(poly[(i + 1) % poly.length][0]), R(poly[(i + 1) % poly.length][1])];
      const forward = a[0] < b[0] || (a[0] === b[0] && a[1] <= b[1]);
      const lo = forward ? a : b, hi = forward ? b : a;
      const n = Math.max(1, Math.ceil(Math.hypot(hi[0] - lo[0], hi[1] - lo[1]) / 6));
      const seg = [];
      const at = (k) => [lo[0] + (hi[0] - lo[0]) * k / n, lo[1] + (hi[1] - lo[1]) * k / n];
      if (forward) for (let k = 0; k < n; k++) seg.push(at(k));
      else for (let k = n; k >= 1; k--) seg.push(at(k));
      pts.push(...seg);
    }
    return 'M' + pts.map((p) => { const w = warp(p[0], p[1]); return f1(w[0]) + ',' + f1(w[1]); }).join(' L') + ' Z';
  }

  // ---------- Reparto automático de las semillas ----------
  function makeSeeds(n, trial, sil, ctx) {
    const r = rng(n * 7919 + trial * 104729 + 17);
    const rows = Math.max(1, Math.min(6, Math.round(Math.sqrt(n * 1.9))));
    const rowW = Array.from({ length: rows }, () => 0.72 + r() * 0.6);
    const sum = rowW.reduce((a, b) => a + b, 0);
    const h = HEM - TOP - 6;
    const counts = Array(rows).fill(Math.floor(n / rows));
    let extra = n - counts.reduce((a, b) => a + b, 0);
    const order = [...Array(rows).keys()].sort((a, b) =>
      Math.abs((a + 0.5) / rows - 0.52) - Math.abs((b + 0.5) / rows - 0.52));
    for (let k = 0; extra > 0; k = (k + 1) % rows, extra--) counts[order[k]]++;

    const seeds = [];
    let y = TOP + 3;
    for (let ri = 0; ri < rows; ri++) {
      const rh = h * rowW[ri] / sum;
      const midY = y + rh / 2;
      // ancho útil del torso a esa altura
      let xl = CX, xr = CX;
      for (let x = CX; x > BBOX.x0; x -= 3) { if (ctx.isPointInPath(sil, x, midY)) xl = x; else break; }
      for (let x = CX; x < BBOX.x1; x += 3) { if (ctx.isPointInPath(sil, x, midY)) xr = x; else break; }
      const k = counts[ri];
      const cw = Array.from({ length: k }, () => 0.7 + r() * 0.7);
      const csum = cw.reduce((a, b) => a + b, 0);
      let x = xl;
      for (let ci = 0; ci < k; ci++) {
        const w = (xr - xl) * cw[ci] / csum;
        const jx = (r() - 0.5) * w * 0.45, jy = (r() - 0.5) * rh * 0.45;
        seeds.push([x + w / 2 + jx, midY + jy]);
        x += w;
      }
      y += rh;
    }
    return seeds;
  }

  function cellAreas(seeds, sil, ctx) {
    const counts = Array(seeds.length).fill(0);
    for (let y = TOP + 2; y < HEM; y += 8) {
      for (let x = BBOX.x0; x < BBOX.x1; x += 8) {
        if (!ctx.isPointInPath(sil, x, y)) continue;
        let best = 0, bd = Infinity;
        for (let i = 0; i < seeds.length; i++) {
          const d = (seeds[i][0] - x) ** 2 + (seeds[i][1] - y) ** 2;
          if (d < bd) { bd = d; best = i; }
        }
        counts[best]++;
      }
    }
    return counts;
  }

  function bestSeeds(n, sil, ctx) {
    let best = null, bestScore = -1;
    const trials = n <= 2 ? 1 : 14;
    for (let t = 0; t < trials; t++) {
      const s = makeSeeds(n, t, sil, ctx);
      const areas = cellAreas(s, sil, ctx);
      const mean = areas.reduce((a, b) => a + b, 0) / n;
      const score = Math.min(...areas) / mean;   // evita trozos diminutos
      if (score > bestScore) { bestScore = score; best = s; }
    }
    return best;
  }

  // ---------- Etiquetas ----------
  function wrap(text, max, maxLines) {
    const words = String(text).trim().split(/\s+/);
    const lines = [];
    let cur = '';
    for (const w of words) {
      if ((cur + ' ' + w).trim().length > max && cur) { lines.push(cur); cur = w; }
      else cur = (cur + ' ' + w).trim();
    }
    if (cur) lines.push(cur);
    if (lines.length > maxLines) {
      const rest = lines.slice(maxLines - 1).join(' ');
      lines.length = maxLines - 1;
      lines.push(rest.length > max ? rest.slice(0, max - 1).trimEnd() + '…' : rest);
    }
    return lines;
  }

  function spread(items, gap, minY, maxY) {
    items.sort((a, b) => a.want - b.want);
    items.forEach((it) => { it.ly = Math.min(maxY, Math.max(minY, it.want)); });
    for (let k = 1; k < items.length; k++) items[k].ly = Math.max(items[k].ly, items[k - 1].ly + gap);
    for (let k = items.length - 2; k >= 0; k--) items[k].ly = Math.min(items[k].ly, items[k + 1].ly - gap);
    for (let k = 1; k < items.length; k++) items[k].ly = Math.max(items[k].ly, items[k - 1].ly + gap);
  }

  // ---------- Ventana emergente ----------
  function buildDialog(root, helpers) {
    const { esc, safeUrl } = helpers;
    const U = (k, d) => (helpers.ui && helpers.ui[k]) || d;
    const dlg = document.createElement('dialog');
    dlg.className = 'mq-dialog';
    dlg.setAttribute('aria-labelledby', 'mq-dlg-title');
    dlg.innerHTML = `
      <button type="button" class="mq-close" aria-label="${esc(U('close', 'Close'))}">&times;</button>
      <div class="mq-dlg-body">
        <div class="mq-gallery" id="mq-gallery"></div>
        <div class="mq-dlg-text">
          <p class="mq-dlg-count" id="mq-dlg-count"></p>
          <h2 id="mq-dlg-title"></h2>
          <p class="mq-dlg-desc" id="mq-dlg-desc"></p>
          <div class="mq-docs" id="mq-docs" hidden></div>
        </div>
      </div>`;
    root.appendChild(dlg);

    let imgs = [], idx = 0;
    const gal = dlg.querySelector('#mq-gallery');

    function drawGallery() {
      if (!imgs.length) {
        gal.innerHTML = `<div class="mq-gal-empty"><span>${esc(U('photosSoon', 'Photos coming soon'))}</span></div>`;
        return;
      }
      const multi = imgs.length > 1;
      gal.innerHTML = `
        <div class="mq-main">
          <img src="${esc(safeUrl(imgs[idx]))}" alt="">
          ${multi ? `<button type="button" class="mq-nav mq-prev" aria-label="${esc(U('prev', 'Previous photo'))}">&#10094;</button><button type="button" class="mq-nav mq-next" aria-label="${esc(U('next', 'Next photo'))}">&#10095;</button>` : ''}
        </div>
        ${multi ? `<div class="mq-thumbs">${imgs.map((u, i) =>
          `<button type="button" class="${i === idx ? 'on' : ''}" data-i="${i}" aria-label="${esc(U('photo', 'Photo'))} ${i + 1}"><img src="${esc(safeUrl(u))}" alt="" loading="lazy"></button>`).join('')}</div>` : ''}`;
    }
    // Enlaces a PDF de la sección (cada uno: {label, file, link})
    const docs = dlg.querySelector('#mq-docs');
    function drawDocs(list) {
      const items = (Array.isArray(list) ? list : [])
        .map((d) => (typeof d === 'string' ? { file: d } : d || {}))
        .map((d) => ({ label: String(d.label || '').trim(), url: safeUrl(d.file) || safeUrl(d.link) }))
        .filter((d) => d.url);
      docs.hidden = !items.length;
      docs.innerHTML = items.map((d, k) => `
        <a class="mq-doc" href="${esc(d.url)}" target="_blank" rel="noopener">
          <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5"/><path d="M9 13h6M9 17h4"/></svg>
          <span>${esc(d.label || (items.length > 1 ? U('openPdf', 'Open PDF') + ' ' + (k + 1) : U('openPdf', 'Open PDF')))}</span>
        </a>`).join('');
    }
    const go = (d) => { if (imgs.length > 1) { idx = (idx + d + imgs.length) % imgs.length; drawGallery(); } };

    gal.addEventListener('click', (e) => {
      if (e.target.closest('.mq-prev')) return go(-1);
      if (e.target.closest('.mq-next')) return go(1);
      const t = e.target.closest('.mq-thumbs button');
      if (t) { idx = +t.dataset.i; drawGallery(); }
    });
    dlg.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowLeft') go(-1);
      if (e.key === 'ArrowRight') go(1);
    });
    dlg.querySelector('.mq-close').addEventListener('click', () => dlg.close());
    dlg.addEventListener('click', (e) => { if (e.target === dlg) dlg.close(); });  // clic en el fondo

    return {
      open(section, i, total) {
        imgs = (section.images || []).filter(Boolean);
        idx = 0;
        dlg.querySelector('#mq-dlg-title').textContent = section.title || '';
        dlg.querySelector('#mq-dlg-desc').textContent = section.description || '';
        dlg.querySelector('#mq-dlg-count').textContent = `${String(i + 1).padStart(2, '0')} / ${String(total).padStart(2, '0')}`;
        drawGallery();
        drawDocs(section.pdfs);
        dlg.scrollTop = 0;
        if (typeof dlg.showModal === 'function') dlg.showModal(); else dlg.setAttribute('open', '');
      },
    };
  }

  // ---------- Principal ----------
  window.renderMannequin = function (root, sections, helpers) {
    const { esc } = helpers;
    const U = (k, d) => (helpers.ui && helpers.ui[k]) || d;
    if (window.__mqOff) { window.__mqOff(); window.__mqOff = null; }
    root.innerHTML = '';
    const n = sections.length;
    if (!n) { root.innerHTML = `<p class="empty-note">${esc(U('soon', 'New work coming soon.'))}</p>`; return; }

    const ctx = document.createElement('canvas').getContext('2d');
    const silD = silhouettePath();
    const sil = new Path2D(silD);
    const seeds = bestSeeds(n, sil, ctx);

    // Trozos
    const cells = seeds.map((_, i) => {
      const d = wavyPath(voronoiCell(i, seeds));
      return { i, d, path: new Path2D(d) };
    });

    // Asignación de puntos -> trozo (para centros y vecinos)
    const STEP = 6, grid = new Map();
    const sums = cells.map(() => ({ x: 0, y: 0, c: 0 }));
    for (let y = TOP + 2; y < HEM + 10; y += STEP) {
      for (let x = BBOX.x0; x < BBOX.x1; x += STEP) {
        if (!ctx.isPointInPath(sil, x, y)) continue;
        for (const c of cells) {
          if (ctx.isPointInPath(c.path, x, y)) {
            grid.set(x + ',' + y, c.i);
            sums[c.i].x += x; sums[c.i].y += y; sums[c.i].c++;
            break;
          }
        }
      }
    }
    const neigh = cells.map(() => new Set());
    for (const [k, a] of grid) {
      const [x, y] = k.split(',').map(Number);
      for (const key of [(x + STEP) + ',' + y, x + ',' + (y + STEP)]) {
        const b = grid.get(key);
        if (b !== undefined && b !== a) { neigh[a].add(b); neigh[b].add(a); }
      }
    }
    // Anclaje: el punto interior más cercano al centro de masa
    cells.forEach((c) => {
      const s = sums[c.i];
      const mx = s.c ? s.x / s.c : seeds[c.i][0], my = s.c ? s.y / s.c : seeds[c.i][1];
      let best = [mx, my], bd = Infinity;
      for (const [k, a] of grid) {
        if (a !== c.i) continue;
        const [x, y] = k.split(',').map(Number);
        const d = (x - mx) ** 2 + (y - my) ** 2;
        if (d < bd) { bd = d; best = [x, y]; }
      }
      c.ax = best[0]; c.ay = best[1];
    });
    // Colores: que dos trozos vecinos no repitan
    const used = Array(5).fill(0);
    cells.forEach((c) => {
      const taken = new Set([...neigh[c.i]].filter((j) => j < c.i).map((j) => cells[j].col));
      let col = -1, bestUse = Infinity;
      for (let k = 0; k < 5; k++) if (!taken.has(k) && used[k] < bestUse) { bestUse = used[k]; col = k; }
      c.col = col < 0 ? 0 : col; used[c.col]++;
    });

    // ----- SVG -----
    const WIDE = '-24 10 1048 870', NARROW = '338 10 324 870';
    const svg = svgEl('svg', { class: 'mq-svg', viewBox: WIDE, role: 'group', 'aria-label': U('svgLabel', 'Interactive mannequin: choose a section') });
    const defs = svgEl('defs', {}, svg);
    svgEl('path', { id: 'mq-sil', d: silD }, defs);
    const clip = svgEl('clipPath', { id: 'mq-clip' }, defs);
    svgEl('use', { href: '#mq-sil' }, clip);

    const grad = (id, attrs, stops) => {
      const g = svgEl(attrs.r ? 'radialGradient' : 'linearGradient', Object.assign({ id, gradientUnits: 'userSpaceOnUse' }, attrs), defs);
      stops.forEach(([o, c, op]) => svgEl('stop', { offset: o, 'stop-color': c, 'stop-opacity': op }, g));
    };
    const lift = svgEl('filter', { id: 'mq-lift', x: '-30%', y: '-30%', width: '160%', height: '160%' }, defs);
    svgEl('feDropShadow', { dx: 0, dy: 6, stdDeviation: 6, 'flood-color': '#2a0a12', 'flood-opacity': 0.5 }, lift);
    grad('mq-glow', { cx: CX, cy: 380, r: 330 }, [['0%', '#e6ccd0', 0.85], ['55%', '#e6ccd0', 0.3], ['100%', '#e6ccd0', 0]]);
    grad('mq-floor-g', { cx: 501, cy: 810, r: 190 }, [['0%', '#3a1119', 0.28], ['100%', '#3a1119', 0]]);

    // fondo de taller: luz suave y suelo
    svgEl('circle', { cx: CX, cy: 380, r: 330, fill: 'url(#mq-glow)' }, svg);
    svgEl('ellipse', { cx: 501, cy: 812, rx: 190, ry: 20, fill: 'url(#mq-floor-g)' }, svg);

    // piezas (recortadas por el contorno del busto)
    const pieces = svgEl('g', { 'clip-path': 'url(#mq-clip)' }, svg);
    const hit = svgEl('g', { class: 'mq-pieces' }, pieces);
    cells.forEach((c) => {
      const g = svgEl('g', {
        class: 'mq-piece', 'data-i': c.i, tabindex: 0, role: 'button',
        'aria-label': sections[c.i].title || `${U('section', 'Section')} ${c.i + 1}`,
        style: `--d:${c.i * 70}ms`,
      }, hit);
      svgEl('path', { d: c.d, class: 'mq-fill' }, g);
      svgEl('path', { d: c.d, class: 'mq-seam' }, g);
      svgEl('path', { d: c.d, class: 'mq-stitch' }, g);
    });
    // trozo "levantado" al pasar el ratón (proyecta sombra sobre los vecinos)
    const hl = svgEl('g', { 'pointer-events': 'none' }, pieces);
    cells.forEach((c) => {
      const g = svgEl('g', { class: 'mq-hl', 'data-hl': c.i }, hl);
      svgEl('path', { d: c.d, filter: 'url(#mq-lift)', class: 'mq-hl-fill' }, g);
      svgEl('path', { d: c.d, class: 'mq-hl-stitch' }, g);
    });
    // sombra suave del dibujo original y línea de tinta por encima
    svgEl('image', { href: 'images/mannequin-shade.png', x: IMG.x, y: IMG.y, width: IMG.w, height: IMG.h, class: 'mq-shade-img', 'pointer-events': 'none' }, svg);
    svgEl('image', { href: 'images/mannequin-lines.png', x: IMG.x, y: IMG.y, width: IMG.w, height: IMG.h, class: 'mq-lines-img', 'pointer-events': 'none' }, svg);

    // etiquetas (escritorio) y números (móvil)
    const edgeAt = (y, dir) => {
      let x = CX;
      while (x > BBOX.x0 - 40 && x < BBOX.x1 + 40 && ctx.isPointInPath(sil, x, y)) x += dir * 2;
      return x;
    };
    const left = [], right = [];
    [...cells].sort((a, b) => a.ax - b.ax).forEach((c, k) =>
      (k < Math.floor(n / 2) ? left : right).push({ c, ay: c.ay }));
    // si hay centrados, equilibra: los n pares van a cada lado
    // altura deseada = altura del punto + un desnivel distinto para cada una (rectas con distinta inclinación)
    const LEN = [0, 34, 84, 18, 72, 52];
    const WID = [1.1, 2.6, 1.6, 3.2, 1.3, 2.2];   // grosores distintos
    const DY = [-70, 36, -18, 64, -42, 20, 78, -30];
    [left, right].forEach((arr, side) => {
      arr.sort((a, b) => a.ay - b.ay);
      const cy = arr.reduce((t, it) => t + it.ay, 0) / (arr.length || 1);
      // los títulos conservan el orden y la altura aproximada de su punto, con distinta inclinación
      arr.forEach((it, k) => { it.want = cy + (it.ay - cy) * 0.8 + DY[(k * 3 + side * 2) % DY.length] * 0.6; });
      spread(arr, 96, 120, 712);
      // huecos de etiqueta (altura y distancia propias de cada uno) y reparto que evite cruces de líneas
      const dir = side === 0 ? -1 : 1, offset = side === 0 ? 0 : 2;
      arr.sort((a, b) => a.ly - b.ly);
      const slots = arr.map((it, k) => ({ y: it.ly, x: CX + dir * (170 + LEN[(k + offset) % LEN.length]), w: WID[(k * 5 + offset + 1) % WID.length] }));
      const ccw = (a, b, c) => (c[1] - a[1]) * (b[0] - a[0]) > (b[1] - a[1]) * (c[0] - a[0]);
      const cross = (p1, p2, p3, p4) => ccw(p1, p3, p4) !== ccw(p2, p3, p4) && ccw(p1, p2, p3) !== ccw(p1, p2, p4);
      const count = () => {
        let t = 0;
        for (let i = 0; i < arr.length; i++) for (let j = i + 1; j < arr.length; j++) {
          if (cross([arr[i].c.ax, arr[i].c.ay], [slots[i].x, slots[i].y], [arr[j].c.ax, arr[j].c.ay], [slots[j].x, slots[j].y])) t++;
        }
        return t;
      };
      let best = count();
      for (let pass = 0; pass < 8 && best > 0; pass++) {
        let improved = false;
        for (let i = 0; i < arr.length; i++) for (let j = i + 1; j < arr.length; j++) {
          [arr[i], arr[j]] = [arr[j], arr[i]];
          const t = count();
          if (t < best) { best = t; improved = true; } else [arr[i], arr[j]] = [arr[j], arr[i]];
        }
        if (!improved) break;
      }
      arr.forEach((it, k) => { it.ly = slots[k].y; it.cx = slots[k].x; it.w = slots[k].w; });
    });

    const labels = svgEl('g', { class: 'mq-labels' }, svg);
    const nums = svgEl('g', { class: 'mq-nums' }, svg);
    // Todas las líneas son rectas: cada etiqueta cae a distinta distancia y altura,
    // así que cada línea tiene su propia dirección y su propio largo.
    const place = (arr, dir) => arr.forEach(({ c, ly, cx, w }, k) => {
      const sec = sections[c.i];
      const num = String(c.i + 1).padStart(2, '0');
      const cx2 = cx;   // donde termina la línea
      const ax = c.ax, ay = c.ay;
      const g = svgEl('g', { class: 'mq-label', 'data-i': c.i, 'aria-hidden': 'true' }, labels);
      svgEl('path', { class: 'mq-leader', d: `M${f1(ax)},${f1(ay)} L${f1(cx2)},${f1(ly)}`, style: `--w:${w}px` }, g);
      svgEl('circle', { class: 'mq-tick', cx: f1(cx2), cy: f1(ly), r: f1(2.4 + w * 0.7) }, g);
      if ((k + (dir < 0 ? 0 : 2)) % 2 === 0) svgEl('circle', { class: 'mq-ring', cx: f1(ax), cy: f1(ay), r: 10 }, g);
      svgEl('circle', { class: 'mq-dot', cx: f1(ax), cy: f1(ay), r: f1(4 + w * 0.8) }, g);
      const tag = svgEl('g', { class: 'mq-tag' }, g);
      const lines = wrap(sec.title || `${U('section', 'Section')} ${c.i + 1}`, 13, 2);
      const t = svgEl('text', { class: 'mq-text', x: cx2 + dir * 12, y: f1(ly + 9 - (lines.length - 1) * 15), 'text-anchor': dir < 0 ? 'end' : 'start' }, tag);
      lines.forEach((ln, k) => {
        const ts = svgEl('tspan', { x: cx2 + dir * 12, dy: k ? 30 : 0 }, t);
        if (k === 0) {
          const nn = svgEl('tspan', { class: 'mq-n' }, ts);
          nn.textContent = num + '\u2002';
        }
        ts.appendChild(document.createTextNode(ln));
      });
      const title = svgEl('title', {}, g); title.textContent = sec.title || '';

      // número sobre el trozo (móvil)
      const ng = svgEl('g', { class: 'mq-num', 'data-i': c.i, 'pointer-events': 'none' }, nums);
      svgEl('circle', { cx: f1(c.ax), cy: f1(c.ay), r: 13 }, ng);
      const nt = svgEl('text', { x: f1(c.ax), y: f1(c.ay + 4.5), 'text-anchor': 'middle' }, ng);
      nt.textContent = String(c.i + 1);
    });
    place(left, -1);
    place(right, 1);

    // ----- Montaje -----
    const wrapEl = document.createElement('div');
    wrapEl.className = 'mq-wrap';
    wrapEl.appendChild(svg);
    root.appendChild(wrapEl);

    const list = document.createElement('ol');
    list.className = 'mq-list';
    list.innerHTML = sections.map((s, i) =>
      `<li><button type="button" data-i="${i}"><span class="mq-li-n">${String(i + 1).padStart(2, '0')}</span>${esc(s.title || U('section', 'Section') + ' ' + (i + 1))}</button></li>`).join('');
    root.appendChild(list);

    const dialog = buildDialog(root, helpers);
    let closedAt = 0;
    root.querySelector('dialog').addEventListener('close', () => {
      closedAt = Date.now();
      const ae = document.activeElement;
      // con ratón: se apaga el resaltado; con teclado: se mantiene solo en el trozo enfocado
      setHot(ae && ae.matches && ae.matches('.mq-piece:focus-visible') ? ae.dataset.i : null);
    });
    const open = (i) => dialog.open(sections[i], i, n);

    // hover / foco: resalta trozo + etiqueta
    const setHot = (i) => {
      root.querySelectorAll('.hot').forEach((el) => el.classList.remove('hot'));
      root.querySelectorAll('.hot-hl').forEach((el) => el.classList.remove('hot-hl'));
      if (i === null) return;
      root.querySelectorAll(`[data-i="${i}"]`).forEach((el) => el.classList.add('hot'));
      root.querySelectorAll(`[data-hl="${i}"]`).forEach((el) => el.classList.add('hot-hl'));
    };
    const idOf = (e) => { const el = e.target.closest && e.target.closest('[data-i]'); return el ? el.dataset.i : null; };
    svg.addEventListener('pointerover', (e) => { const i = idOf(e); if (i !== null) setHot(i); });
    svg.addEventListener('pointerleave', () => setHot(null));
    svg.addEventListener('focusin', (e) => { if (Date.now() - closedAt < 600) return; const i = idOf(e); if (i !== null) setHot(i); });
    svg.addEventListener('focusout', () => setHot(null));
    svg.addEventListener('click', (e) => { const i = idOf(e); if (i !== null) open(+i); });
    svg.addEventListener('keydown', (e) => {
      if (e.key !== 'Enter' && e.key !== ' ') return;
      const i = idOf(e); if (i === null) return;
      e.preventDefault(); open(+i);
    });
    list.addEventListener('click', (e) => { const b = e.target.closest('button[data-i]'); if (b) open(+b.dataset.i); });
    list.addEventListener('pointerover', (e) => { const b = e.target.closest('button[data-i]'); if (b) setHot(b.dataset.i); });
    list.addEventListener('pointerleave', () => setHot(null));

    // móvil: encuadre más cerrado y números en vez de etiquetas
    const mq = window.matchMedia('(max-width: 720px)');
    const fit = () => {
      root.classList.toggle('mq--narrow', mq.matches);
      svg.setAttribute('viewBox', mq.matches ? NARROW : WIDE);
    };
    fit();
    if (mq.addEventListener) mq.addEventListener('change', fit); else mq.addListener(fit);
    // al repintar (cambio de idioma) se retira el aviso anterior para que no se acumulen
    window.__mqOff = () => { if (mq.removeEventListener) mq.removeEventListener('change', fit); else mq.removeListener(fit); };
  };
})();
