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
  const TOP = 122, HEM = 600;     // altura del torso (de cuello a bajo)
  const BBOX = { x0: 280, x1: 720, y0: 90, y1: 650 };

  // Mitad derecha del contorno (desplazamiento desde el eje, y). Se refleja para la izquierda.
  const HALF = [
    [36, 122], [72, 137], [128, 154], [170, 176], [182, 206],
    [177, 262], [172, 318], [158, 372], [128, 428], [124, 452],
    [146, 514], [158, 596],
  ];

  const NS = 'http://www.w3.org/2000/svg';
  const svgEl = (name, attrs = {}, parent) => {
    const el = document.createElementNS(NS, name);
    for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v);
    if (parent) parent.appendChild(el);
    return el;
  };
  const f1 = (n) => Math.round(n * 10) / 10;

  // ---------- Contorno suave (Catmull-Rom -> Bézier) ----------
  function smoothThrough(pts) {
    let d = '';
    for (let i = 0; i < pts.length - 1; i++) {
      const p0 = pts[Math.max(0, i - 1)], p1 = pts[i], p2 = pts[i + 1], p3 = pts[Math.min(pts.length - 1, i + 2)];
      const c1 = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6];
      const c2 = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6];
      d += ` C${f1(c1[0])},${f1(c1[1])} ${f1(c2[0])},${f1(c2[1])} ${f1(p2[0])},${f1(p2[1])}`;
    }
    return d;
  }

  function silhouettePath() {
    const right = HALF.map(([dx, y]) => [CX + dx, y]);
    const left = HALF.map(([dx, y]) => [CX - dx, y]);
    const rightUp = right.slice().reverse();
    let d = `M${left[0][0]},${left[0][1]}`;
    d += smoothThrough(left);
    const bl = left[left.length - 1], br = right[right.length - 1];
    d += ` Q${CX},${HEM + 24} ${br[0]},${br[1]}`;
    d += smoothThrough(rightUp);
    d += ` Q${CX},${TOP - 8} ${left[0][0]},${left[0][1]} Z`;
    return d;
  }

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
    const rows = Math.max(1, Math.min(5, Math.round(Math.sqrt(n * 1.2))));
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
      lines.push(rest.length > max + 3 ? rest.slice(0, max + 2).trimEnd() + '…' : rest);
    }
    return lines;
  }

  function spread(items, gap, minY, maxY) {
    items.sort((a, b) => a.ay - b.ay);
    items.forEach((it) => { it.ly = Math.min(maxY, Math.max(minY, it.ay)); });
    for (let k = 1; k < items.length; k++) items[k].ly = Math.max(items[k].ly, items[k - 1].ly + gap);
    for (let k = items.length - 2; k >= 0; k--) items[k].ly = Math.min(items[k].ly, items[k + 1].ly - gap);
    for (let k = 1; k < items.length; k++) items[k].ly = Math.max(items[k].ly, items[k - 1].ly + gap);
  }

  // ---------- Ventana emergente ----------
  function buildDialog(root, helpers) {
    const { esc, safeUrl } = helpers;
    const dlg = document.createElement('dialog');
    dlg.className = 'mq-dialog';
    dlg.setAttribute('aria-labelledby', 'mq-dlg-title');
    dlg.innerHTML = `
      <button type="button" class="mq-close" aria-label="Close">&times;</button>
      <div class="mq-dlg-body">
        <div class="mq-gallery" id="mq-gallery"></div>
        <div class="mq-dlg-text">
          <p class="mq-dlg-count" id="mq-dlg-count"></p>
          <h2 id="mq-dlg-title"></h2>
          <p class="mq-dlg-desc" id="mq-dlg-desc"></p>
        </div>
      </div>`;
    root.appendChild(dlg);

    let imgs = [], idx = 0;
    const gal = dlg.querySelector('#mq-gallery');

    function drawGallery() {
      if (!imgs.length) {
        gal.innerHTML = '<div class="mq-gal-empty"><span>Photos coming soon</span></div>';
        return;
      }
      const multi = imgs.length > 1;
      gal.innerHTML = `
        <div class="mq-main">
          <img src="${esc(safeUrl(imgs[idx]))}" alt="">
          ${multi ? '<button type="button" class="mq-nav mq-prev" aria-label="Previous photo">&#10094;</button><button type="button" class="mq-nav mq-next" aria-label="Next photo">&#10095;</button>' : ''}
        </div>
        ${multi ? `<div class="mq-thumbs">${imgs.map((u, i) =>
          `<button type="button" class="${i === idx ? 'on' : ''}" data-i="${i}" aria-label="Photo ${i + 1}"><img src="${esc(safeUrl(u))}" alt="" loading="lazy"></button>`).join('')}</div>` : ''}`;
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
        dlg.scrollTop = 0;
        if (typeof dlg.showModal === 'function') dlg.showModal(); else dlg.setAttribute('open', '');
      },
    };
  }

  // ---------- Principal ----------
  window.renderMannequin = function (root, sections, helpers) {
    const { esc } = helpers;
    root.innerHTML = '';
    const n = sections.length;
    if (!n) { root.innerHTML = '<p class="empty-note">New work coming soon.</p>'; return; }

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
    const WIDE = '96 20 808 790', NARROW = '300 36 400 764';
    const svg = svgEl('svg', { class: 'mq-svg', viewBox: WIDE, role: 'group', 'aria-label': 'Interactive mannequin: choose a section' });
    const defs = svgEl('defs', {}, svg);
    svgEl('path', { id: 'mq-sil', d: silD }, defs);
    const clip = svgEl('clipPath', { id: 'mq-clip' }, defs);
    svgEl('use', { href: '#mq-sil' }, clip);

    const grad = (id, attrs, stops) => {
      const g = svgEl(attrs.r ? 'radialGradient' : 'linearGradient', Object.assign({ id, gradientUnits: 'userSpaceOnUse' }, attrs), defs);
      stops.forEach(([o, c, op]) => svgEl('stop', { offset: o, 'stop-color': c, 'stop-opacity': op }, g));
    };
    grad('mq-shade-x', { x1: 318, y1: 0, x2: 682, y2: 0 }, [
      ['0%', '#000', 0.34], ['15%', '#000', 0.08], ['33%', '#fff', 0.2], ['47%', '#fff', 0.03],
      ['72%', '#000', 0.04], ['100%', '#000', 0.3]]);
    grad('mq-shade-y', { x1: 0, y1: TOP, x2: 0, y2: HEM }, [
      ['0%', '#fff', 0.14], ['35%', '#fff', 0], ['100%', '#000', 0.14]]);
    grad('mq-bust-l', { cx: CX - 76, cy: 322, r: 88 }, [['0%', '#fff', 0.34], ['100%', '#fff', 0]]);
    grad('mq-bust-r', { cx: CX + 80, cy: 330, r: 84 }, [['0%', '#fff', 0.16], ['100%', '#fff', 0]]);
    grad('mq-waist', { x1: 0, y1: 410, x2: 0, y2: 470 }, [['0%', '#000', 0], ['55%', '#000', 0.16], ['100%', '#000', 0]]);
    grad('mq-metal', { x1: 480, y1: 0, x2: 520, y2: 0 }, [
      ['0%', '#6b4a22', 1], ['35%', '#f1d38b', 1], ['100%', '#5a3c19', 1]]);
    grad('mq-base', { x1: 0, y1: 740, x2: 0, y2: 790 }, [['0%', '#7a5a2e', 1], ['100%', '#2e1a0d', 1]]);
    grad('mq-knob', { cx: 496, cy: 46, r: 14 }, [['0%', '#fff0c4', 1], ['100%', '#b8832f', 1]]);

    // suelo, soporte, base
    svgEl('ellipse', { cx: CX, cy: 776, rx: 168, ry: 16, class: 'mq-floor' }, svg);
    svgEl('ellipse', { cx: CX, cy: 762, rx: 118, ry: 22, fill: 'url(#mq-base)' }, svg);
    svgEl('ellipse', { cx: CX, cy: 758, rx: 118, ry: 20, class: 'mq-baseTop' }, svg);
    svgEl('rect', { x: CX - 8, y: 612, width: 16, height: 150, fill: 'url(#mq-metal)' }, svg);
    svgEl('ellipse', { cx: CX, cy: 624, rx: 30, ry: 7, fill: 'url(#mq-base)' }, svg);
    // borde inferior del torso (aro)
    svgEl('path', { d: `M${CX - 158},${HEM - 4} Q${CX},${HEM + 24} ${CX + 158},${HEM - 4} L${CX + 160},${HEM + 12} Q${CX},${HEM + 42} ${CX - 160},${HEM + 12} Z`, class: 'mq-rim' }, svg);

    // piezas (recortadas por el contorno)
    const pieces = svgEl('g', { 'clip-path': 'url(#mq-clip)' }, svg);
    const hit = svgEl('g', { class: 'mq-pieces' }, pieces);
    cells.forEach((c) => {
      const g = svgEl('g', {
        class: 'mq-piece', 'data-i': c.i, tabindex: 0, role: 'button',
        'aria-label': sections[c.i].title || `Section ${c.i + 1}`,
        style: `--d:${c.i * 70}ms`,
      }, hit);
      svgEl('path', { d: c.d, class: `mq-fill mq-c${c.col}` }, g);
      svgEl('path', { d: c.d, class: 'mq-seam' }, g);
      svgEl('path', { d: c.d, class: 'mq-stitch' }, g);
    });
    // volumen
    const shade = svgEl('g', { 'pointer-events': 'none' }, pieces);
    [['mq-shade-x'], ['mq-shade-y'], ['mq-bust-l'], ['mq-bust-r'], ['mq-waist']].forEach(([id]) =>
      svgEl('rect', { x: BBOX.x0, y: BBOX.y0, width: BBOX.x1 - BBOX.x0, height: BBOX.y1 - BBOX.y0, fill: `url(#${id})` }, shade));
    svgEl('path', { d: silD, class: 'mq-inner', 'pointer-events': 'none' }, pieces);
    svgEl('path', { d: silD, class: 'mq-outline', 'pointer-events': 'none' }, svg);

    // cuello y pomo
    svgEl('path', { d: `M${CX - 33},${TOP + 8} C${CX - 36},${TOP - 14} ${CX - 28},${TOP - 34} ${CX - 22},${TOP - 42} L${CX + 22},${TOP - 42} C${CX + 28},${TOP - 34} ${CX + 36},${TOP - 14} ${CX + 33},${TOP + 8} Q${CX},${TOP + 20} ${CX - 33},${TOP + 8} Z`, class: 'mq-neck' }, svg);
    svgEl('path', { d: `M${CX - 33},${TOP + 8} C${CX - 36},${TOP - 14} ${CX - 28},${TOP - 34} ${CX - 22},${TOP - 42} L${CX - 4},${TOP - 42} C${CX - 12},${TOP - 24} ${CX - 14},${TOP - 4} ${CX - 12},${TOP + 14} Q${CX - 24},${TOP + 14} ${CX - 33},${TOP + 8} Z`, fill: '#fff', opacity: 0.18, 'pointer-events': 'none' }, svg);
    svgEl('rect', { x: CX - 5, y: TOP - 62, width: 10, height: 22, fill: 'url(#mq-metal)' }, svg);
    svgEl('circle', { cx: CX, cy: TOP - 72, r: 14, fill: 'url(#mq-knob)' }, svg);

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
    spread(left, 64, 138, 650);
    spread(right, 64, 138, 650);

    const labels = svgEl('g', { class: 'mq-labels' }, svg);
    const nums = svgEl('g', { class: 'mq-nums' }, svg);
    const place = (arr, dir) => arr.forEach(({ c, ly }) => {
      const sec = sections[c.i];
      const num = String(c.i + 1).padStart(2, '0');
      const edge = edgeAt(c.ay, dir);
      const bx = edge + dir * 20;
      const cx2 = CX + dir * 208;          // donde empieza el texto
      const endX = cx2 + dir * 192;
      const g = svgEl('g', { class: 'mq-label', 'data-i': c.i, 'aria-hidden': 'true' }, labels);
      svgEl('path', {
        class: 'mq-leader',
        d: `M${f1(c.ax)},${f1(c.ay)} L${f1(bx)},${f1(c.ay)} L${f1(cx2)},${f1(ly)} L${endX},${f1(ly)}`,
      }, g);
      svgEl('circle', { class: 'mq-dot', cx: f1(c.ax), cy: f1(c.ay), r: 5 }, g);
      const lines = wrap(sec.title || `Section ${c.i + 1}`, 15, 2);
      const t = svgEl('text', { class: 'mq-text', x: cx2 + dir * 10, y: f1(ly - 9 - (lines.length - 1) * 24), 'text-anchor': dir < 0 ? 'end' : 'start' }, g);
      lines.forEach((ln, k) => {
        const ts = svgEl('tspan', { x: cx2 + dir * 10, dy: k ? 24 : 0 }, t);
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
      `<li><button type="button" data-i="${i}"><span class="mq-li-n">${String(i + 1).padStart(2, '0')}</span>${esc(s.title || 'Section ' + (i + 1))}</button></li>`).join('');
    root.appendChild(list);

    const dialog = buildDialog(root, helpers);
    const open = (i) => dialog.open(sections[i], i, n);

    // hover / foco: resalta trozo + etiqueta
    const setHot = (i) => {
      root.querySelectorAll('.hot').forEach((el) => el.classList.remove('hot'));
      if (i === null) return;
      root.querySelectorAll(`[data-i="${i}"]`).forEach((el) => el.classList.add('hot'));
    };
    const idOf = (e) => { const el = e.target.closest && e.target.closest('[data-i]'); return el ? el.dataset.i : null; };
    svg.addEventListener('pointerover', (e) => { const i = idOf(e); if (i !== null) setHot(i); });
    svg.addEventListener('pointerleave', () => setHot(null));
    svg.addEventListener('focusin', (e) => { const i = idOf(e); if (i !== null) setHot(i); });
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
  };
})();
