/* Pudorys – interaktívny pôdorys domu (SVG) + 3D pohľad do interiéru (three.js r128).
   Súradnice sú v metroch, (0,0) je ľavý horný roh vnútra domu (vnútorná strana obvodovej steny).
   Miestnosť: {id, k (typ), n (názov), x, y, w, h, open (otvorený priestor bez stien), typ, opt:[]} */
window.Pudorys = (function () {
  const OW = .45, IWL = .15, H = 2.6, SNAP = .1;
  const EXTRA = [
    { k: 'schody', n: 'Schodisko', m2: 6, zona: 'sluzby', min: 1, max: 1 },
    { k: 'spajza', n: 'Špajza', m2: 2.5, zona: 'sluzby' },
    { k: 'jedalen', n: 'Jedáleň', m2: 10, zona: 'den' }
  ];
  const TYPES = {}; [...MIESTNOSTI, ...EXTRA].forEach(t => TYPES[t.k] = t);
  const CIRC = ['zadverie', 'obyvacka', 'schody', 'jedalen', 'kuchyna'];
  const WIN = { obyvacka: 2.4, kuchyna: 1.6, jedalen: 1.6, spalna: 1.4, detska: 1.4, pracovna: 1.2, kupelna: .8, schody: .9 };
  const TILE = ['kuchyna', 'kupelna', 'wc', 'technicka', 'zadverie', 'spajza'];
  const sn = v => Math.round(v / SNAP) * SNAP;
  const r1 = v => +v.toFixed(2);
  const n1 = x => String(+(+x).toFixed(1)).replace('.', ',');
  let uid = 0; const nid = () => 'r' + Date.now().toString(36) + (uid++);

  /* ---------- automatické rozloženie ---------- */
  function auto(list, IW, ID) {
    const zones = ['den', 'sluzby', 'noc'].map(z => ({ z, rs: list.filter(r => (TYPES[r.k] || {}).zona === z) })).filter(z => z.rs.length);
    const tot = list.reduce((s, r) => s + r.a, 0) || 1; let x = 0; const out = [];
    zones.forEach((zn, zi) => {
      const za = zn.rs.reduce((s, r) => s + r.a, 0); let cw = zi === zones.length - 1 ? IW - x : sn(IW * za / tot); let y = 0;
      zn.rs.forEach((r, ri) => {
        const h = ri === zn.rs.length - 1 ? ID - y : Math.max(1.2, sn(ID * r.a / za));
        out.push(Object.assign({ id: nid(), x: r1(x), y: r1(y), w: r1(cw), h: r1(h) }, r.room));
        y += h;
      });
      x += cw;
    });
    return out;
  }
  function program(rooms, floors) {
    const list = [];
    MIESTNOSTI.forEach(m => { const r = rooms[m.k]; for (let i = 0; i < r.pocet; i++) list.push({ k: m.k, a: r.m2, room: { k: m.k, n: m.n + (r.pocet > 1 ? ' ' + (i + 1) : ''), open: m.k === 'obyvacka' || (m.k === 'kuchyna' && r.typ === 'otvorena'), typ: r.typ, opt: [...r.moznosti] } }); });
    if (rooms.kuchyna && rooms.kuchyna.moznosti.includes('spajza')) list.push({ k: 'spajza', a: 2.5, room: { k: 'spajza', n: 'Špajza', open: false, opt: [] } });
    if (floors === 1) return [list];
    const g = [], u = []; let bathDown = rooms.kupelna.pocet > 1;
    list.forEach(r => { const z = TYPES[r.k].zona; if (z === 'noc' || r.k === 'satnik') { if (r.k === 'kupelna' && bathDown) { g.push(r); bathDown = false; } else u.push(r); } else g.push(r); });
    const st = { k: 'schody', a: 6, room: { k: 'schody', n: 'Schodisko', open: false, opt: [] } };
    g.splice(g.findIndex(r => TYPES[r.k].zona === 'sluzby') + 1 || g.length, 0, st);
    u.unshift(JSON.parse(JSON.stringify(st)), { k: 'zadverie', a: 8, room: { k: 'zadverie', n: 'Chodba', open: false, opt: [] } });
    return [g, u];
  }

  /* ---------- geometria: steny, dvere, okná ---------- */
  const EPS = .06;
  function edgesOf(r) { return [{ o: 'h', c: r.y, a: r.x, b: r.x + r.w, s: 'n' }, { o: 'h', c: r.y + r.h, a: r.x, b: r.x + r.w, s: 's' }, { o: 'v', c: r.x, a: r.y, b: r.y + r.h, s: 'w' }, { o: 'v', c: r.x + r.w, a: r.y, b: r.y + r.h, s: 'e' }]; }
  const onBoundary = (e, IW, ID) => e.o === 'h' ? (Math.abs(e.c) < EPS || Math.abs(e.c - ID) < EPS) : (Math.abs(e.c) < EPS || Math.abs(e.c - IW) < EPS);
  const opp = { n: 's', s: 'n', w: 'e', e: 'w' };
  function shared(r, s, rooms) {
    const e = edgesOf(r).find(x => x.s === s), out = [];
    rooms.forEach(o => { if (o === r) return; const f = edgesOf(o).find(x => x.s === opp[s]); if (Math.abs(f.c - e.c) > EPS) return; const a = Math.max(e.a, f.a), b = Math.min(e.b, f.b); if (b - a > .3) out.push({ o, a, b, e }); });
    return out;
  }
  function union(iv) { iv.sort((p, q) => p[0] - q[0]); const o = []; iv.forEach(([a, b]) => { if (o.length && a <= o[o.length - 1][1] + .01) o[o.length - 1][1] = Math.max(o[o.length - 1][1], b); else o.push([a, b]); }); return o; }
  function subtract(iv, a, b) { const o = []; iv.forEach(([x, y]) => { if (b <= x || a >= y) o.push([x, y]); else { if (a > x) o.push([x, a]); if (b < y) o.push([b, y]); } }); return o.filter(([x, y]) => y - x > .02); }
  function analyze(L) {
    const { rooms, IW, ID } = L, lines = {};
    rooms.forEach(r => edgesOf(r).forEach(e => { if (onBoundary(e, IW, ID)) return; const key = e.o + ':' + e.c.toFixed(2); (lines[key] = lines[key] || { o: e.o, c: e.c, iv: [] }).iv.push([e.a, e.b]); }));
    Object.values(lines).forEach(l => l.iv = union(l.iv));
    // otvorené priestory: bez steny medzi dvoma otvorenými miestnosťami
    rooms.forEach(r => { if (!r.open) return; ['s', 'e'].forEach(s => shared(r, s, rooms).forEach(sh => { if (!sh.o.open) return; const l = lines[sh.e.o + ':' + sh.e.c.toFixed(2)]; if (l) l.iv = subtract(l.iv, sh.a, sh.b); })); });
    // dvere
    const doors = [];
    rooms.forEach(r => {
      if (r.k === 'zadverie' && !L.upper) {
        const es = edgesOf(r).filter(e => onBoundary(e, IW, ID)).sort((p, q) => (q.s === 's') - (p.s === 's') || (q.b - q.a) - (p.b - p.a));
        if (es[0] && es[0].b - es[0].a >= 1.2) { const m = (es[0].a + es[0].b) / 2; doors.push({ o: es[0].o, c: es[0].c, a: m - .5, b: m + .5, room: r, side: es[0].s, outer: true }); }
      }
      if (r.open && !['kupelna', 'wc', 'spalna', 'detska', 'pracovna', 'technicka', 'satnik', 'spajza'].includes(r.k)) {
        if (['n', 's', 'e', 'w'].some(s => shared(r, s, rooms).some(x => x.o.open))) return;
      }
      let best = null;
      ['n', 's', 'e', 'w'].forEach(s => shared(r, s, rooms).forEach(sh => {
        if (sh.o.open && r.open) return;
        const sc = (sh.b - sh.a) + (CIRC.includes(sh.o.k) ? 10 : 0) + (sh.o.k === 'zadverie' ? 2 : 0) - (['kupelna', 'wc', 'spalna', 'detska', 'satnik'].includes(sh.o.k) ? 20 : 0);
        if (sh.b - sh.a >= 1 && (!best || sc > best.sc)) best = { sc, sh, s };
      }));
      if (!best) return;
      const { sh, s } = best;
      if (doors.some(d => !d.outer && d.o === sh.e.o && Math.abs(d.c - sh.e.c) < EPS && d.b > sh.a && d.a < sh.b && (d.room === sh.o || d.other === r))) return;
      const w = .8, m = Math.min(sh.b - w / 2 - .1, Math.max(sh.a + w / 2 + .1, sh.a + .55));
      doors.push({ o: sh.e.o, c: sh.e.c, a: m - w / 2, b: m + w / 2, room: r, other: sh.o, side: s });
    });
    // okná
    const wins = [];
    rooms.forEach(r => {
      let ww = WIN[r.k]; if (!ww) return; if (r.k === 'kupelna' && !(r.opt || []).includes('okno')) return;
      let n = 0;
      edgesOf(r).filter(e => onBoundary(e, IW, ID)).sort((p, q) => (q.b - q.a) - (p.b - p.a)).forEach(e => {
        if (n >= (r.k === 'obyvacka' ? 2 : 1)) return; const len = e.b - e.a; if (len < Math.min(ww, len) + .6 || len < 1.2) return;
        const w = Math.min(ww, len - .8), m = (e.a + e.b) / 2;
        if (doors.some(d => d.outer && d.o === e.o && Math.abs(d.c - e.c) < EPS && d.b > m - w / 2 - .2 && d.a < m + w / 2 + .2)) return;
        wins.push({ o: e.o, c: e.c, a: m - w / 2, b: m + w / 2, room: r, big: r.k === 'obyvacka' && n === 0 }); n++;
      });
    });
    // prekrytia
    const clash = new Set();
    rooms.forEach((a, i) => rooms.slice(i + 1).forEach(b => { const ox = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x), oy = Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y); if (ox > .05 && oy > .05) { clash.add(a.id); clash.add(b.id); } }));
    return { lines: Object.values(lines), doors, wins, clash };
  }

  /* ---------- nábytok (lokálne súradnice: u pozdĺž zadnej steny, v do hĺbky) ---------- */
  function furniture(r, doorSide) {
    const back = { s: 'n', n: 's', e: 'w', w: 'e' }[doorSide] || 'n';
    const W = back === 'n' || back === 's' ? r.w : r.h, D = back === 'n' || back === 's' ? r.h : r.w, it = [];
    const add = (t, u, v, w, d, hgt) => { if (u >= -.01 && v >= -.01 && u + w <= W + .01 && v + d <= D + .01) it.push({ t, u, v, w, d, hgt }); };
    const opt = r.opt || [];
    switch (r.k) {
      case 'spalna': add('bed2', W / 2 - .9, .05, 1.8, 2.05, .5); add('box', W / 2 - 1.4, .05, .45, .4, .5); add('box', W / 2 + .95, .05, .45, .4, .5); if (D > 3.4) add('wardrobe', .05, D - .65, Math.min(2.4, W - .1), .6, 2.2); break;
      case 'detska': add('bed1', .05, .05, .9, 2.0, .5); add('desk', W - 1.25, .05, 1.2, .6, .75); if (D > 3.2) add('wardrobe', W - 1.25, D - .65, 1.2, .6, 2); break;
      case 'obyvacka': add('sofa', W / 2 - 1.3, .05, 2.6, .95, .8); add('table', W / 2 - .55, 1.45, 1.1, .6, .4); if (D > 3.8) add('box', W / 2 - .9, D - .45, 1.8, .4, .5); break;
      case 'kuchyna': add('counter', .05, .05, W - .1, .62, .9); if (opt.includes('ostrovcek') && W > 2.6 && D > 3.2) add('counter', W / 2 - 1, 1.75, 2, .9, .9); else if (D > 3) add('dining', W / 2 - .8, D - 1.5, 1.6, .9, .75); break;
      case 'jedalen': add('dining', W / 2 - .9, D / 2 - .5, 1.8, 1, .75); break;
      case 'kupelna': {
        const t = r.typ || 'sprcha'; let u = .05;
        if (t !== 'sprcha') { add('tub', u, .05, 1.7, .75, .55); u += 1.75; }
        if (t !== 'vana') { add('shower', W - .95, .05, .9, .9, .05); }
        add(opt.includes('dvojumyvadlo') ? 'sink2' : 'sink', .05, D - .55, opt.includes('dvojumyvadlo') ? 1.3 : .7, .5, .85);
        add('wc', W - .5, D - .7, .4, .65, .45); break;
      }
      case 'wc': add('wc', W / 2 - .2, .05, .4, .65, .45); if (W > 1.2) add('sink', .05, D - .4, .45, .35, .85); break;
      case 'pracovna': add('desk', W / 2 - .7, .05, 1.4, .7, .75); if (D > 2.6) add('wardrobe', .05, D - .4, Math.min(2, W - .1), .35, 2); break;
      case 'satnik': add('wardrobe', .05, .05, W - .1, .6, 2.2); if (D > 1.8) add('wardrobe', .05, D - .65, W - .1, .6, 2.2); break;
      case 'technicka': add('boiler', .05, .05, .6, .6, 1.8); add('box', .7, .05, .6, .6, .85); if (opt.includes('pracka')) add('box', 1.35, .05, .6, .6, .85); break;
      case 'zadverie': if (W > 1.8) add('wardrobe', .05, .05, Math.min(1.8, W - .1), .55, 2.2); break;
      case 'schody': add('stairs', W / 2 - .5, .1, 1, Math.min(D - .2, 4), 2.6); break;
      case 'spajza': add('wardrobe', .05, .05, W - .1, .45, 2); break;
    }
    // prevod do súradníc miestnosti
    return it.map(f => {
      let x, y, w, h;
      if (back === 'n') { x = f.u; y = f.v; w = f.w; h = f.d; }
      else if (back === 's') { x = r.w - f.u - f.w; y = r.h - f.v - f.d; w = f.w; h = f.d; }
      else if (back === 'w') { x = f.v; y = r.h - f.u - f.w; w = f.d; h = f.w; }
      else { x = r.w - f.v - f.d; y = f.u; w = f.d; h = f.w; }
      return { t: f.t, x: r.x + x, y: r.y + y, w, h, hgt: f.hgt, back };
    });
  }
  function doorSideOf(r, A) { const d = A.doors.find(d => d.room === r) || A.doors.find(d => d.other === r); if (!d) return 's'; if (d.room === r) return d.side; return opp[d.side]; }

  /* ---------- SVG ---------- */
  const FS = { stroke: '#4b5250', 'stroke-width': .025, fill: '#f6f5f2' };
  function fsvg(f) {
    const a = `x="${f.x}" y="${f.y}" width="${f.w}" height="${f.h}"`, at = `stroke="#59605d" stroke-width=".025" fill="#f3f1ec"`;
    const cx = f.x + f.w / 2, cy = f.y + f.h / 2;
    switch (f.t) {
      case 'bed2': case 'bed1': { const pil = f.back === 'n' ? `M${f.x} ${f.y + .45}H${f.x + f.w}` : f.back === 's' ? `M${f.x} ${f.y + f.h - .45}H${f.x + f.w}` : f.back === 'w' ? `M${f.x + .45} ${f.y}V${f.y + f.h}` : `M${f.x + f.w - .45} ${f.y}V${f.y + f.h}`;
        return `<rect ${a} rx=".05" ${at}/><path d="${pil}" stroke="#59605d" stroke-width=".025"/>`; }
      case 'sofa': { const b = f.back === 'n' ? `M${f.x} ${f.y + .25}H${f.x + f.w}` : f.back === 's' ? `M${f.x} ${f.y + f.h - .25}H${f.x + f.w}` : f.back === 'w' ? `M${f.x + .25} ${f.y}V${f.y + f.h}` : `M${f.x + f.w - .25} ${f.y}V${f.y + f.h}`; return `<rect ${a} rx=".12" ${at}/><path d="${b}" stroke="#59605d" stroke-width=".025"/>`; }
      case 'tub': return `<rect ${a} rx=".08" ${at}/><rect x="${f.x + .08}" y="${f.y + .08}" width="${f.w - .16}" height="${f.h - .16}" rx=".25" fill="none" stroke="#59605d" stroke-width=".02"/>`;
      case 'shower': return `<rect ${a} ${at}/><path d="M${f.x} ${f.y}L${f.x + f.w} ${f.y + f.h}M${f.x + f.w} ${f.y}L${f.x} ${f.y + f.h}" stroke="#9aa09d" stroke-width=".015"/>`;
      case 'wc': return `<ellipse cx="${cx}" cy="${cy}" rx="${f.w / 2}" ry="${f.h / 2}" ${at}/>`;
      case 'sink': case 'sink2': { const n = f.t === 'sink2' ? 2 : 1; let s = `<rect ${a} rx=".04" ${at}/>`; for (let i = 0; i < n; i++) { const px = f.w > f.h ? f.x + f.w * (i + .5) / n : cx, py = f.w > f.h ? cy : f.y + f.h * (i + .5) / n; s += `<ellipse cx="${px}" cy="${py}" rx="${Math.min(f.w / n, f.w) * .3}" ry="${Math.min(f.h, f.h / n) * .3}" fill="none" stroke="#59605d" stroke-width=".02"/>`; } return s; }
      case 'table': case 'dining': return `<rect ${a} rx=".04" ${at}/>`;
      case 'stairs': { let s = `<rect ${a} ${at}/>`; const steps = Math.floor((f.w > f.h ? f.w : f.h) / .28); for (let i = 1; i < steps; i++) s += f.w > f.h ? `<path d="M${f.x + i * .28} ${f.y}V${f.y + f.h}" stroke="#59605d" stroke-width=".02"/>` : `<path d="M${f.x} ${f.y + i * .28}H${f.x + f.w}" stroke="#59605d" stroke-width=".02"/>`; return s; }
      case 'boiler': return `<rect ${a} ${at}/><circle cx="${cx}" cy="${cy}" r="${Math.min(f.w, f.h) * .3}" fill="none" stroke="#59605d" stroke-width=".02"/>`;
      case 'wardrobe': return `<rect ${a} ${at}/><path d="M${f.x} ${f.y}L${f.x + f.w} ${f.y + f.h}" stroke="#bcc0bd" stroke-width=".015"/>`;
      default: return `<rect ${a} ${at}/>`;
    }
  }
  function svg(L, o = {}) {
    const { rooms, IW, ID } = L, A = analyze(L), sel = o.sel;
    const m = 1.5, vb = [-OW - m, -OW - m, IW + 2 * OW + 2 * m, ID + 2 * OW + 2 * m];
    let s = `<defs><pattern id="hatch${o.pid || ''}" width=".3" height=".3" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><path d="M0 0V.3" stroke="#c9c4ba" stroke-width=".04"/></pattern></defs>`;
    s += `<rect x="0" y="0" width="${IW}" height="${ID}" fill="url(#hatch${o.pid || ''})"/>`;
    rooms.forEach(r => s += `<rect class="rm" data-id="${r.id}" x="${r.x}" y="${r.y}" width="${r.w}" height="${r.h}" fill="${A.clash.has(r.id) ? '#fbe3dc' : r.id === sel ? '#fdf1e6' : '#fff'}"/>`);
    rooms.forEach(r => furniture(r, doorSideOf(r, A)).forEach(f => s += fsvg(f)));
    // vnútorné steny
    A.lines.forEach(l => l.iv.forEach(([a, b]) => { let iv = [[a, b]]; A.doors.filter(d => !d.outer && d.o === l.o && Math.abs(d.c - l.c) < EPS).forEach(d => iv = subtract(iv, d.a, d.b));
      iv.forEach(([p, q]) => s += l.o === 'h' ? `<rect x="${p - IWL / 2}" y="${l.c - IWL / 2}" width="${q - p + IWL}" height="${IWL}" fill="#2e3836"/>` : `<rect x="${l.c - IWL / 2}" y="${p - IWL / 2}" width="${IWL}" height="${q - p + IWL}" fill="#2e3836"/>`); }));
    // obvodové steny s oknami a vchodom
    const outer = [['h', -OW / 2, -OW, IW + OW], ['h', ID + OW / 2, -OW, IW + OW], ['v', -OW / 2, 0, ID], ['v', IW + OW / 2, 0, ID]];
    outer.forEach(([o2, c, a, b]) => {
      const cc = o2 === 'h' ? (c < 0 ? 0 : ID) : (c < 0 ? 0 : IW); let iv = [[a, b]];
      [...A.wins, ...A.doors.filter(d => d.outer)].filter(x => x.o === o2 && Math.abs(x.c - cc) < EPS).forEach(x => iv = subtract(iv, x.a, x.b));
      iv.forEach(([p, q]) => s += o2 === 'h' ? `<rect x="${p}" y="${c - OW / 2}" width="${q - p}" height="${OW}" fill="#2e3836"/>` : `<rect x="${c - OW / 2}" y="${p}" width="${OW}" height="${q - p}" fill="#2e3836"/>`);
    });
    A.wins.forEach(w => { const c = w.c === 0 ? -OW / 2 : w.c + OW / 2; const isH = w.o === 'h'; const c2 = isH ? (Math.abs(w.c) < EPS ? -OW / 2 : ID + OW / 2) : (Math.abs(w.c) < EPS ? -OW / 2 : IW + OW / 2);
      s += isH ? `<rect x="${w.a}" y="${c2 - OW / 2}" width="${w.b - w.a}" height="${OW}" fill="#fff" stroke="#2e3836" stroke-width=".03"/><path d="M${w.a} ${c2}H${w.b}M${w.a} ${c2 - .07}H${w.b}M${w.a} ${c2 + .07}H${w.b}" stroke="#2e3836" stroke-width=".02"/>`
        : `<rect x="${c2 - OW / 2}" y="${w.a}" width="${OW}" height="${w.b - w.a}" fill="#fff" stroke="#2e3836" stroke-width=".03"/><path d="M${c2} ${w.a}V${w.b}M${c2 - .07} ${w.a}V${w.b}M${c2 + .07} ${w.a}V${w.b}" stroke="#2e3836" stroke-width=".02"/>`; });
    // dvere (krídlo + oblúk)
    A.doors.forEach(d => {
      const w = d.b - d.a, r = d.room, into = { n: 1, s: -1, w: 1, e: -1 }[d.side] * (d.outer ? -1 : 1) * -1;
      const dir = d.outer ? { n: 1, s: -1, w: 1, e: -1 }[d.side] : ({ n: 1, s: -1, w: 1, e: -1 }[d.side]);
      if (d.o === 'h') { const y = d.c, ex = y + dir * w; s += `<path d="M${d.a} ${y}L${d.a} ${ex}M${d.a} ${ex}A${w} ${w} 0 0 ${dir > 0 ? 0 : 1} ${d.b} ${y}" fill="none" stroke="#59605d" stroke-width=".025"/>`; }
      else { const x = d.c, ex = x + dir * w; s += `<path d="M${x} ${d.a}L${ex} ${d.a}M${ex} ${d.a}A${w} ${w} 0 0 ${dir > 0 ? 1 : 0} ${x} ${d.b}" fill="none" stroke="#59605d" stroke-width=".025"/>`; }
    });
    // popisy
    rooms.forEach(r => {
      const fs = Math.max(.2, Math.min(.34, r.w / (r.n.length * .62), r.h / 3.2)), area = n1(r.w * r.h);
      s += `<text x="${r.x + r.w / 2}" y="${r.y + r.h / 2}" text-anchor="middle" font-family="Inter,Arial,sans-serif" font-size="${fs}" fill="#1d2321" style="pointer-events:none"><tspan x="${r.x + r.w / 2}" dy="-.15em" font-weight="700" letter-spacing=".02">${esc(r.n.toUpperCase())}</tspan><tspan x="${r.x + r.w / 2}" dy="1.3em" font-size="${fs * .85}" fill="#555">${area} m²</tspan>${o.dims !== false ? `<tspan x="${r.x + r.w / 2}" dy="1.25em" font-size="${fs * .7}" fill="#8a8f8c">${n1(r.w)} × ${n1(r.h)} m</tspan>` : ''}</text>`;
    });
    // kóty
    const dim = (x1, y1, x2, y2, t, vert) => `<path d="M${x1} ${y1}L${x2} ${y2}" stroke="#6b716e" stroke-width=".02"/><path d="M${x1 - (vert ? .12 : .08)} ${y1 + (vert ? .08 : .12)}L${x1 + (vert ? .12 : .08)} ${y1 - (vert ? .08 : .12)}M${x2 - (vert ? .12 : .08)} ${y2 + (vert ? .08 : .12)}L${x2 + (vert ? .12 : .08)} ${y2 - (vert ? .08 : .12)}" stroke="#6b716e" stroke-width=".03"/><text x="${(x1 + x2) / 2 + (vert ? -.15 : 0)}" y="${(y1 + y2) / 2 + (vert ? 0 : -.12)}" font-size=".28" font-family="Inter,Arial,sans-serif" fill="#4b5250" text-anchor="middle"${vert ? ` transform="rotate(-90 ${(x1 + x2) / 2 - .15} ${(y1 + y2) / 2})"` : ''}>${t}</text>`;
    s += dim(-OW, -OW - .8, IW + OW, -OW - .8, n1(IW + 2 * OW) + ' m') + dim(-OW - .8, -OW, -OW - .8, ID + OW, n1(ID + 2 * OW) + ' m', true);
    // úchyty zvolenej miestnosti
    const r = rooms.find(x => x.id === sel);
    if (r && o.edit) {
      s += `<rect x="${r.x}" y="${r.y}" width="${r.w}" height="${r.h}" fill="none" stroke="#d0532f" stroke-width=".06" style="pointer-events:none"/>`;
      const hs = o.hs || .32;
      [['n', r.x + r.w / 2, r.y], ['s', r.x + r.w / 2, r.y + r.h], ['w', r.x, r.y + r.h / 2], ['e', r.x + r.w, r.y + r.h / 2], ['nw', r.x, r.y], ['ne', r.x + r.w, r.y], ['sw', r.x, r.y + r.h], ['se', r.x + r.w, r.y + r.h]]
        .forEach(([h, x, y]) => s += `<circle class="hdl" data-h="${h}" cx="${x}" cy="${y}" r="${hs / 2}" fill="#fff" stroke="#d0532f" stroke-width=".06" style="cursor:${{ n: 'ns', s: 'ns', w: 'ew', e: 'ew', nw: 'nwse', se: 'nwse', ne: 'nesw', sw: 'nesw' }[h]}-resize"/>`);
    }
    return { vb, inner: s, A };
  }

  /* ---------- 3D interiér ---------- */
  function texFloor(kind) {
    const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d');
    if (kind === 'tile') { x.fillStyle = '#e4e0d8'; x.fillRect(0, 0, 256, 256); x.strokeStyle = '#c9c3b8'; x.lineWidth = 3; for (let i = 0; i <= 4; i++) { x.beginPath(); x.moveTo(i * 64, 0); x.lineTo(i * 64, 256); x.moveTo(0, i * 64); x.lineTo(256, i * 64); x.stroke(); } }
    else { for (let i = 0; i < 8; i++) { const v = 170 + Math.random() * 40; x.fillStyle = `rgb(${v + 20},${v - 10},${v - 55})`; x.fillRect(0, i * 32, 256, 32); x.fillStyle = 'rgba(80,50,20,.25)'; x.fillRect(0, i * 32, 256, 2); x.fillRect((i * 97) % 256, i * 32, 2, 32); } }
    const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.encoding = THREE.sRGBEncoding; return t;
  }
  function labelTex(txt, sub) {
    const c = document.createElement('canvas'); c.width = 512; c.height = 160; const x = c.getContext('2d');
    x.fillStyle = 'rgba(255,255,255,.85)'; x.beginPath(); x.roundRect ? x.roundRect(6, 6, 500, 148, 30) : x.rect(6, 6, 500, 148); x.fill();
    x.fillStyle = '#1d2321'; x.textAlign = 'center'; x.font = '700 50px Inter,Arial,sans-serif'; x.fillText(txt, 256, 78); x.font = '500 40px Inter,Arial,sans-serif'; x.fillStyle = '#555'; x.fillText(sub, 256, 130);
    const t = new THREE.CanvasTexture(c); t.encoding = THREE.sRGBEncoding; return t;
  }
  function build3D(L) {
    const T = THREE, g = new T.Group(), { rooms, IW, ID } = L, A = analyze(L);
    const col = h => new T.Color(h).convertSRGBToLinear();
    const M = { wall: new T.MeshStandardMaterial({ color: col('#f4f2ee'), roughness: .9 }), cap: new T.MeshStandardMaterial({ color: col('#2e3836') }), glass: new T.MeshStandardMaterial({ color: col('#9cc3d8'), roughness: .1, metalness: .2, transparent: true, opacity: .45 }), frame: new T.MeshStandardMaterial({ color: col('#3a3f3d') }), furn: new T.MeshStandardMaterial({ color: col('#e9e5dd'), roughness: .8 }), wood: new T.MeshStandardMaterial({ color: col('#a77a52'), roughness: .7 }), fabric: new T.MeshStandardMaterial({ color: col('#8f9a96'), roughness: 1 }), white: new T.MeshStandardMaterial({ color: col('#ffffff'), roughness: .3 }), dark: new T.MeshStandardMaterial({ color: col('#4a4f4d'), roughness: .6 }) };
    const tW = texFloor('wood'), tT = texFloor('tile');
    const P = (x, z) => [x - IW / 2, z - ID / 2];
    const box = (x, y, z, w, h, d, m, cast = true) => { const o = new T.Mesh(new T.BoxGeometry(w, h, d), m); const [px, pz] = P(x, z); o.position.set(px, y, pz); o.castShadow = cast; o.receiveShadow = true; g.add(o); return o; };
    // podlaha
    box(IW / 2, -.06, ID / 2, IW + 2 * OW, .1, ID + 2 * OW, new T.MeshStandardMaterial({ color: col('#bdb8ae') }), false);
    rooms.forEach(r => { const tile = TILE.includes(r.k), t = (tile ? tT : tW).clone(); t.needsUpdate = true; t.repeat.set(r.w / (tile ? 2.4 : 2.5), r.h / (tile ? 2.4 : 1.2)); if (!tile && r.w < r.h) t.rotation = Math.PI / 2;
      box(r.x + r.w / 2, .01, r.y + r.h / 2, r.w, .02, r.h, new T.MeshStandardMaterial({ map: t, roughness: .8 }), false);
      const lt = new T.Mesh(new T.PlaneGeometry(Math.min(2.4, r.w * .8), Math.min(2.4, r.w * .8) * 160 / 512), new T.MeshBasicMaterial({ map: labelTex(r.n, n1(r.w * r.h) + ' m²'), transparent: true, depthWrite: false }));
      lt.rotation.x = -Math.PI / 2; const [lx, lz] = P(r.x + r.w / 2, r.y + r.h / 2); lt.position.set(lx, .03, lz); lt.renderOrder = 2; g.add(lt); });
    const wall = (o, c, a, b, th, openings) => {
      let iv = [[a, b]]; openings.forEach(op => iv = subtract(iv, op.a, op.b));
      iv.forEach(([p, q]) => { if (o === 'h') { box((p + q) / 2, H / 2, c, q - p, H, th, M.wall); box((p + q) / 2, H + .01, c, q - p, .02, th + .002, M.cap, false); } else { box(c, H / 2, (p + q) / 2, th, H, q - p, M.wall); box(c, H + .01, (p + q) / 2, th + .002, .02, q - p, M.cap, false); } });
      openings.forEach(op => {
        const m = (op.a + op.b) / 2, w = op.b - op.a, place = (y, h, mat) => o === 'h' ? box(m, y, c, w, h, th, mat) : box(c, y, m, th, h, w, mat);
        if (op.win) { const sill = op.big ? .05 : .9; if (sill > .1) place(sill / 2, sill, M.wall); place((2.25 + H) / 2, H - 2.25, M.wall); place((sill + 2.25) / 2, 2.25 - sill, M.glass).castShadow = false; }
        else place((2.1 + H) / 2, H - 2.1, M.wall);
      });
    };
    A.lines.forEach(l => l.iv.forEach(([a, b]) => wall(l.o, l.c, a - IWL / 2, b + IWL / 2, IWL, A.doors.filter(d => !d.outer && d.o === l.o && Math.abs(d.c - l.c) < EPS))));
    const ops = (o, c) => [...A.wins.map(w => Object.assign({ win: true }, w)), ...A.doors.filter(d => d.outer)].filter(x => x.o === o && Math.abs(x.c - c) < EPS);
    wall('h', -OW / 2, -OW, IW + OW, OW, ops('h', 0)); wall('h', ID + OW / 2, -OW, IW + OW, OW, ops('h', ID));
    wall('v', -OW / 2, 0, ID, OW, ops('v', 0)); wall('v', IW + OW / 2, 0, ID, OW, ops('v', IW));
    // nábytok
    rooms.forEach(r => furniture(r, doorSideOf(r, A)).forEach(f => {
      const cx = f.x + f.w / 2, cz = f.y + f.h / 2;
      switch (f.t) {
        case 'bed2': case 'bed1': box(cx, .2, cz, f.w, .4, f.h, M.wood); box(cx, .48, cz, f.w - .06, .16, f.h - .06, M.white); break;
        case 'sofa': box(cx, .22, cz, f.w, .44, f.h, M.fabric); { const bk = f.back; const bx = bk === 'w' ? f.x + .12 : bk === 'e' ? f.x + f.w - .12 : cx, bz = bk === 'n' ? f.y + .12 : bk === 's' ? f.y + f.h - .12 : cz; box(bx, .55, bz, bk === 'n' || bk === 's' ? f.w : .24, .3, bk === 'n' || bk === 's' ? .24 : f.h, M.fabric); } break;
        case 'counter': box(cx, .45, cz, f.w, .9, f.h, M.white); box(cx, .91, cz, f.w + .02, .04, f.h + .02, M.dark); break;
        case 'table': box(cx, .2, cz, f.w, .4, f.h, M.wood); break;
        case 'dining': box(cx, .74, cz, f.w, .04, f.h, M.wood); [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([a, b]) => box(cx + a * (f.w / 2 - .06), .36, cz + b * (f.h / 2 - .06), .05, .72, .05, M.wood)); break;
        case 'tub': box(cx, .28, cz, f.w, .55, f.h, M.white); break;
        case 'shower': box(cx, .03, cz, f.w, .05, f.h, M.white); break;
        case 'wc': box(cx, .22, cz, f.w, .44, f.h, M.white); break;
        case 'sink': case 'sink2': box(cx, .8, cz, f.w, .12, f.h, M.white); box(cx, .4, cz, f.w, .7, f.h, M.wood); break;
        case 'desk': box(cx, .73, cz, f.w, .04, f.h, M.wood); box(cx, .36, cz, f.w - .1, .7, .04, M.wood); break;
        case 'wardrobe': box(cx, f.hgt / 2, cz, f.w, f.hgt, f.h, M.furn); break;
        case 'boiler': box(cx, 1.3, cz, f.w, .9, f.h, M.white); break;
        case 'stairs': { const n = 13, along = f.h > f.w; for (let i = 0; i < n; i++) { const t = (i + .5) / n; along ? box(cx, (i + 1) * H / n / 2, f.y + f.h * t, f.w, (i + 1) * H / n, f.h / n, M.wood) : box(f.x + f.w * t, (i + 1) * H / n / 2, cz, f.w / n, (i + 1) * H / n, f.h, M.wood); } break; }
        default: box(cx, f.hgt / 2, cz, f.w, f.hgt, f.h, M.furn);
      }
    }));
    return g;
  }
  function view3D(canvas, o = {}) {
    const T = THREE, R = new T.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true, alpha: true });
    R.setPixelRatio(Math.min(devicePixelRatio, 2)); R.outputEncoding = T.sRGBEncoding; R.toneMapping = T.ACESFilmicToneMapping; R.toneMappingExposure = 1.05; R.shadowMap.enabled = true; R.shadowMap.type = T.PCFSoftShadowMap;
    const S = new T.Scene(), cam = new T.PerspectiveCamera(35, 1, .1, 300); S.background = new T.Color('#e9eef1').convertSRGBToLinear();
    S.add(new T.HemisphereLight(0xffffff, 0x8a8577, .75));
    const sun = new T.DirectionalLight(0xfff3e0, 1.4); sun.position.set(-8, 18, 10); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -.0005; S.add(sun);
    let grp = null, L = null, az = o.az ?? .55, el = o.el ?? .95, dirty = true, running = true;
    function set(lay) { L = lay; if (grp) { S.remove(grp); grp.traverse(m => { if (m.geometry) m.geometry.dispose(); }); } grp = build3D(lay); S.add(grp); const s = Math.max(lay.IW, lay.ID) / 2 + 2; Object.assign(sun.shadow.camera, { left: -s, right: s, top: s, bottom: -s, near: 1, far: 60 }); sun.shadow.camera.updateProjectionMatrix(); dirty = true; }
    function render() { if (!L) return; const W = canvas.clientWidth || canvas.width, Hh = canvas.clientHeight || canvas.height; cam.aspect = W / Hh; cam.updateProjectionMatrix();
      const span = Math.max(L.IW, L.ID) + 1.5, dist = span / 2 / Math.tan(cam.fov * Math.PI / 360) / Math.min(1, cam.aspect) * 1.15;
      cam.position.set(Math.sin(az) * Math.cos(el) * dist, Math.sin(el) * dist, Math.cos(az) * Math.cos(el) * dist); cam.lookAt(0, .6, 0); R.render(S, cam); dirty = false; }
    const sz = () => { const W = canvas.clientWidth, Hh = canvas.clientHeight; if (W && Hh) { R.setSize(W, Hh, false); dirty = true; } };
    if (!o.fixed) { new ResizeObserver(sz).observe(canvas); sz(); }
    let down = null; canvas.style.touchAction = 'none';
    canvas.addEventListener('pointerdown', e => { down = { x: e.clientX, y: e.clientY, az, el }; canvas.setPointerCapture(e.pointerId); });
    canvas.addEventListener('pointermove', e => { if (!down) return; az = down.az - (e.clientX - down.x) / 180; el = Math.max(.25, Math.min(1.45, down.el + (e.clientY - down.y) / 220)); dirty = true; });
    ['pointerup', 'pointercancel'].forEach(t => canvas.addEventListener(t, () => down = null));
    function loop() { if (!running) return; if (dirty) render(); requestAnimationFrame(loop); } if (!o.fixed) requestAnimationFrame(loop);
    return { dispose() { running = false; try { R.dispose(); R.forceContextLoss(); } catch (e) {} }, set, render, rotate(d) { az += d; dirty = true; }, start() { if (!running) { running = true; requestAnimationFrame(loop); } }, stop() { running = false; }, snapshot(w = 1600, h = 1000) { const ow = canvas.width, oh = canvas.height; R.setSize(w, h, false); cam.aspect = w / h; render(); const d = canvas.toDataURL('image/jpeg', .9); R.setSize(ow, oh, false); dirty = true; return d; } };
  }

  return { TYPES, auto, program, analyze, svg, view3D, OW, sn, nid, n1 };
})();
