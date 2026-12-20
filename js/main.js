// Pinta todas las páginas a partir de los archivos de /data.
// El panel de edición (/admin) modifica esos archivos; nadie toca el HTML.

const $ = (sel, root = document) => root.querySelector(sel);

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => (
  { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]
));

async function loadJSON(path) {
  const res = await fetch(path, { cache: 'no-cache' });
  if (!res.ok) throw new Error('No se pudo cargar ' + path);
  return res.json();
}

// Solo rutas del propio sitio o http(s); evita valores raros en una imagen o enlace.
function safeUrl(u) {
  const v = String(u ?? '').trim();
  if (!v) return '';
  if (/^(https?:\/\/|\/|images\/|\.\/)/i.test(v)) return v;
  return '';
}

// ---------- Marca, colores y pie ----------
function applyTheme(theme = {}) {
  const map = {
    cream: '--cream', burgundy: '--burgundy', rose: '--rose', rose_bg: '--rose-bg',
    gold: '--gold', tan: '--tan', olive: '--olive', footer: '--footer',
  };
  const root = document.documentElement.style;
  for (const [key, cssVar] of Object.entries(map)) {
    const v = String(theme[key] ?? '').trim();
    if (/^#[0-9a-f]{3,8}$/i.test(v)) root.setProperty(cssVar, v);
  }
}

function applyBrand(site) {
  const name = site.brand?.name || 'Claudia Jiménez';
  document.querySelectorAll('[data-brand]').forEach((el) => { el.textContent = name; });
  const footerText = $('#footer-text');
  if (footerText && site.footer?.text) footerText.textContent = site.footer.text;
  const year = $('#year');
  if (year) year.textContent = new Date().getFullYear();
}

// ---------- Home ----------
function renderHome(site) {
  const h = site.home || {};
  const hero = $('#hero-img');
  if (hero) {
    if (safeUrl(h.hero_image)) hero.src = safeUrl(h.hero_image);
    hero.alt = h.hero_alt || '';
  }
  const tag = $('#hero-tagline');
  if (tag && h.tagline) tag.textContent = h.tagline;
  document.querySelectorAll('img[data-card]').forEach((img) => {
    const url = safeUrl(h[img.dataset.card]);
    if (url) img.src = url;
  });
}

// ---------- About ----------
function paragraphs(list) {
  return (list || []).filter(Boolean).map((p) => `<p>${esc(p)}</p>`).join('');
}

function renderAbout(site) {
  const a = site.about || {};
  const photo = $('#about-photo');
  if (photo && safeUrl(a.photo)) photo.src = safeUrl(a.photo);
  if ($('#about-title') && a.title) $('#about-title').textContent = a.title;
  $('#about-text').innerHTML = paragraphs(a.paragraphs);
  const quote = $('#about-quote');
  if (a.quote) { quote.textContent = a.quote; quote.hidden = false; }
  if ($('#experience-title') && a.experience_title) $('#experience-title').textContent = a.experience_title;
  $('#experience-list').innerHTML = (a.experience || []).map((e) => `
    <div class="exp-item">
      <div class="exp-head">
        <div class="role">${esc(e.role)}</div>
        ${e.company ? `<div class="company">${esc(e.company)}</div>` : ''}
      </div>
      <p>${esc(e.description)}</p>
    </div>`).join('');
}

// ---------- Services ----------
// Tarjetas con foto, título y descripción. La foto es opcional: si Claudia aún no ha puesto
// una en un servicio, se ve una imagen de muestra para que la tarjeta no quede vacía.
const SERVICE_PLACEHOLDERS = ['work-1', 'work-2', 'work-3', 'work-4', 'work-5', 'work-6']
  .map((n) => `images/placeholders/${n}.svg`);

async function renderServices() {
  const list = $('#service-list');
  try {
    const data = await loadJSON('data/services.json');
    list.innerHTML = (data.items || []).map((s, i) => {
      const img = safeUrl(s.image) || SERVICE_PLACEHOLDERS[i % SERVICE_PLACEHOLDERS.length];
      return `
      <article class="service-card">
        <div class="service-photo">
          <img src="${esc(img)}" alt="${esc(s.title)}" loading="lazy">
          <span class="service-tag">${String(i + 1).padStart(2, '0')}</span>
        </div>
        <div class="service-body">
          <h3>${esc(s.title)}</h3>
          <p>${esc(s.description)}</p>
        </div>
      </article>`;
    }).join('') || '<p class="empty-note">Services coming soon.</p>';
  } catch (e) {
    list.innerHTML = '<p class="empty-note">Services are being updated — please check back soon.</p>';
    console.error(e);
  }
}

// ---------- Botón del portfolio en PDF ----------
// Datos en data/portfolio.json. Si no hay PDF ni enlace, el botón no se muestra.
function renderPortfolioButton(portfolio) {
  const holder = $('#portfolio-cta');
  if (!holder) return;
  const url = safeUrl(portfolio.file) || safeUrl(portfolio.link);
  if (!url) { holder.hidden = true; return; }
  const label = String(portfolio.label || '').trim() || 'View my full portfolio';
  holder.innerHTML = `
    <a class="pdf-btn" href="${esc(url)}" target="_blank" rel="noopener">
      <span class="pdf-btn-icon" aria-hidden="true">
        <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5"/><path d="M12 11.5v5.2M9.6 14.4l2.4 2.4 2.4-2.4"/></svg>
      </span>
      <span class="pdf-btn-text">${esc(label)}</span>
      <span class="pdf-btn-tag">PDF</span>
    </a>`;
  holder.hidden = false;
}

// ---------- Work ----------
async function renderWork() {
  const root = $('#mannequin');
  let data = {};
  try {
    data = await loadJSON('data/mannequin.json');
  } catch (e) {
    root.innerHTML = '<p class="empty-note">Portfolio is being updated — please check back soon.</p>';
    console.error(e);
    return;
  }
  if ($('#work-title') && data.title) $('#work-title').textContent = data.title;
  if ($('#work-intro')) $('#work-intro').textContent = data.intro || '';
  const sections = Array.isArray(data.sections) ? data.sections.filter((s) => s && (s.title || s.description || (s.images && s.images.length) || (s.pdfs && s.pdfs.length))) : [];
  if (typeof window.renderMannequin !== 'function') {
    root.innerHTML = '<p class="empty-note">Portfolio is being updated — please check back soon.</p>';
    return;
  }
  window.renderMannequin(root, sections, { esc, safeUrl });
}

// ---------- Contact ----------
function renderContact(site) {
  const c = site.contact || {};
  if ($('#contact-title') && c.title) $('#contact-title').textContent = c.title;

  const insta = String(c.instagram || '').replace(/^@/, '').trim();
  const rows = [];
  if (c.email) rows.push(['Email', `<a href="mailto:${esc(c.email)}">${esc(c.email)}</a>`]);
  if (c.location) rows.push(['Based in', esc(c.location)]);
  if (insta) rows.push(['Instagram', `<a href="https://instagram.com/${encodeURIComponent(insta)}" target="_blank" rel="noopener">@${esc(insta)}</a>`]);
  $('#contact-info').innerHTML =
    rows.map(([l, v]) => `<p class="label">${l}</p><p class="value">${v}</p>`).join('') +
    (c.intro ? `<p>${esc(c.intro)}</p>` : '');

  const wrap = $('#contact-form-wrap');
  const endpoint = String(c.form_endpoint || '').trim();
  if (!endpoint && !c.email) { wrap.innerHTML = ''; return; }

  wrap.innerHTML = `
    <form class="contact-form" id="contact-form">
      <div><label for="name">Name</label><input type="text" id="name" name="name" required></div>
      <div><label for="email">Email</label><input type="email" id="email" name="email" required></div>
      <div><label for="message">Message</label><textarea id="message" name="message" required></textarea></div>
      <button type="submit">Send message</button>
      <p class="form-note" id="form-note" role="status"></p>
    </form>`;

  const form = $('#contact-form');
  const note = $('#form-note');
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const data = Object.fromEntries(new FormData(form).entries());
    if (endpoint && /^https:\/\//i.test(endpoint)) {
      try {
        const res = await fetch(endpoint, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
          body: JSON.stringify(data),
        });
        if (!res.ok) throw new Error(res.status);
        form.reset();
        note.className = 'form-note ok';
        note.textContent = 'Thank you! Your message has been sent.';
      } catch (err) {
        note.className = 'form-note';
        note.textContent = 'Sorry, the message could not be sent. Please try again or write to ' + (c.email || 'me directly') + '.';
      }
    } else {
      // Sin servicio de formularios: abre el correo del visitante con el mensaje preparado.
      const subject = encodeURIComponent('Message from ' + data.name);
      const body = encodeURIComponent(data.message + '\n\n' + data.name + ' (' + data.email + ')');
      window.location.href = `mailto:${c.email}?subject=${subject}&body=${body}`;
    }
  });
}

