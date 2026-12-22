/* Spoločné časti všetkých stránok: hlavička, pätička, ikony, karta domu, výber zákazníka. */
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const eur = n => Math.round(n).toLocaleString('sk-SK').replace(/\s/g, '\u00a0') + '\u00a0€';
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const IC = {
  arrow: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12h14M13 6l6 6-6 6"/></svg>',
  area: '<svg viewBox="0 0 24 24"><path d="M4 4h16v16H4z M4 9h5 M15 4v5"/></svg>',
  bed: '<svg viewBox="0 0 24 24"><path d="M3 18V7 M3 13h18v5 M21 13a3 3 0 0 0-3-3h-7v3"/><circle cx="7" cy="10.5" r="1.6"/></svg>',
  roof: '<svg viewBox="0 0 24 24"><path d="M3 12l9-7 9 7 M6 10v9h12v-9"/></svg>',
  rotate: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M3 12a9 9 0 0 1 15.5-6.2L21 8 M21 3v5h-5 M21 12a9 9 0 0 1-15.5 6.2L3 16 M3 21v-5h5"/></svg>',
  menu: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M4 7h16M4 12h16M4 17h16"/></svg>',
  user: '<svg viewBox="0 0 24 24"><circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/></svg>',
  phone: '<svg viewBox="0 0 24 24"><path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2"/></svg>',
  mail: '<svg viewBox="0 0 24 24"><rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 7l9 6 9-6"/></svg>',
  pin: '<svg viewBox="0 0 24 24"><path d="M12 21s-7-6.2-7-12a7 7 0 0 1 14 0c0 5.8-7 12-7 12z"/><circle cx="12" cy="9" r="2.5"/></svg>'
};
const LOGO = (cls = '') => `<svg class="${cls}" viewBox="0 0 210 48" aria-hidden="true"><g fill="none" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"><path class="l1" d="M4 24 L24 6 L44 24" stroke="currentColor"/><path class="l2" d="M13 32 L24 22 L35 32" stroke="#d0532f"/><path class="l3" d="M7 42 H41" stroke="currentColor"/></g><text x="56" y="36" font-family="Sora,Segoe UI,Arial,sans-serif" font-weight="700" font-size="32" letter-spacing="-1.2" fill="currentColor">domy<tspan fill="#d0532f">.sk</tspan></text></svg>`;
const img = (id, roof, n = 1) => `img/domy/${id}-${roof}-${n}.jpg`;
const foto = id => `img/foto/domy/${id}.jpg`; /* ilustračná fotka domu; ak chýba, použije sa 3D vizualizácia */
const najnizsia = h => Math.min(...Object.values(h.ceny));

/* uložený výber zákazníka (konfigurátor, dom z katalógu, svojpomocné etapy) – putuje do kontaktného formulára */
const Vyber = {
  get() { try { return JSON.parse(localStorage.getItem('domyVyber') || '{}'); } catch (e) { return {}; } },
  set(k, v) { const o = Vyber.get(); if (v == null) delete o[k]; else o[k] = v; try { localStorage.setItem('domyVyber', JSON.stringify(o)); } catch (e) {} }
};

function karta(h) {
  const roof = Object.keys(h.ceny)[0], roofs = Object.keys(h.ceny).map(r => STRECHY[r]).join(' / ');
  return `<a class="card" href="dom.html#${h.id}"><div class="ph"><img src="${foto(h.id)}" onerror="this.onerror=null;this.src='${img(h.id, roof)}'" alt="Ilustračná fotka – ${esc(h.n)}" loading="lazy" width="1200" height="800"><span class="tag">${roofs} strecha</span></div>
  <div class="bd"><h3>${esc(h.n)}</h3><div class="specs"><span>${IC.area}${String(h.uzit).replace('.', ',')} m²</span><span>${IC.bed}${esc(h.izby)}</span></div>
  <div class="pr"><div><small>Na kľúč, orientačne od</small><b>${eur(najnizsia(h))}</b></div><span class="go" aria-hidden="true">${IC.arrow}</span></div></div></a>`;
}

