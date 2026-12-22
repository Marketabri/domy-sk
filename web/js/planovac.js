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
  const ext = Object.assign({ w: 14, d: 10, floors: 1, roof: 'sedlova', wall: WALLS[0][0], roofCol: ROOFC[0][0], garage: false, terrace: true, glass: true, wood: true }, saved.ext || {});
  const rooms = {}; MIESTNOSTI.forEach(m => rooms[m.k] = Object.assign({ pocet: m.pocet, m2: m.m2, typ: m.typ ? m.typ[0][0] : null, moznosti: [] }, (saved.rooms || {})[m.k] || {}));
  let notes = saved.notes || '';
  const n1 = x => String(+x.toFixed(1)).replace('.', ',');
  const usable = () => ext.w * ext.d * ext.floors * .82;
  const roomsTotal = () => MIESTNOSTI.reduce((s, m) => s + rooms[m.k].pocet * rooms[m.k].m2, 0);
  let touched = !!saved.ext;
  function save(force) { if (force) touched = true; if (!touched) return; Vyber.set('plan', { ext, rooms, notes, text: textSummary() }); }

  /* ---------- kroky ---------- */
  let step = 1, view = null;
  function go(s) {
    step = s; [1, 2, 3].forEach(i => $('#s' + i).hidden = i !== s);
    $$('#tabs button').forEach(b => { b.setAttribute('aria-selected', +b.dataset.s === s); });
    if (s === 2) drawRooms(); if (s === 3) drawSummary();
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
    $$('#floors button').forEach(b => b.setAttribute('aria-pressed', +b.dataset.v === ext.floors));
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
  pick('#floors', 'floors', true); pick('#roofs', 'roof'); pick('#wall', 'wall'); pick('#roofCol', 'roofCol');
  $('#extras').onclick = e => { const b = e.target.closest('.tg'); if (b) { ext[b.dataset.k] = !ext[b.dataset.k]; later(); } };
  $('#w').oninput = e => { ext.w = +e.target.value; later(); }; $('#d').oninput = e => { ext.d = +e.target.value; later(); };

  /* ---------- 2. interiér ---------- */
  function roomCard(m) {
    const r = rooms[m.k], on = r.pocet > 0;
    return `<article class="room${on ? '' : ' off'}" data-k="${m.k}">
      ${m.foto ? `<div class="rph"><img src="img/foto/${m.foto}.jpg" alt="Ilustračná fotka – ${m.n.toLowerCase()}" loading="lazy" onerror="this.parentNode.classList.add('nofoto');this.remove()"></div>` : ''}
      <div class="rbd">
        <div class="rhead"><h3>${m.n}</h3>
          <div class="stepper" role="group" aria-label="Počet – ${m.n}"><button data-a="minus" aria-label="Menej" ${r.pocet <= m.min ? 'disabled' : ''}>−</button><output>${r.pocet}</output><button data-a="plus" aria-label="Viac" ${r.pocet >= m.max ? 'disabled' : ''}>+</button></div></div>
        ${on ? `<div class="ctl"><label>Plocha ${r.pocet > 1 ? 'jednej miestnosti' : ''} <output>${n1(r.m2)} m²</output></label><input type="range" data-a="m2" min="${m.rozsah[0]}" max="${m.rozsah[1]}" step="${m.rozsah[1] <= 5 ? .5 : 1}" value="${r.m2}" aria-label="Plocha – ${m.n}"></div>
        ${m.typ ? `<div class="seg sm">${m.typ.map(([v, t]) => `<button data-a="typ" data-v="${v}" aria-pressed="${r.typ === v}">${t}</button>`).join('')}</div>` : ''}
        ${m.moznosti ? `<div class="diy-mini">${m.moznosti.map(([v, t]) => `<button data-a="opt" data-v="${v}" aria-pressed="${r.moznosti.includes(v)}">${t}</button>`).join('')}</div>` : ''}` : '<p class="note">Kliknutím na + miestnosť pridáte.</p>'}
      </div></article>`;
  }
  function drawRooms() { $('#rooms').innerHTML = MIESTNOSTI.map(roomCard).join(''); fit(); drawPlans(); }
  $('#rooms').addEventListener('click', e => {
    const b = e.target.closest('button[data-a]'); if (!b) return; const card = b.closest('.room'), m = MIESTNOSTI.find(x => x.k === card.dataset.k), r = rooms[m.k];
    if (b.dataset.a === 'plus') r.pocet = Math.min(m.max, r.pocet + 1);
    if (b.dataset.a === 'minus') r.pocet = Math.max(m.min, r.pocet - 1);
    if (b.dataset.a === 'typ') r.typ = b.dataset.v;
    if (b.dataset.a === 'opt') r.moznosti = r.moznosti.includes(b.dataset.v) ? r.moznosti.filter(x => x !== b.dataset.v) : [...r.moznosti, b.dataset.v];
    card.outerHTML = roomCard(m); fit(); drawPlans(); save(true);
  });
  $('#rooms').addEventListener('input', e => {
    const t = e.target; if (t.dataset.a !== 'm2') return; const k = t.closest('.room').dataset.k; rooms[k].m2 = +t.value;
    t.previousElementSibling.querySelector('output').textContent = n1(rooms[k].m2) + ' m²'; fit(); drawPlans(); save(true);
  });
  function fit() {
    const tot = roomsTotal(), u = usable(), pct = tot / u * 100;
    $('#fRooms').textContent = Math.round(tot) + ' m²'; $('#fHouse').textContent = Math.round(u) + ' m²';
    const m = $('#fMeter'); m.style.width = Math.min(100, pct) + '%'; m.style.background = pct > 103 ? '#c2410c' : pct > 85 ? '#4d7c3a' : 'var(--acc)';
    const msg = $('#fMsg');
    if (pct > 103) {
      const need = tot / (ext.d * ext.floors * .82), can = Math.min(22, Math.ceil(need * 2) / 2);
      msg.innerHTML = `Miestnosti potrebujú približne o <b>${Math.round(tot - u)} m²</b> viac, ako dom ponúka. ` + (can > ext.w ? `<button class="linkbtn" id="grow">Predĺžiť dom na ${n1(can)} m</button>` : ext.floors === 1 ? '<button class="linkbtn" id="up">Zmeniť na poschodový dom</button>' : 'Zmenšite niektoré miestnosti.');
      $('#grow') && ($('#grow').onclick = () => { ext.w = can; touched = true; extUpdate(); fit(); drawPlans(); });
      $('#up') && ($('#up').onclick = () => { ext.floors = 2; touched = true; extUpdate(); fit(); drawPlans(); });
    } else if (pct < 85) msg.textContent = `Zostáva ešte približne ${Math.round(u - tot)} m². Môžete pridať miestnosť alebo niektoré zväčšiť.`;
    else msg.textContent = 'Miestnosti sa do domu dobre zmestia.';
  }

  /* schéma dispozície: zóny (deň – služby – noc) v stĺpcoch, miestnosti v stĺpci podľa plochy */
  const SHORT = { wc: 'WC', technicka: 'Technická', zadverie: 'Chodba', satnik: 'Šatník', spajza: 'Špajza', pracovna: 'Pracovňa', detska: 'Detská', kupelna: 'Kúpeľňa', chodba: 'Chodba', schody: 'Schody', obyvacka: 'Obývačka', kuchyna: 'Kuchyňa' };
  const ZC = { den: '#f3e2cb', sluzby: '#e8e5df', noc: '#dbe6f0' };
  function list() {
    const out = [];
    MIESTNOSTI.forEach(m => { const r = rooms[m.k]; for (let i = 0; i < r.pocet; i++) out.push({ k: m.k, n: m.n + (r.pocet > 1 ? ' ' + (i + 1) : ''), a: r.m2, z: m.zona }); });
    const ob = out.find(x => x.k === 'obyvacka'), ku = out.find(x => x.k === 'kuchyna');
    if (ob && ku && rooms.kuchyna.typ === 'otvorena') { ob.n = 'Obývačka s kuchyňou'; ob.a += ku.a; out.splice(out.indexOf(ku), 1); }
    if (rooms.kuchyna.moznosti.includes('spajza')) out.push({ k: 'spajza', n: 'Špajza', a: 2.5, z: 'sluzby' });
    return out;
  }
  function floorsSplit(all) {
    if (ext.floors === 1) return [all];
    const g = [], u = []; let bathDown = rooms.kupelna.pocet > 1;
    all.forEach(r => { if (r.z === 'noc' || r.k === 'satnik') { if (r.k === 'kupelna' && bathDown) { g.push(r); bathDown = false; } else u.push(r); } else g.push(r); });
    u.push({ k: 'chodba', n: 'Chodba a schody', a: 9, z: 'sluzby' }); g.push({ k: 'schody', n: 'Schodisko', a: 5, z: 'sluzby' });
    return [g, u];
  }
  function planSVG(rs, title) {
    const W = ext.w, D = ext.d, S = 40, pad = .3, iw = W - 2 * pad, id = D - 2 * pad;
    const box = ($('#plans') && $('#plans').clientWidth) || 400, scr = box / (W * S), K = Math.min(2.4, Math.max(1, 13 / (16 * scr)));
    const zones = ['den', 'sluzby', 'noc'].map(z => ({ z, rs: rs.filter(r => r.z === z) })).filter(z => z.rs.length);
    const tot = rs.reduce((s, r) => s + r.a, 0) || 1; let x = pad, out = '';
    zones.forEach(zn => {
      const za = zn.rs.reduce((s, r) => s + r.a, 0), cw = iw * za / tot; let y = pad;
      zn.rs.forEach(r => {
        const h = id * r.a / za, wpx = cw * S * .9, hpx = h * S;
        const fsFor = t => Math.min(16 * K, wpx / (t.length * .56), hpx / 2.7);
        let label = r.n, fs = fsFor(label);
        if (fs < 10 && SHORT[r.k]) { label = SHORT[r.k] + (r.n.match(/ \d+$/) || [''])[0]; fs = fsFor(label); }
        out += `<rect x="${x * S}" y="${y * S}" width="${cw * S}" height="${h * S}" fill="${ZC[r.z]}" stroke="#121614" stroke-width="3"/>`;
        if (fs * scr >= 7.5) out += `<text x="${(x + cw / 2) * S}" y="${(y + h / 2) * S}" font-size="${fs.toFixed(1)}" text-anchor="middle" font-family="Inter,sans-serif" fill="#121614"><tspan x="${(x + cw / 2) * S}" dy="-.2em" font-weight="600">${esc(label)}</tspan><tspan x="${(x + cw / 2) * S}" dy="1.25em" fill="#555">${n1(r.a)} m²</tspan></text>`;
        y += h;
      });
      x += cw;
    });
    return `<figure class="plan"><figcaption>${title}<span>${n1(W)} × ${n1(D)} m</span></figcaption><svg viewBox="0 0 ${W * S} ${D * S}" role="img" aria-label="Schéma dispozície – ${title}"><rect x="0" y="0" width="${W * S}" height="${D * S}" fill="#fff" stroke="#121614" stroke-width="${pad * S * 2}"/>${out}</svg></figure>`;
  }
  function drawPlans() {
    const fl = floorsSplit(list());
    $('#plans').innerHTML = fl.map((rs, i) => planSVG(rs, ext.floors === 1 ? 'Prízemie' : i ? 'Poschodie' : 'Prízemie')).join('') +
      `<div class="legend"><span style="--c:${ZC.den}">Denná časť</span><span style="--c:${ZC.noc}">Nočná časť</span><span style="--c:${ZC.sluzby}">Zázemie</span></div>`;
  }

  /* ---------- 3. súhrn ---------- */
  function roomLines() {
    return MIESTNOSTI.filter(m => rooms[m.k].pocet > 0).map(m => {
      const r = rooms[m.k], typ = m.typ ? m.typ.find(t => t[0] === r.typ)[1] : '', opt = (m.moznosti || []).filter(o => r.moznosti.includes(o[0])).map(o => o[1]);
      return { n: (r.pocet > 1 ? r.pocet + '× ' : '') + m.n, a: n1(r.m2) + ' m²' + (r.pocet > 1 ? ' každá' : ''), x: [typ, ...opt].filter(Boolean).join(', ') };
    });
  }
  function extLines() {
    const ex = EXTRAS.filter(([k]) => ext[k]).map(([, n]) => n);
    return [['Typ', ext.floors === 2 ? 'Poschodový dom' : 'Bungalov'], ['Rozmery', `${n1(ext.w)} × ${n1(ext.d)} m (zastavaná ≈ ${Math.round(ext.w * ext.d)} m²)`], ['Úžitková plocha', `≈ ${Math.round(usable())} m²`],
      ['Strecha', `${STRECHY[ext.roof]}, ${ROOFC.find(x => x[0] === ext.roofCol)[1].toLowerCase()}`], ['Fasáda', WALLS.find(x => x[0] === ext.wall)[1]], ['Doplnky', ex.length ? ex.join(', ') : 'žiadne']];
  }
  function textSummary() {
    return extLines().map(([a, b]) => `${a}: ${b}`).join('; ') + ' | Miestnosti: ' + roomLines().map(r => `${r.n} ${r.a}${r.x ? ' (' + r.x + ')' : ''}`).join('; ') + (notes ? ' | Poznámky: ' + notes : '');
  }
  function drawSummary() {
    $('#notes').value = notes;
    $('#summary').innerHTML = `<div style="display:flex;justify-content:space-between;align-items:flex-end;gap:12px;flex-wrap:wrap"><h2 style="font-size:clamp(26px,3vw,36px)">Váš plán domu</h2><span class="note">${new Date().toLocaleDateString('sk-SK')}</span></div>
      <div class="sum-cols"><div><h3 class="sh">Exteriér</h3><table class="params"><tbody>${extLines().map(([a, b]) => `<tr><td>${a}</td><td>${esc(b)}</td></tr>`).join('')}</tbody></table></div>
      <div><h3 class="sh">Miestnosti · spolu ${Math.round(roomsTotal())} m²</h3><table class="params"><tbody>${roomLines().map(r => `<tr><td>${esc(r.n)}${r.x ? `<small class="note" style="display:block">${esc(r.x)}</small>` : ''}</td><td>${r.a}</td></tr>`).join('')}</tbody></table></div></div>
      <div class="sum-plans">${floorsSplit(list()).map((rs, i) => planSVG(rs, ext.floors === 1 ? 'Prízemie' : i ? 'Poschodie' : 'Prízemie')).join('')}</div>`;
  }
  $('#notes').addEventListener('input', e => { notes = e.target.value; save(true); });
  $('#send').addEventListener('click', () => save(true));
  $('#print').onclick = () => { try { window.print(); } catch (e) {} };

  extUpdate();
  go(/krok([123])/.test(location.hash) ? +location.hash.slice(-1) : 1);
}