// ---------- Diseño: colores por sección y letras (data/design.json) ----------
const isColor = (v) => /^#[0-9a-f]{3,8}$/i.test(String(v ?? '').trim());

// Letras permitidas: nombre -> [parámetro de Google Fonts, tipo genérico de respaldo]
const FONT_FAMILIES = {
  'Alex Brush': ['Alex+Brush', 'cursive'], 'Great Vibes': ['Great+Vibes', 'cursive'],
  'Allura': ['Allura', 'cursive'], 'Parisienne': ['Parisienne', 'cursive'],
  'Dancing Script': ['Dancing+Script:wght@400;700', 'cursive'],
  'Playfair Display': ['Playfair+Display:wght@400;700', 'serif'],
  'Cormorant Garamond': ['Cormorant+Garamond:wght@400;700', 'serif'],
  'Italiana': ['Italiana', 'serif'], 'Bodoni Moda': ['Bodoni+Moda:wght@400;700', 'serif'],
  'Marcellus': ['Marcellus', 'serif'],
  'Montserrat': ['Montserrat:wght@400;700', 'sans-serif'], 'Jost': ['Jost:wght@400;700', 'sans-serif'],
  'Poppins': ['Poppins:wght@400;700', 'sans-serif'], 'Raleway': ['Raleway:wght@400;700', 'sans-serif'],
  'Lato': ['Lato:wght@400;700', 'sans-serif'], 'Work Sans': ['Work+Sans:wght@400;700', 'sans-serif'],
  'Josefin Sans': ['Josefin+Sans:wght@400;700', 'sans-serif'], 'Inter': ['Inter:wght@400;700', 'sans-serif'],
  'DM Sans': ['DM+Sans:wght@400;700', 'sans-serif'], 'Nunito': ['Nunito:wght@400;700', 'sans-serif'],
  'Bree Serif': ['Bree+Serif', 'serif'], 'Lora': ['Lora:wght@400;700', 'serif'],
  'EB Garamond': ['EB+Garamond:wght@400;700', 'serif'],
  'Libre Baskerville': ['Libre+Baskerville:wght@400;700', 'serif'],
  'Crimson Pro': ['Crimson+Pro:wght@400;700', 'serif'],
};
const FONT_DEFAULTS = { script: 'Alex Brush', label: 'Montserrat', body: 'Bree Serif' };
const FONT_VARS = { script: '--font-script', label: '--font-label', body: '--font-body' };

