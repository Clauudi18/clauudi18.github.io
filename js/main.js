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


// ---------- Idioma (ES / EN) ----------
// Cada texto del panel tiene dos campos: "title" (inglés) y "title_es" (español).
// Si falta uno de los dos, se muestra el otro para no dejar huecos.
const UI = {
  en: {
    skip: 'Skip to content', navLabel: 'Main', langLabel: 'Language',
    nav: { home: 'Home', about: 'About', services: 'Services', work: 'Work', contact: 'Contact' },
    pageTitle: { about: 'About', services: 'Services', work: 'Work', contact: 'Contact' },
    servicesTitle: 'Services', rights: 'All rights reserved.',
    servicesSoon: 'Services coming soon.', servicesErr: 'Services are being updated — please check back soon.',
    portfolioErr: 'Portfolio is being updated — please check back soon.', portfolioBtn: 'View my full portfolio',
    email: 'Email', basedIn: 'Based in', instagram: 'Instagram',
    fName: 'Name', fEmail: 'Email', fMessage: 'Message', fSend: 'Send message',
    fOk: 'Thank you! Your message has been sent.', fFail: 'Sorry, the message could not be sent. Please try again or write to ', fMe: 'me directly', fSubject: 'Message from ',
    mq: { close: 'Close', prev: 'Previous photo', next: 'Next photo', photo: 'Photo', photosSoon: 'Photos coming soon', openPdf: 'Open PDF', svgLabel: 'Interactive mannequin: choose a section', soon: 'New work coming soon.', section: 'Section' },
  },
  es: {
    skip: 'Ir al contenido', navLabel: 'Principal', langLabel: 'Idioma',
    nav: { home: 'Inicio', about: 'Sobre mí', services: 'Servicios', work: 'Trabajos', contact: 'Contacto' },
    pageTitle: { about: 'Sobre mí', services: 'Servicios', work: 'Trabajos', contact: 'Contacto' },
    servicesTitle: 'Servicios', rights: 'Todos los derechos reservados.',
    servicesSoon: 'Próximamente nuevos servicios.', servicesErr: 'Estamos actualizando los servicios. Vuelve pronto.',
    portfolioErr: 'Estamos actualizando el portfolio. Vuelve pronto.', portfolioBtn: 'Ver mi portfolio completo',
    email: 'Email', basedIn: 'Ubicación', instagram: 'Instagram',
    fName: 'Nombre', fEmail: 'Email', fMessage: 'Mensaje', fSend: 'Enviar mensaje',
    fOk: '¡Gracias! Tu mensaje ha sido enviado.', fFail: 'Lo siento, no se pudo enviar el mensaje. Inténtalo de nuevo o escribe a ', fMe: 'mí directamente', fSubject: 'Mensaje de ',
    mq: { close: 'Cerrar', prev: 'Foto anterior', next: 'Foto siguiente', photo: 'Foto', photosSoon: 'Fotos próximamente', openPdf: 'Abrir PDF', svgLabel: 'Maniquí interactivo: elige una sección', soon: 'Próximamente nuevos trabajos.', section: 'Sección' },
  },
};

let LANG = 'en';
const T = () => UI[LANG];

function detectLang() {
  try {
    const q = new URLSearchParams(location.search).get('lang');
    if (q === 'es' || q === 'en') return q;
  } catch (e) { /* nada */ }
  try {
    const saved = localStorage.getItem('lang');
    if (saved === 'es' || saved === 'en') return saved;
  } catch (e) { /* el navegador no deja guardar: se usa el idioma del navegador */ }
  return /^es\b/i.test(navigator.language || '') ? 'es' : 'en';
}

// texto del idioma actual (campo "x" = inglés, "x_es" = español); si falta, usa el otro
function tr(obj, key) {
  if (!obj) return '';
  const en = obj[key], es = obj[key + '_es'];
  const v = LANG === 'es' ? (es || en) : (en || es);
  return v == null ? '' : v;
}
// igual para listas (p. ej. párrafos)
function trList(obj, key) {
  if (!obj) return [];
  const en = Array.isArray(obj[key]) ? obj[key] : [];
  const es = Array.isArray(obj[key + '_es']) ? obj[key + '_es'] : [];
  const pick = LANG === 'es' ? (es.length ? es : en) : (en.length ? en : es);
  return pick.filter(Boolean);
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
  if (footerText) footerText.textContent = tr(site.footer, 'text') || T().rights;
  const year = $('#year');
  if (year) year.textContent = new Date().getFullYear();
}

