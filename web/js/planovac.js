/* Plánovač domu: 1. exteriér (3D), 2. interiér (miestnosti + schéma dispozície), 3. súhrn. Stav sa ukladá do localStorage. */
{
  const WALLS = [['#f2efe9', 'Biela'], ['#e6dccb', 'Piesková'], ['#cfd1cf', 'Svetlosivá'], ['#4a4e52', 'Antracit']];
  const ROOFC = [['#3a3e43', 'Antracit'], ['#9a4a30', 'Tehlová'], ['#5a4334', 'Hnedá'], ['#6d7175', 'Sivá']];
  const EXTRAS = [['garage', 'Garáž'], ['terrace', 'Terasa s pergolou'], ['glass', 'Veľké presklenie'], ['wood', 'Drevený obklad']];
  const ROOF_SVG = {
    sedlova: '<path d="M4 15 L22 4 L40 15 M9 13v13h26V13"/>', valbova: '<path d="M3 15 L14 6 H30 L41 15 Z M9 15v11h26V15"/>',
    plocha: '<path d="M6 9 H38 M9 9v17h26V9"/>', pultova: '<path d="M5 14 L39 5 M9 13v13h26V8"/>'
  };
  const saved = Vyber.get().plan || {};
  const ext0 = Object.assign({ w: 14, d: 10, floors: 1, roof: 'sedlova', wall: WALLS[0][0], roofCol: ROOFC[0][0], garage: false, terrace: true, glass: true, wood: true }, saved.ext || {});
  const ext = Object.assign(ext0, { floors: 1 }); if (saved.layout && saved.layout.floors && saved.layout.floors.length > 1) saved.layout = null;
  const rooms = {}; MIESTNOSTI.forEach(m => rooms[m.k] = Object.assign({ pocet: m.pocet, m2: m.m2, typ: m.typ ? m.typ[0][0] : null, moznosti: [] }, (saved.rooms || {})[m.k] || {}));
  let notes = saved.notes || '';
  const n1 = x => String(+x.toFixed(1)).replace('.', ',');
  const usable = () => ext.w * ext.d * ext.floors * .82;
  const roomsTotal = () => MIESTNOSTI.reduce((s, m) => s + rooms[m.k].pocet * rooms[m.k].m2, 0);
  let touched = !!saved.ext;
  function save(force) { if (force) touched = true; if (!touched) return; Vyber.set('plan', { ext, rooms, notes, layout, text: textSummary() }); }

  /* ---------- kroky ---------- */
  let step = 1, view = null;
  function go(s) {
    step = s; [1, 2, 3].forEach(i => $('#s' + i).hidden = i !== s);
    $$('#tabs button').forEach(b => { b.setAttribute('aria-selected', +b.dataset.s === s); });
    if (s === 2) drawRooms(); if (s === 3) drawSummary();
    if (typeof showGuide === 'function') showGuide(s);
    if (s === 1 && view) view.setView();
    const top = $('#tabs').getBoundingClientRect().top + scrollY - 90; if (scrollY > top) scrollTo({ top, behavior: 'smooth' });
    if (history.replaceState) history.replaceState(null, '', '#krok' + s);
  }
  $('#tabs').onclick = e => { const b = e.target.closest('button'); if (b) go(+b.dataset.s); };
  $$('[data-go]').forEach(b => b.onclick = () => go(+b.dataset.go));

  /* ---------- 1. exteriér ---------- */
  $('#roofs').innerHTML = Object.keys(STRECHY).map(k => `<button data-v="${k}" aria-label="${STRECHY[k]} strecha"><svg viewBox="0 0 44 30" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linejoin="round">${ROOF_SVG[k]}</svg>${STRECHY[k]}</button>`).join('');
  const sw = (el, list) => $(el).innerHTML = list.map(([c, n]) => `<button data-v="${c}" style="background:${c}" aria-label="${n}" title="${n}"></button>`).join('');
  sw('#wall', WALLS); sw('#roofCol', ROOFC);
  $('#extras').innerHTML = EXTRAS.map(([k, n]) => `<button class="tg" data-k="${k}"><i></i>${n}</button>`).join('');
  try { view = House3D.view($('#cfg3d'), { drag: true, az: -.62, el: .2 }); } catch (e) { $('#stage').insertAdjacentHTML('beforeend', '<p class="note" style="position:absolute;inset:auto 16px 16px">3D náhľad sa v tomto prehliadači nedá zobraziť.</p>'); }
  $('#rotL').onclick = () => view && view.setView(view.az - Math.PI / 4);
  $('#rotR').onclick = () => view && view.setView(view.az + Math.PI / 4);
  function extUpdate() {
    $$('#roofs button').forEach(b => b.setAttribute('aria-pressed', b.dataset.v === ext.roof));
    $$('#wall button').forEach(b => b.setAttribute('aria-pressed', b.dataset.v === ext.wall));
    $$('#roofCol button').forEach(b => b.setAttribute('aria-pressed', b.dataset.v === ext.roofCol));
    $$('#extras .tg').forEach(b => b.setAttribute('aria-pressed', !!ext[b.dataset.k]));
    $('#w').value = ext.w; $('#d').value = ext.d; $('#wO').textContent = n1(ext.w) + ' m'; $('#dO').textContent = n1(ext.d) + ' m';
    $('#sZast').textContent = Math.round(ext.w * ext.d) + ' m²'; $('#sArea').textContent = '≈ ' + Math.round(usable()) + ' m²';
    if (view) view.set(ext); save();
  }
  let raf = 0; const later = () => { touched = true; cancelAnimationFrame(raf); raf = requestAnimationFrame(extUpdate); };
  const pick = (sel, key, num) => $(sel).onclick = e => { const b = e.target.closest('button'); if (b) { ext[key] = num ? +b.dataset.v : b.dataset.v; later(); } };
  pick('#roofs', 'roof'); pick('#wall', 'wall'); pick('#roofCol', 'roofCol');
  $('#extras').onclick = e => { const b = e.target.closest('.tg'); if (b) { ext[b.dataset.k] = !ext[b.dataset.k]; later(); } };
  $('#w').oninput = e => { ext.w = +e.target.value; later(); }; $('#d').oninput = e => { ext.d = +e.target.value; later(); };

  /* ---------- 2. interiér: pôdorys ---------- */
  const P = Pudorys;
  let layout = saved.layout || null, fl = 0, selId = null, mode = '2d', v3 = null;
  const dims = () => ({ IW: +(ext.w - 2 * P.OW).toFixed(2), ID: +(ext.d - 2 * P.OW).toFixed(2) });
  function ensureLayout() {
    const { IW, ID } = dims();
    if (!layout || layout.floors.length !== ext.floors) {
      layout = { IW, ID, floors: P.program(rooms, ext.floors).map(list => P.auto(list, IW, ID)) };
    } else if (Math.abs(layout.IW - IW) > .01 || Math.abs(layout.ID - ID) > .01) {
      const sx = IW / layout.IW, sy = ID / layout.ID;
      layout.floors.forEach(rs => rs.forEach(r => { r.x = P.sn(r.x * sx); r.w = P.sn(r.w * sx); r.y = P.sn(r.y * sy); r.h = P.sn(r.h * sy); r.w = Math.min(r.w, IW - r.x); r.h = Math.min(r.h, ID - r.y); }));
      layout.IW = IW; layout.ID = ID;
    }
    if (fl >= layout.floors.length) fl = 0;
  }
  const L = (i = fl) => ({ rooms: layout.floors[i], IW: layout.IW, ID: layout.ID, upper: i > 0 });
  const cur = () => layout.floors[fl];
  const selRoom = () => cur().find(r => r.id === selId);

  const svgEl = $('#pdSvg');
  function draw() {
    const out = P.svg(L(), { sel: selId, edit: true, hs: Math.max(.3, Math.min(.6, layout.IW / 26)) });
    svgEl.setAttribute('viewBox', out.vb.join(' ')); svgEl.innerHTML = out.inner;
    $('#pdStage').style.aspectRatio = `${out.vb[2]} / ${Math.max(out.vb[3], out.vb[2] * .55)}`;
    fit(); panel(); save(true);
    if (mode === '3d' && v3) v3.set(L());
  }
  function drawRooms() {
    ensureLayout();
    $('#pdFloors').hidden = layout.floors.length < 2;
    $('#pdFloors').innerHTML = layout.floors.map((_, i) => `<button data-v="${i}" aria-pressed="${i === fl}">${i ? 'Poschodie' : 'Prízemie'}</button>`).join('');
    $('#pdAdd').innerHTML = Object.values(P.TYPES).filter(t => t.k !== 'schody').map(t => `<button type="button" data-k="${t.k}">${t.foto ? `<img src="img/foto/${t.foto}.jpg" alt="" loading="lazy" onerror="this.remove()">` : '<span class="ph0">+</span>'}<span>${t.n}</span></button>`).join('');
    draw();
  }
  $('#pdFloors').onclick = e => { const b = e.target.closest('button'); if (!b) return; fl = +b.dataset.v; selId = null; $$('#pdFloors button').forEach(x => x.setAttribute('aria-pressed', x === b)); draw(); };
  $('#pdView').onclick = e => {
    const b = e.target.closest('button'); if (!b) return; mode = b.dataset.v; $$('#pdView button').forEach(x => x.setAttribute('aria-pressed', x === b));
    $('#pdSvg').hidden = mode !== '2d'; $('#pd3d').hidden = mode !== '3d';
    $('#pdHint').textContent = mode === '3d' ? 'Ťahaním dom otočíte a nakloníte' : 'Kliknite na miestnosť, ťahaním ju presuniete, za okraje zmeníte veľkosť';
    if (mode === '3d') { try { if (!v3) v3 = P.view3D($('#pd3d')); v3.start(); v3.set(L()); } catch (err) { $('#pdHint').textContent = '3D pohľad sa v tomto prehliadači nedá zobraziť.'; } } else if (v3) v3.stop();
  };
  $('#pdReset').onclick = () => { layout = null; selId = null; ensureLayout(); drawRooms(); };

  /* ťahanie a zmena veľkosti */
  let drag = null;
  const pt = e => { const p = svgEl.createSVGPoint(); p.x = e.clientX; p.y = e.clientY; return p.matrixTransform(svgEl.getScreenCTM().inverse()); };
  svgEl.style.touchAction = 'none';
  svgEl.addEventListener('pointerdown', e => {
    const h = e.target.closest('.hdl'), rm = e.target.closest('.rm');
    if (h && selRoom()) { const r = selRoom(); drag = { h: h.dataset.h, p0: pt(e), r0: { ...r } }; }
    else if (rm) { selId = rm.dataset.id; const r = selRoom(); drag = { h: 'move', p0: pt(e), r0: { ...r } }; draw(); }
    else { selId = null; draw(); return; }
    svgEl.setPointerCapture(e.pointerId); e.preventDefault();
  });
  svgEl.addEventListener('pointermove', e => {
    if (!drag) return; const r = selRoom(); if (!r) return; const p = pt(e), dx = p.x - drag.p0.x, dy = p.y - drag.p0.y, o = drag.r0, { IW, ID } = layout, MIN = 1;
    if (drag.h === 'move') { r.x = Math.max(0, Math.min(IW - r.w, P.sn(o.x + dx))); r.y = Math.max(0, Math.min(ID - r.h, P.sn(o.y + dy))); }
    else {
      if (drag.h.includes('e')) r.w = Math.max(MIN, Math.min(IW - o.x, P.sn(o.w + dx)));
      if (drag.h.includes('s')) r.h = Math.max(MIN, Math.min(ID - o.y, P.sn(o.h + dy)));
      if (drag.h.includes('w')) { const x = Math.max(0, Math.min(o.x + o.w - MIN, P.sn(o.x + dx))); r.w = +(o.x + o.w - x).toFixed(2); r.x = x; }
      if (drag.h.includes('n')) { const y = Math.max(0, Math.min(o.y + o.h - MIN, P.sn(o.y + dy))); r.h = +(o.y + o.h - y).toFixed(2); r.y = y; }
    }
    r.x = +r.x.toFixed(2); r.y = +r.y.toFixed(2); r.w = +r.w.toFixed(2); r.h = +r.h.toFixed(2);
    draw();
  });
  ['pointerup', 'pointercancel'].forEach(t => svgEl.addEventListener(t, () => drag = null));
  svgEl.addEventListener('keydown', e => {
    const r = selRoom(); if (!r) return; const st = e.shiftKey ? .5 : .1, { IW, ID } = layout;
    const mv = { ArrowLeft: [-st, 0], ArrowRight: [st, 0], ArrowUp: [0, -st], ArrowDown: [0, st] }[e.key];
    if (mv) { r.x = +Math.max(0, Math.min(IW - r.w, r.x + mv[0])).toFixed(2); r.y = +Math.max(0, Math.min(ID - r.h, r.y + mv[1])).toFixed(2); draw(); e.preventDefault(); }
    if (e.key === 'Delete' || e.key === 'Backspace') { remove(); e.preventDefault(); }
  });

  /* panel zvolenej miestnosti */
  function panel() {
    const r = selRoom(), el = $('#pdSel');
    if (!r) { el.innerHTML = '<b style="font-family:var(--head)">Upravte rozloženie</b><p class="note">Kliknite na miestnosť v pôdoryse. Potom ju môžete presunúť, zmeniť jej rozmery, premenovať alebo spojiť do otvoreného priestoru.</p>'; return; }
    if (el.dataset.id === r.id && el.contains(document.activeElement) && document.activeElement.tagName === 'INPUT') { $('#pW').value = r.w; $('#pH').value = r.h; $('#pA').textContent = P.n1(r.w * r.h) + ' m²'; return; }
    const t = P.TYPES[r.k] || {}; el.dataset.id = r.id;
    el.innerHTML = `<div style="display:flex;justify-content:space-between;align-items:baseline;gap:10px"><b style="font-family:var(--head);font-size:18px">${esc(r.n)}</b><span id="pA" class="note">${P.n1(r.w * r.h)} m²</span></div>
      <label class="pf">Názov<input id="pN" value="${esc(r.n)}" maxlength="40"></label>
      <div class="pf2"><label class="pf">Šírka (m)<input id="pW" type="number" min="1" step="0.1" value="${r.w}"></label><label class="pf">Hĺbka (m)<input id="pH" type="number" min="1" step="0.1" value="${r.h}"></label></div>
      ${t.typ ? `<div class="seg sm" id="pT">${t.typ.map(([v, n]) => `<button type="button" data-v="${v}" aria-pressed="${r.typ === v}">${n}</button>`).join('')}</div>` : ''}
      ${t.moznosti ? `<div class="diy-mini" id="pO">${t.moznosti.map(([v, n]) => `<button type="button" data-v="${v}" aria-pressed="${(r.opt || []).includes(v)}">${n}</button>`).join('')}</div>` : ''}
      <button type="button" class="tg" id="pOpen" aria-pressed="${!!r.open}"><i></i>Otvorený priestor (bez steny k susednému otvorenému priestoru)</button>
      <div class="pd-acts"><button type="button" class="btn ghost sm" id="pRot" style="color:var(--ink)">Otočiť</button><button type="button" class="btn ghost sm" id="pDup" style="color:var(--ink)">Duplikovať</button><button type="button" class="btn ghost sm" id="pDel" style="color:#b3431f">Odstrániť</button></div>`;
    $('#pN').oninput = e => { r.n = e.target.value || t.n; svgEl.innerHTML = P.svg(L(), { sel: selId, edit: true, hs: Math.max(.3, Math.min(.6, layout.IW / 26)) }).inner; save(true); };
    const setWH = () => { const { IW, ID } = layout; r.w = Math.max(1, Math.min(IW - r.x, P.sn(+$('#pW').value || r.w))); r.h = Math.max(1, Math.min(ID - r.y, P.sn(+$('#pH').value || r.h))); draw(); };
    $('#pW').onchange = setWH; $('#pH').onchange = setWH;
    $('#pT') && ($('#pT').onclick = e => { const b = e.target.closest('button'); if (b) { r.typ = b.dataset.v; el.dataset.id = ''; draw(); } });
    $('#pO') && ($('#pO').onclick = e => { const b = e.target.closest('button'); if (b) { r.opt = r.opt || []; r.opt = r.opt.includes(b.dataset.v) ? r.opt.filter(x => x !== b.dataset.v) : [...r.opt, b.dataset.v]; el.dataset.id = ''; draw(); } });
    $('#pOpen').onclick = () => { r.open = !r.open; el.dataset.id = ''; draw(); };
    $('#pRot').onclick = () => { const { IW, ID } = layout; [r.w, r.h] = [Math.min(r.h, IW - r.x), Math.min(r.w, ID - r.y)]; el.dataset.id = ''; draw(); };
    $('#pDup').onclick = () => { const c = JSON.parse(JSON.stringify(r)); c.id = P.nid(); place(c); cur().push(c); selId = c.id; el.dataset.id = ''; draw(); };
    $('#pDel').onclick = remove;
  }
  function remove() { const i = cur().findIndex(r => r.id === selId); if (i < 0) return; cur().splice(i, 1); selId = null; $('#pdSel').dataset.id = ''; draw(); }
  function place(r) {
    const { IW, ID } = layout, rs = cur(), free = (x, y) => !rs.some(o => x < o.x + o.w - .05 && x + r.w > o.x + .05 && y < o.y + o.h - .05 && y + r.h > o.y + .05);
    for (let y = 0; y <= ID - r.h + .001; y += .5) for (let x = 0; x <= IW - r.w + .001; x += .5) if (free(x, y)) { r.x = +x.toFixed(2); r.y = +y.toFixed(2); return true; }
    r.x = P.sn((IW - r.w) / 2); r.y = P.sn((ID - r.h) / 2); return false;
  }
  $('#pdAdd').onclick = e => {
    const b = e.target.closest('button'); if (!b) return; const t = P.TYPES[b.dataset.k], { IW, ID } = layout;
    const side = Math.sqrt(t.m2 || 8), w = Math.min(IW, P.sn(Math.max(1.2, side * 1.15))), h = Math.min(ID, P.sn(Math.max(1.2, (t.m2 || 8) / w)));
    const n = cur().filter(r => r.k === t.k).length;
    const r = { id: P.nid(), k: t.k, n: t.n + (n ? ' ' + (n + 1) : ''), w, h, x: 0, y: 0, open: false, typ: t.typ ? t.typ[0][0] : null, opt: [] };
    const ok = place(r); cur().push(r); selId = r.id; $('#pdSel').dataset.id = ''; draw();
    if (!ok) $('#fMsg').textContent = 'Miestnosť sa nezmestila na voľné miesto. Presuňte ju alebo zmenšite iné miestnosti (prekrytia sú zvýraznené červenou).';
  };

  function fit() {
    const tot = cur().reduce((s, r) => s + r.w * r.h, 0), u = layout.IW * layout.ID, pct = tot / u * 100, cl = P.analyze(L()).clash.size;
    $('#fRooms').textContent = Math.round(tot) + ' m²'; $('#fHouse').textContent = Math.round(u) + ' m²';
    const m = $('#fMeter'); m.style.width = Math.min(100, pct) + '%'; m.style.background = cl || pct > 101 ? '#c2410c' : pct > 90 ? '#4d7c3a' : 'var(--acc)';
    $('#fMsg').textContent = cl ? 'Niektoré miestnosti sa prekrývajú (červené). Presuňte ich alebo zmenšite.' : pct < 97 ? `Nevyužitá plocha (šrafovaná): približne ${Math.round(u - tot)} m². Môžete zväčšiť miestnosti alebo pridať novú.` : 'Rozloženie vypĺňa celé podlažie.';
  }

  /* ---------- 3. súhrn ---------- */
  function snap3D() { const c = document.createElement('canvas'); c.width = 1600; c.height = 1000; c.style.cssText = 'position:fixed;left:-9999px;width:1600px;height:1000px'; document.body.appendChild(c); const v = P.view3D(c, { fixed: true }); v.set(L(0)); const d = v.snapshot(1600, 1000); v.dispose(); c.remove(); return d; }
  function roomRows() { return layout.floors.map((rs, i) => ({ f: layout.floors.length > 1 ? (i ? 'Poschodie' : 'Prízemie') : '', rs })); }
  function extLines() {
    const ex = EXTRAS.filter(([k]) => ext[k]).map(([, n]) => n);
    return [['Typ', 'Bungalov (jednopodlažný dom)'], ['Vonkajšie rozmery', `${n1(ext.w)} × ${n1(ext.d)} m (zastavaná ≈ ${Math.round(ext.w * ext.d)} m²)`],
      ['Strecha', `${STRECHY[ext.roof]}, ${ROOFC.find(x => x[0] === ext.roofCol)[1].toLowerCase()}`], ['Fasáda', WALLS.find(x => x[0] === ext.wall)[1]], ['Doplnky', ex.length ? ex.join(', ') : 'žiadne']];
  }
  function extra(r) { const t = P.TYPES[r.k] || {}; return [t.typ ? (t.typ.find(x => x[0] === r.typ) || [, ''])[1] : '', ...(t.moznosti || []).filter(o => (r.opt || []).includes(o[0])).map(o => o[1]), r.open ? 'otvorený priestor' : ''].filter(Boolean).join(', '); }
  function textSummary() {
    if (!layout) return extLines().map(([a, b]) => `${a}: ${b}`).join('; ');
    return extLines().map(([a, b]) => `${a}: ${b}`).join('; ') + ' | ' + roomRows().map(({ f, rs }) => (f ? f + ': ' : 'Miestnosti: ') + rs.map(r => `${r.n} ${P.n1(r.w * r.h)} m² (${P.n1(r.w)}×${P.n1(r.h)} m${extra(r) ? ', ' + extra(r) : ''})`).join('; ')).join(' | ') + (notes ? ' | Poznámky: ' + notes : '');
  }
  function drawSummary() {
    ensureLayout(); $('#notes').value = notes;
    const plans = layout.floors.map((rs, i) => { const o = P.svg(L(i), { pid: 's' + i }); return `<figure class="plan"><figcaption>${layout.floors.length > 1 ? (i ? 'Poschodie' : 'Prízemie') : 'Pôdorys'}<span>${n1(ext.w)} × ${n1(ext.d)} m</span></figcaption><svg viewBox="${o.vb.join(' ')}" role="img" aria-label="Pôdorys">${o.inner}</svg></figure>`; }).join('');
    let snap = '';
    try { snap = lastSnap = snap3D(); } catch (e) {}
    $('#summary').innerHTML = `<div style="display:flex;justify-content:space-between;align-items:flex-end;gap:12px;flex-wrap:wrap"><h2 style="font-size:clamp(26px,3vw,36px)">Váš plán domu</h2><span class="note">${new Date().toLocaleDateString('sk-SK')} · domy.sk</span></div>
      <div class="sum-plans">${plans}</div>
      ${snap ? `<figure class="plan"><figcaption>3D pohľad${layout.floors.length > 1 ? ' – prízemie' : ''}</figcaption><img src="${snap}" alt="3D pohľad do domu" style="width:100%;border-radius:12px;background:#eef1f3"></figure>` : ''}
      <div class="sum-cols"><div><h3 class="sh">Exteriér</h3><table class="params"><tbody>${extLines().map(([a, b]) => `<tr><td>${a}</td><td>${esc(b)}</td></tr>`).join('')}</tbody></table></div>
      <div>${roomRows().map(({ f, rs }) => `<h3 class="sh">${f || 'Miestnosti'} · ${Math.round(rs.reduce((s, r) => s + r.w * r.h, 0))} m²</h3><table class="params num"><tbody>${rs.map(r => `<tr><td>${esc(r.n)}${extra(r) ? `<small class="note" style="display:block">${esc(extra(r))}</small>` : ''}</td><td>${P.n1(r.w * r.h)} m²<small class="note" style="display:block">${P.n1(r.w)} × ${P.n1(r.h)} m</small></td></tr>`).join('')}</tbody></table>`).join('')}</div></div>
      ${notes ? `<div><h3 class="sh">Poznámky</h3><p>${esc(notes)}</p></div>` : ''}
      <p class="note">Orientačný plán na konzultáciu. Presnú dispozíciu a statiku navrhne projektant.</p>`;
  }
  $('#notes').addEventListener('input', e => { notes = e.target.value; save(true); });
  $('#send').addEventListener('click', () => save(true));
  /* ---------- PDF a tlač ---------- */
  const inArtifact = !!window.claude;
  if (inArtifact) $('#print').hidden = true;
  $('#print').onclick = () => { try { window.print(); } catch (e) {} };
  let lastSnap = '';
  function loadScript(src) { return new Promise((ok, no) => { const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = no; document.head.appendChild(s); }); }
  async function jsPDFlib() {
    if (window.jspdf) return window.jspdf.jsPDF;
    try { await loadScript('https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js'); } catch (e) { await loadScript('js/vendor/jspdf.umd.min.js'); }
    return window.jspdf.jsPDF;
  }
  function svgImage(i) {
    const o = P.svg(L(i), { pid: 'p' + i }), w = 2000, h = Math.round(w * o.vb[3] / o.vb[2]);
    const src = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${o.vb.join(' ')}" width="${w}" height="${h}"><rect x="${o.vb[0]}" y="${o.vb[1]}" width="${o.vb[2]}" height="${o.vb[3]}" fill="#fff"/>${o.inner}</svg>`;
    return new Promise((ok, no) => { const im = new Image(); im.onload = () => ok(im); im.onerror = no; im.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(src); });
  }
  const imgFrom = src => new Promise((ok, no) => { const im = new Image(); im.onload = () => ok(im); im.onerror = no; im.src = src; });
  async function buildPdf() {
    ensureLayout(); try { await document.fonts.ready; } catch (e) {}
    const PW = 1240, PH = 1754, M = 80, pages = [];
    const page = () => { const c = document.createElement('canvas'); c.width = PW; c.height = PH; const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, PW, PH); pages.push(c); return x; };
    const head = x => {
      x.save(); x.translate(M, 52); x.strokeStyle = '#121614'; x.lineWidth = 5; x.lineCap = 'round'; x.lineJoin = 'round';
      x.beginPath(); x.moveTo(4, 24); x.lineTo(24, 6); x.lineTo(44, 24); x.stroke(); x.strokeStyle = '#d0532f'; x.beginPath(); x.moveTo(13, 32); x.lineTo(24, 22); x.lineTo(35, 32); x.stroke();
      x.strokeStyle = '#121614'; x.beginPath(); x.moveTo(7, 42); x.lineTo(41, 42); x.stroke();
      x.font = '700 32px Sora, Inter, Arial, sans-serif'; x.fillStyle = '#121614'; x.fillText('domy', 56, 36); const w = x.measureText('domy').width; x.fillStyle = '#d0532f'; x.fillText('.sk', 56 + w, 36); x.restore();
      x.font = '500 20px Inter, Arial, sans-serif'; x.fillStyle = '#666d69'; x.textAlign = 'right'; x.fillText('Plán domu · ' + new Date().toLocaleDateString('sk-SK'), PW - M, 88); x.textAlign = 'left';
      x.fillStyle = '#e1ddd4'; x.fillRect(M, 118, PW - 2 * M, 2);
    };
    const foot = (x, n, t) => { x.font = '400 17px Inter, Arial, sans-serif'; x.fillStyle = '#8a8f8c'; x.fillText('Orientačný plán na konzultáciu. Presnú dispozíciu a statiku navrhne projektant.', M, PH - 50); x.textAlign = 'right'; x.fillText(n + ' / ' + t, PW - M, PH - 50); x.textAlign = 'left'; };
    const fit = (x, im, y, maxH) => { const w = PW - 2 * M, s = Math.min(w / im.width, maxH / im.height), dw = im.width * s, dh = im.height * s; x.drawImage(im, M + (w - dw) / 2, y, dw, dh); return y + dh; };
    // strana 1: pôdorys a 3D
    let x = page(); head(x);
    x.font = '700 44px Sora, Inter, Arial, sans-serif'; x.fillStyle = '#121614'; x.fillText('Váš plán domu', M, 190);
    x.font = '500 22px Inter, Arial, sans-serif'; x.fillStyle = '#3a403d'; x.fillText(`Bungalov ${n1(ext.w)} × ${n1(ext.d)} m · strecha ${STRECHY[ext.roof].toLowerCase()}`, M, 228);
    let y = fit(x, await svgImage(0), 260, 820) + 30;
    if (!lastSnap) try { lastSnap = snap3D(); } catch (e) {}
    if (lastSnap) { x.font = '600 22px Inter, Arial, sans-serif'; x.fillStyle = '#121614'; x.fillText('3D pohľad', M, y + 10); fit(x, await imgFrom(lastSnap), y + 30, PH - y - 130); }
    // strana 2+: tabuľky
    const rows = [['Exteriér', null], ...extLines(), ['Miestnosti · spolu ' + Math.round(layout.floors[0].reduce((s, r) => s + r.w * r.h, 0)) + ' m²', null],
      ...layout.floors[0].map(r => [r.n + (extra(r) ? ' – ' + extra(r) : ''), `${P.n1(r.w * r.h)} m²  (${P.n1(r.w)} × ${P.n1(r.h)} m)`])];
    x = page(); head(x); y = 180;
    const wrap = (t, maxW, font) => { x.font = font; const out = []; let line = ''; String(t).split(' ').forEach(w => { const tt = line ? line + ' ' + w : w; if (x.measureText(tt).width > maxW && line) { out.push(line); line = w; } else line = tt; }); out.push(line); return out; };
    rows.forEach(([a, b]) => {
      if (b === null) { if (y > PH - 220) { x = page(); head(x); y = 180; } y += 20; x.font = '700 26px Sora, Inter, Arial, sans-serif'; x.fillStyle = '#121614'; x.fillText(a, M, y); y += 22; x.fillStyle = '#d0532f'; x.fillRect(M, y - 8, 60, 3); y += 18; return; }
      const la = wrap(a, 640, '400 21px Inter, Arial, sans-serif'), lb = wrap(b, 400, '600 21px Inter, Arial, sans-serif'), hgt = Math.max(la.length, lb.length) * 28 + 20;
      if (y + hgt > PH - 110) { x = page(); head(x); y = 180; }
      x.font = '400 21px Inter, Arial, sans-serif'; x.fillStyle = '#3a403d'; la.forEach((t, i) => x.fillText(t, M, y + 26 + i * 28));
      x.font = '600 21px Inter, Arial, sans-serif'; x.fillStyle = '#121614'; x.textAlign = 'right'; lb.forEach((t, i) => x.fillText(t, PW - M, y + 26 + i * 28)); x.textAlign = 'left';
      y += hgt; x.fillStyle = '#e1ddd4'; x.fillRect(M, y - 4, PW - 2 * M, 1.5);
    });
    if (notes) { const ln = wrap(notes, PW - 2 * M, '400 21px Inter, Arial, sans-serif'); if (y + 80 + ln.length * 28 > PH - 110) { x = page(); head(x); y = 180; } y += 40; x.font = '700 26px Sora, Inter, Arial, sans-serif'; x.fillStyle = '#121614'; x.fillText('Poznámky', M, y); y += 20; x.font = '400 21px Inter, Arial, sans-serif'; x.fillStyle = '#3a403d'; ln.forEach((t, i) => x.fillText(t, M, y + 26 + i * 28)); }
    pages.forEach((c, i) => foot(c.getContext('2d'), i + 1, pages.length));
    const JsPDF = await jsPDFlib(), doc = new JsPDF({ unit: 'mm', format: 'a4', compress: true });
    pages.forEach((c, i) => { if (i) doc.addPage(); doc.addImage(c.toDataURL('image/jpeg', .9), 'JPEG', 0, 0, 210, 297); });
    return doc.output('blob');
  }
  $('#pdf').onclick = async () => {
    const b = $('#pdf'), msg = $('#pdfMsg'); b.disabled = true; b.textContent = 'Pripravujem PDF…'; msg.innerHTML = '';
    try {
      const blob = await buildPdf(), name = 'plan-domu-domy-sk.pdf';
      const dl = inArtifact ? await window.claude.use('downloads') : null;
      if (dl) { await dl.save({ filename: name, data: blob }); }
      else if (inArtifact) throw { code: 'unavailable' };
      else { const u = URL.createObjectURL(blob), a = document.createElement('a'); a.href = u; a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 4000); }
      msg.innerHTML = '<p class="msg ok">PDF je pripravené.</p>';
    } catch (e) {
      msg.innerHTML = e && e.code === 'declined' ? '' : '<p class="msg err">PDF sa tu nepodarilo uložiť. Na zverejnenom webe to funguje aj s tlačou.</p>';
    }
    b.disabled = false; b.textContent = 'Stiahnuť plán ako PDF';
  };


  /* ---------- návod ---------- */
  const ICN = {
    drag: '<path d="M8 12h8M8 12l3-3M8 12l3 3M16 12l-3-3M16 12l-3 3"/>',
    slider: '<path d="M4 8h10M18 8h2M4 16h4M12 16h8"/><circle cx="16" cy="8" r="2"/><circle cx="10" cy="16" r="2"/>',
    roof: '<path d="M3 12l9-7 9 7M6 10v9h12v-9"/>',
    click: '<path d="M9 9l10 4-4 2-2 4z"/><path d="M5 3v3M3 5h3M8.5 4.5l-1.5 1.5"/>',
    move: '<path d="M12 3v18M3 12h18M12 3l-3 3M12 3l3 3M12 21l-3-3M12 21l3-3M3 12l3-3M3 12l3 3M21 12l-3-3M21 12l-3 3"/>',
    resize: '<rect x="4" y="4" width="16" height="16" rx="1"/><circle cx="20" cy="12" r="2"/><circle cx="12" cy="20" r="2"/><circle cx="20" cy="20" r="2"/>',
    plus: '<rect x="3" y="3" width="18" height="18" rx="3"/><path d="M12 8v8M8 12h8"/>',
    cube: '<path d="M12 3l8 4.5v9L12 21l-8-4.5v-9z M12 12l8-4.5 M12 12v9 M12 12L4 7.5"/>',
    print: '<path d="M7 9V3h10v6M7 17H5a2 2 0 0 1-2-2v-4a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v4a2 2 0 0 1-2 2h-2M7 14h10v7H7z"/>',
    send: '<path d="M4 12l16-8-6 16-2-7z"/>'
  };
  const GUIDE = {
    1: ['Krok 1: vonkajší vzhľad domu', [
      ['drag', 'Otáčajte domom', 'Chyťte model myšou alebo prstom a ťahajte do strán. Šípkami v rohu ho otočíte o kúsok.'],
      ['slider', 'Nastavte rozmery', 'Posuvníkmi zmeníte dĺžku a hĺbku domu. Plocha sa prepočíta hneď.'],
      ['roof', 'Vyberte strechu a farby', 'Kliknite na typ strechy, farbu fasády a strechy. Zaškrtnite garáž, terasu či veľké okná.'],
      ['send', 'Pokračujte na interiér', 'Tlačidlom pod modelom prejdete k rozloženiu miestností.']]],
    2: ['Krok 2: rozloženie miestností', [
      ['click', 'Kliknite na miestnosť', 'Vyberiete ju a vpravo (na mobile pod pôdorysom) uvidíte jej rozmery a možnosti.'],
      ['move', 'Presuňte ju', 'Ťahaním miestnosť posuniete tam, kde ju chcete mať. Šípky na klávesnici ju posúvajú po 10 cm.'],
      ['resize', 'Zmeňte veľkosť', 'Chyťte krúžok na okraji alebo v rohu a ťahajte. Rozmery môžete zadať aj presne číslom.'],
      ['plus', 'Pridajte alebo spojte', 'V zozname vpravo pridáte novú miestnosť. Voľba „Otvorený priestor“ spojí napríklad kuchyňu s obývačkou bez steny.'],
      ['cube', 'Pozrite si dom v 3D', 'Tlačidlom „3D pohľad“ hore uvidíte dom zvnútra. Ťahaním ho otáčate a nakláňate.']]],
    3: ['Krok 3: hotový plán', [
      ['print', 'Vytlačte si plán', 'Pôdorys, 3D pohľad a zoznam miestností vytlačíte alebo uložíte ako PDF a prinesiete na stretnutie.'],
      ['send', 'Pošlite nám ho', 'Doplňte poznámky a pošlite plán. Ozveme sa a prejdeme ho spolu, ešte pred projektantom.']]]
  };
  function fillGuide(s) {
    const [t, items] = GUIDE[s]; $('#gTitle').textContent = t;
    $('#gSteps').innerHTML = items.map(([ic, h, p]) => `<li><span class="gi"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${ICN[ic]}</svg></span><div><b>${h}</b><p>${p}</p></div></li>`).join('');
  }
  function showGuide(s) { if (!$('#guide').hidden) fillGuide(s); }
  let hideT = 0;
  let openedAt = 0;
  const openG = () => { if ($('#guide').hidden) openedAt = Date.now(); clearTimeout(hideT); fillGuide(step); $('#guide').hidden = false; $('#helpBtn').setAttribute('aria-expanded', true); };
  const close = () => { $('#guide').hidden = true; $('#helpBtn').setAttribute('aria-expanded', false); };
  const hideSoon = () => { clearTimeout(hideT); hideT = setTimeout(close, 220); };
  const wrap = $('#helpWrap');
  let lastTouch = 0; document.addEventListener('pointerdown', e => { if (e.pointerType !== 'mouse') lastTouch = Date.now(); }, true);
  const viaMouse = f => () => { if (Date.now() - lastTouch > 1500) f(); };
  wrap.addEventListener('mouseenter', viaMouse(openG)); wrap.addEventListener('mouseleave', viaMouse(hideSoon));
  $('#helpBtn').addEventListener('focus', openG); wrap.addEventListener('focusout', e => { if (!wrap.contains(e.relatedTarget)) hideSoon(); });
  $('#helpBtn').addEventListener('click', e => { if (e.pointerType === 'mouse' || Date.now() - openedAt < 400) return; $('#guide').hidden ? openG() : close(); });
  $('#gClose').onclick = close;
  document.addEventListener('keydown', e => { if (e.key === 'Escape') close(); });
  document.addEventListener('pointerdown', e => { if (!wrap.contains(e.target)) close(); });
  extUpdate();
  go(/krok([123])/.test(location.hash) ? +location.hash.slice(-1) : 1);
}