// variable CSS que controla cada color de cada sección
const SECTION_VARS = {
  header: { logo: '--c-logo', menu: '--c-menu', menu_active_bg: '--c-menu-active-bg', menu_active_text: '--c-menu-active-text' },
  footer: { bg: '--c-footer-bg', logo: '--c-footer-logo', text: '--c-footer-text' },
  home: { bg: '--bg-page', tagline_bg: '--c-tagline-bg', tagline_text: '--c-tagline-text', card_titles: '--c-card-title' },
  about: { bg: '--bg-page', block_bg: '--c-about-block', title: '--c-title', text: '--c-text', quote: '--c-about-quote', accent: '--c-accent', pdf_button: '--c-pdf-btn', pdf_button_text: '--c-pdf-btn-text' },
  services: { bg: '--bg-page', title: '--c-title', item_title: '--c-service-item', text: '--c-text', numbers: '--c-services-num' },
  work: { bg: '--bg-page', title: '--c-title', pieces: '--c-mq-piece', hover: '--c-mq-hover', labels: '--c-mq-label', lines: '--c-mq-line', pdf_button: '--c-pdf-btn', pdf_button_text: '--c-pdf-btn-text' },
  contact: { bg: '--bg-page', title: '--c-title', labels: '--c-contact-label', text: '--c-text', button: '--c-contact-button' },
};