document.documentElement.classList.add('js');
(function layout() {
  const page = document.body.dataset.page, dark = document.body.dataset.hero === 'dark';
  const links = [['planovac.html', 'Naplánujte si dom', 'planovac'], ['katalog.html', 'Katalóg domov', 'katalog'], ['prerabky.html', 'Prerábky', 'prerabky'], ['index.html#svojpomocne', 'Svojpomocne', 'diy'], ['index.html#postup', 'Ako staviame', 'postup'], ['kontakt.html', 'Kontakt', 'kontakt']];
  const head = document.createElement('header'); head.className = 'site-head' + (dark ? ' on-dark' : '');
  head.innerHTML = `<div class="wrap"><a class="logo" href="index.html" aria-label="domy.sk – úvod">${LOGO(page === 'home' ? 'logo-anim' : '')}</a>
    <nav class="nav" aria-label="Hlavná navigácia">${links.map(l => `<a href="${l[0]}"${l[2] === page ? ' aria-current="page"' : ''}>${l[1]}</a>`).join('')}</nav>
    <a class="btn" href="kontakt.html">Nezáväzná ponuka</a><button class="burger" aria-label="Menu" aria-expanded="false">${IC.menu}</button></div>`;
  document.body.prepend(head);
  const solid = () => head.classList.toggle('solid', scrollY > 40 || !dark); solid(); addEventListener('scroll', solid, { passive: true });
  $('.burger', head).onclick = e => { const o = head.classList.toggle('open'); e.currentTarget.setAttribute('aria-expanded', o); };
  $$('.nav a', head).forEach(a => a.addEventListener('click', () => head.classList.remove('open')));

  const foot = document.createElement('footer'); foot.className = 'site-foot';
  foot.innerHTML = `<div class="wrap"><div class="cols">
    <div><a class="logo" href="index.html" style="color:#fff">${LOGO()}</a><p style="margin-top:16px;max-width:34ch">Rodinná stavebná firma. Montované aj murované domy na kľúč, hrubé stavby a jednotlivé stavebné práce.</p></div>
    <div><h4>Domy</h4><a href="katalog.html">Katalóg domov</a><a href="planovac.html">Naplánujte si dom</a><a href="index.html#svojpomocne">Svojpomocné dokončenie</a><a href="prerabky.html">Prerábky domov</a></div>
    <div><h4>Firma</h4><a href="index.html#postup">Ako staviame</a><a href="index.html#typy">Montované a murované</a><a href="kontakt.html">Kontakt</a></div>
    <div><h4>Kontakt</h4><span>${esc(FIRMA.konatel)}, konateľ</span><a href="${FIRMA.telHref}">${esc(FIRMA.telefon)}</a>${FIRMA.email ? `<a href="mailto:${FIRMA.email}">${esc(FIRMA.email)}</a>` : ''}${FIRMA.region ? `<span>${esc(FIRMA.region)}</span>` : ''}</div></div>
    <div class="bottom"><span>© ${new Date().getFullYear()} domy.sk</span><span>Ceny sú orientačné. Vizualizácie sú ilustračné.</span></div></div>`;
  document.body.append(foot);

  const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } }), { rootMargin: '0px 0px -8% 0px' });
  $$('.reveal').forEach(el => io.observe(el));
})();

/* Odoslanie dopytu e-mailom (FormSubmit). Bez nastaveného e-mailu vráti false. */
async function posliDopyt(data) {
  if (!FIRMA.formEndpoint) return false;
  data._template = 'table'; data._captcha = 'false';
  const r = await fetch(FIRMA.formEndpoint, { method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json' }, body: JSON.stringify(data) });
  if (!r.ok) throw new Error(r.status);
  return true;
}
const zavolajteHTML = () => `Zavolajte nám prosím priamo: ${esc(FIRMA.konatel)}, konateľ, <a href="${FIRMA.telHref}">${esc(FIRMA.telefon)}</a>.`;