// ---------- Home ----------
function renderHome(site) {
  const h = site.home || {};
  const hero = $('#hero-img');
  if (hero) {
    if (safeUrl(h.hero_image)) hero.src = safeUrl(h.hero_image);
    hero.alt = tr(h, 'hero_alt');
  }
  const tag = $('#hero-tagline');
  if (tag && tr(h, 'tagline')) tag.textContent = tr(h, 'tagline');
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
  if ($('#about-title') && tr(a, 'title')) $('#about-title').textContent = tr(a, 'title');
  $('#about-text').innerHTML = paragraphs(trList(a, 'paragraphs'));
  const quote = $('#about-quote');
  const q = tr(a, 'quote');
  if (q) { quote.textContent = q; quote.hidden = false; } else { quote.hidden = true; }
  if ($('#experience-title') && tr(a, 'experience_title')) $('#experience-title').textContent = tr(a, 'experience_title');
  $('#experience-list').innerHTML = (a.experience || []).map((e) => `
    <div class="exp-item">
      <div class="exp-head">
        <div class="role">${esc(tr(e, 'role'))}</div>
        ${tr(e, 'company') ? `<div class="company">${esc(tr(e, 'company'))}</div>` : ''}
      </div>
      <p>${esc(tr(e, 'description'))}</p>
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
    const data = DATA.services || (DATA.services = await loadJSON('data/services.json'));
    list.innerHTML = (data.items || []).map((s, i) => {
      const img = safeUrl(s.image) || SERVICE_PLACEHOLDERS[i % SERVICE_PLACEHOLDERS.length];
      return `
      <article class="service-card">
        <div class="service-photo">
          <img src="${esc(img)}" alt="${esc(tr(s, 'title'))}" loading="lazy">
          <span class="service-tag">${String(i + 1).padStart(2, '0')}</span>
        </div>
        <div class="service-body">
          <h3>${esc(tr(s, 'title'))}</h3>
          <p>${esc(tr(s, 'description'))}</p>
        </div>
      </article>`;
    }).join('') || `<p class="empty-note">${esc(T().servicesSoon)}</p>`;
  } catch (e) {
    list.innerHTML = `<p class="empty-note">${esc(T().servicesErr)}</p>`;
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
  const label = String(tr(portfolio, 'label') || '').trim() || T().portfolioBtn;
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
    data = DATA.mannequin || (DATA.mannequin = await loadJSON('data/mannequin.json'));
  } catch (e) {
    root.innerHTML = `<p class="empty-note">${esc(T().portfolioErr)}</p>`;
    console.error(e);
    return;
  }
  if ($('#work-title') && tr(data, 'title')) $('#work-title').textContent = tr(data, 'title');
  if ($('#work-intro')) $('#work-intro').textContent = tr(data, 'intro');
  const sections = (Array.isArray(data.sections) ? data.sections : [])
    .filter(Boolean)
    .map((s) => ({
      title: tr(s, 'title'),
      description: tr(s, 'description'),
      images: Array.isArray(s.images) ? s.images : [],
      pdfs: (Array.isArray(s.pdfs) ? s.pdfs : []).map((d) => ({ label: tr(d, 'label'), file: d && d.file, link: d && d.link })),
    }))
    .filter((s) => s.title || s.description || s.images.length || s.pdfs.length);
  if (typeof window.renderMannequin !== 'function') {
    root.innerHTML = `<p class="empty-note">${esc(T().portfolioErr)}</p>`;
    return;
  }
  window.renderMannequin(root, sections, { esc, safeUrl, ui: T().mq });
}

// ---------- Contact ----------
function renderContact(site) {
  const c = site.contact || {};
  if ($('#contact-title') && tr(c, 'title')) $('#contact-title').textContent = tr(c, 'title');

  const insta = String(c.instagram || '').replace(/^@/, '').trim();
  const rows = [];
  if (c.email) rows.push([T().email, `<a href="mailto:${esc(c.email)}">${esc(c.email)}</a>`]);
  if (tr(c, 'location')) rows.push([T().basedIn, esc(tr(c, 'location'))]);
  if (insta) rows.push([T().instagram, `<a href="https://instagram.com/${encodeURIComponent(insta)}" target="_blank" rel="noopener">@${esc(insta)}</a>`]);
  $('#contact-info').innerHTML =
    rows.map(([l, v]) => `<p class="label">${l}</p><p class="value">${v}</p>`).join('') +
    (tr(c, 'intro') ? `<p>${esc(tr(c, 'intro'))}</p>` : '');

  const wrap = $('#contact-form-wrap');
  const endpoint = String(c.form_endpoint || '').trim();
  if (!endpoint && !c.email) { wrap.innerHTML = ''; return; }

  wrap.innerHTML = `
    <form class="contact-form" id="contact-form">
      <div><label for="name">${esc(T().fName)}</label><input type="text" id="name" name="name" required></div>
      <div><label for="email">${esc(T().fEmail)}</label><input type="email" id="email" name="email" required></div>
      <div><label for="message">${esc(T().fMessage)}</label><textarea id="message" name="message" required></textarea></div>
      <button type="submit">${esc(T().fSend)}</button>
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
        note.textContent = T().fOk;
      } catch (err) {
        note.className = 'form-note';
        note.textContent = T().fFail + (c.email || T().fMe) + '.';
      }
    } else {
      // Sin servicio de formularios: abre el correo del visitante con el mensaje preparado.
      const subject = encodeURIComponent(T().fSubject + data.name);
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

// ---------- Textos fijos de la página y selector de idioma ----------
const DATA = {};   // archivos ya cargados (para no pedirlos otra vez al cambiar de idioma)

function translateChrome(page, site) {
  const t = T();
  document.documentElement.lang = LANG;
  const skip = $('.skip-link'); if (skip) skip.textContent = t.skip;
  const nav = $('nav.pills'); if (nav) nav.setAttribute('aria-label', t.navLabel);
  const hrefKey = { 'index.html': 'home', 'about.html': 'about', 'services.html': 'services', 'work.html': 'work', 'contact.html': 'contact' };
  document.querySelectorAll('nav.pills a').forEach((a) => {
    const k = hrefKey[a.getAttribute('href')]; if (k) a.textContent = t.nav[k];
  });
  document.querySelectorAll('.card-link').forEach((a) => {
    const k = hrefKey[a.getAttribute('href')]; const h = $('h3', a); if (k && h) h.textContent = t.nav[k];
  });
  if (page === 'services') { const h = $('.section-title'); if (h) h.textContent = t.servicesTitle; }
  const brand = site.brand?.name || 'Claudia Jiménez';
  if (page === 'home') {
    document.title = brand + ' — ' + (LANG === 'es' ? 'Estilismo y diseño de moda' : 'Fashion Styling & Design');
  } else if (t.pageTitle[page]) {
    document.title = t.pageTitle[page] + ' — ' + brand;
  }
  const sw = $('.lang-switch');
  if (sw) { sw.setAttribute('aria-label', t.langLabel); sw.dataset.lang = LANG; sw.querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.lang === LANG))); }
}