function applyDesignColors(design, page) {
  const root = document.documentElement.style;
  for (const section of ['header', 'footer', page]) {
    const map = SECTION_VARS[section];
    const values = design[section] || {};
    if (!map) continue;
    for (const [key, cssVar] of Object.entries(map)) {
      const v = String(values[key] ?? '').trim();
      if (!isColor(v)) continue;
      root.setProperty(cssVar, v);
      // derivados para que el borde del menú y el texto suave del pie sigan al color elegido
      if (cssVar === '--c-menu') root.setProperty('--c-menu-border', `color-mix(in srgb, ${v} 60%, transparent)`);
      if (cssVar === '--c-footer-text') root.setProperty('--c-footer-text-soft', `color-mix(in srgb, ${v} 72%, transparent)`);
    }
  }
}

const loadedFonts = new Set();
function loadFont(name) {
  const entry = FONT_FAMILIES[name];
  if (!entry || loadedFonts.has(name)) return Promise.resolve();
  loadedFonts.add(name);
  return new Promise((resolve) => {
    const link = document.createElement('link');
    link.rel = 'stylesheet';
    link.href = `https://fonts.googleapis.com/css2?family=${entry[0]}&display=swap`;
    link.onload = resolve;
    link.onerror = resolve;
    document.head.appendChild(link);
  }).then(() => document.fonts.load(`1em "${name}"`).catch(() => {}));
}

function applyDesignFonts(fonts = {}) {
  const root = document.documentElement.style;
  const pending = [];
  for (const [role, cssVar] of Object.entries(FONT_VARS)) {
    const name = String(fonts[role] ?? '').trim();
    if (!FONT_FAMILIES[name] || name === FONT_DEFAULTS[role]) continue;
    root.setProperty(cssVar, `'${name}', ${FONT_FAMILIES[name][1]}`);
    pending.push(loadFont(name));
  }
  // Espera un máximo de ~2 s a que carguen las letras elegidas, para evitar parpadeos.
  return Promise.race([Promise.all(pending), new Promise((r) => setTimeout(r, 2000))]);
}

// ---------- Arranque ----------
(async function init() {
  const page = document.body.dataset.page;
  try {
    const load = (n) => loadJSON('data/' + n + '.json').catch((e) => { console.error(e); return {}; });
    const [general, theme, home, about, contact, design, portfolio] = await Promise.all(
      ['general', 'theme', 'home', 'about', 'contact', 'design', 'portfolio'].map(load)
    );
    const site = {
      brand: { name: general.brand_name },
      footer: { text: general.footer_text },
      theme, home, about, contact,
    };
    applyTheme(site.theme);
    applyDesignColors(design, page);
    applyBrand(site);
    const fontsReady = applyDesignFonts(design.fonts);
    if (page === 'home') renderHome(site);
    if (page === 'about') { renderAbout(site); renderPortfolioButton(portfolio); }
    if (page === 'contact') renderContact(site);
    if (page === 'services') await renderServices();
    if (page === 'work') { renderPortfolioButton(portfolio); await renderWork(); }
    await fontsReady;
  } finally {
    document.documentElement.classList.remove('pending');
  }
})();
