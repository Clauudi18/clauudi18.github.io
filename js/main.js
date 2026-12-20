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
async function renderServices() {
  const list = $('#service-list');
  try {
    const data = await loadJSON('data/services.json');
    list.innerHTML = (data.items || []).map((s, i) => `
      <div class="service-item">
        <div class="num">${String(i + 1).padStart(2, '0')}</div>
        <div>
          <h3>${esc(s.title)}</h3>
          <p>${esc(s.description)}</p>
        </div>
      </div>`).join('') || '<p class="empty-note">Services coming soon.</p>';
  } catch (e) {
    list.innerHTML = '<p class="empty-note">Services are being updated — please check back soon.</p>';
    console.error(e);
  }
}

// ---------- Work ----------
function renderWorkGrid(items) {
  $('#work-grid').innerHTML = items.map((item) => `
    <div class="work-item" data-cat="${esc(item.category)}">
      <img src="${esc(safeUrl(item.image))}" alt="${esc(item.title)}" loading="lazy">
      <span class="tag">${esc(item.category)}</span>
      <div class="caption">${esc(item.title)}</div>
    </div>`).join('');
}

async function renderWork() {
  const grid = $('#work-grid');
  const filters = $('#filters');
  let items = [];
  try {
    items = (await loadJSON('data/work.json')).items || [];
  } catch (e) {
    grid.innerHTML = '<p class="empty-note">Portfolio is being updated — please check back soon.</p>';
    console.error(e);
    return;
  }
  if (!items.length) {
    grid.innerHTML = '<p class="empty-note">New work coming soon.</p>';
    return;
  }
  const cats = [...new Set(items.map((i) => i.category).filter(Boolean))];
  filters.innerHTML = ['All', ...cats].map((c, i) =>
    `<button type="button" data-filter="${esc(c)}" class="${i === 0 ? 'active' : ''}">${esc(c)}</button>`
  ).join('');
  renderWorkGrid(items);
  filters.addEventListener('click', (evt) => {
    const btn = evt.target.closest('button[data-filter]');
    if (!btn) return;
    filters.querySelectorAll('button').forEach((b) => b.classList.remove('active'));
    btn.classList.add('active');
    const cat = btn.dataset.filter;
    renderWorkGrid(cat === 'All' ? items : items.filter((w) => w.category === cat));
  });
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

// ---------- Arranque ----------
(async function init() {
  const page = document.body.dataset.page;
  try {
    const load = (n) => loadJSON('data/' + n + '.json').catch((e) => { console.error(e); return {}; });
    const [general, theme, home, about, contact] = await Promise.all(
      ['general', 'theme', 'home', 'about', 'contact'].map(load)
    );
    const site = {
      brand: { name: general.brand_name },
      footer: { text: general.footer_text },
      theme, home, about, contact,
    };
    applyTheme(site.theme);
    applyBrand(site);
    if (page === 'home') renderHome(site);
    if (page === 'about') renderAbout(site);
    if (page === 'contact') renderContact(site);
    if (page === 'services') await renderServices();
    if (page === 'work') await renderWork();
  } finally {
    document.documentElement.classList.remove('pending');
  }
})();