// Botón ES | EN arriba a la derecha (se añade solo; no hace falta tocar el HTML)
function buildLangSwitch(onChange) {
  const header = $('header.site-header');
  const nav = $('nav.pills', header);
  if (!header || !nav || $('.lang-switch', header)) return;
  const right = document.createElement('div');
  right.className = 'header-right';
  nav.replaceWith(right);
  right.appendChild(nav);
  const sw = document.createElement('div');
  sw.className = 'lang-switch';
  sw.setAttribute('role', 'group');
  sw.innerHTML = `
    <svg class="lang-globe" viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c2.6 2.7 3.9 5.7 3.9 9s-1.3 6.3-3.9 9c-2.6-2.7-3.9-5.7-3.9-9S9.4 5.7 12 3z"/></svg>
    <span class="lang-seg">
      <span class="lang-thumb" aria-hidden="true"></span>
      <button type="button" data-lang="es" lang="es" title="Español">ES</button>
      <button type="button" data-lang="en" lang="en" title="English">EN</button>
    </span>`;
  right.appendChild(sw);
  sw.addEventListener('click', (e) => {
    const b = e.target.closest('button[data-lang]');
    if (!b || b.dataset.lang === LANG) return;
    LANG = b.dataset.lang;
    try { localStorage.setItem('lang', LANG); } catch (err) { /* sin guardar */ }
    onChange();
  });
}

// ---------- Arranque ----------
(async function init() {
  const page = document.body.dataset.page;
  try {
    LANG = detectLang();
    const load = (n) => loadJSON('data/' + n + '.json').catch((e) => { console.error(e); return {}; });
    const [general, theme, home, about, contact, design, portfolio] = await Promise.all(
      ['general', 'theme', 'home', 'about', 'contact', 'design', 'portfolio'].map(load)
    );
    const site = {
      brand: { name: general.brand_name },
      footer: { text: general.footer_text, text_es: general.footer_text_es },
      theme, home, about, contact,
    };
    applyTheme(site.theme);
    applyDesignColors(design, page);
    const fontsReady = applyDesignFonts(design.fonts);

    const renderPage = async () => {
      translateChrome(page, site);
      applyBrand(site);
      if (page === 'home') renderHome(site);
      if (page === 'about') { renderAbout(site); renderPortfolioButton(portfolio); }
      if (page === 'contact') renderContact(site);
      if (page === 'services') await renderServices();
      if (page === 'work') { renderPortfolioButton(portfolio); await renderWork(); }
    };
    buildLangSwitch(renderPage);
    await renderPage();
    await fontsReady;
  } finally {
    document.documentElement.classList.remove('pending');
  }
})();
