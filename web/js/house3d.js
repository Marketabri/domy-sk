/* House3D – parametrický model domu (three.js r128).
   Použitie: const v = House3D.view(canvas,{drag:true}); v.set({w:12,d:9,floors:1,roof:'sedlova',...});
   Rovnaký generátor kreslí konfigurátor, 3D náhľad v detaile domu aj obrázky katalógu (render.html). */
window.House3D = (function () {
  const T = THREE;
  const col = h => new T.Color(h).convertSRGBToLinear();

  function tex(draw, w, h) {
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    draw(c.getContext('2d'), w, h);
    const t = new T.CanvasTexture(c); t.wrapS = t.wrapT = T.RepeatWrapping; t.anisotropy = 8; return t;
  }
  let TX = null;
  function textures() {
    if (TX) return TX;
    const rnd = (a, b) => a + Math.random() * (b - a);
    TX = {
      tiles: tex((x, w, h) => { x.fillStyle = '#fff'; x.fillRect(0, 0, w, h); x.fillStyle = '#9a9a9a'; x.fillRect(0, h - 10, w, 10);
        x.fillStyle = 'rgba(0,0,0,.12)'; for (let i = 0; i < 8; i++) x.fillRect(i * w / 8, 0, 2, h - 10); }, 256, 64),
      wood: tex((x, w, h) => { for (let i = 0; i < 16; i++) { const v = Math.round(rnd(150, 235)); x.fillStyle = `rgb(${v},${v},${v})`; x.fillRect(i * w / 16, 0, w / 16, h);
        x.fillStyle = 'rgba(0,0,0,.45)'; x.fillRect(i * w / 16, 0, 2, h); } }, 256, 256),
      grass: tex((x, w, h) => { x.fillStyle = '#c8c8c8'; x.fillRect(0, 0, w, h); for (let i = 0; i < 5000; i++) { const v = Math.round(rnd(150, 255)); x.fillStyle = `rgba(${v},${v},${v},.5)`; x.fillRect(rnd(0, w), rnd(0, h), 2, 2); } }, 256, 256),
      ribs: tex((x, w, h) => { x.fillStyle = '#fff'; x.fillRect(0, 0, w, h); x.fillStyle = '#b5b5b5'; for (let i = 0; i < 8; i++) x.fillRect(0, i * h / 8, w, 3); }, 64, 256),
      paving: tex((x, w, h) => { x.fillStyle = '#ddd'; x.fillRect(0, 0, w, h); x.strokeStyle = '#aaa'; x.lineWidth = 2; for (let i = 0; i <= 4; i++) { x.beginPath(); x.moveTo(0, i * h / 4); x.lineTo(w, i * h / 4); x.stroke(); }
        for (let r = 0; r < 4; r++) for (let i = 0; i < 3; i++) { const o = (r % 2) * w / 6; x.beginPath(); x.moveTo(o + i * w / 3, r * h / 4); x.lineTo(o + i * w / 3, (r + 1) * h / 4); x.stroke(); } }, 256, 256)
    };
    for (const k in TX) TX[k].encoding = T.sRGBEncoding;
    return TX;
  }
  const mat = (c, o = {}) => new T.MeshStandardMaterial(Object.assign({ color: col(c), roughness: .85, metalness: 0 }, o));
  function repTex(t, rx, ry) { const c = t.clone(); c.needsUpdate = true; c.repeat.set(rx, ry); return c; }

  function mesh(g, geo, m, x = 0, y = 0, z = 0) { const o = new T.Mesh(geo, m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; g.add(o); return o; }

  /* ---------- dom ---------- */
  function build(p) {
    const tx = textures();
    const g = new T.Group();
    const w = p.w, d = p.d, floors = p.floors || 1, PL = .4, FH = 2.9, H = FH * floors, yR = PL + H;
    const M = {
      wall: mat(p.wall || '#f2efe9', { roughness: .95 }),
      plinth: mat('#55585b'),
      frame: mat('#2b2e31', { roughness: .5 }),
      glass: new T.MeshStandardMaterial({ color: col(p.glow ? '#14181c' : '#3b5163'), roughness: .12, metalness: .25, emissive: col(p.glow ? '#ffb35c' : '#000000'), emissiveIntensity: p.glow ? 1.1 : 0 }),
      door: mat('#33373b', { roughness: .45 }),
      wood: mat('#9a6a44', { map: repTex(tx.wood, Math.max(1, d / 3), 1) }),
      roof: mat(p.roofCol || '#3a3e43', { map: tx.tiles, roughness: .7, side: T.DoubleSide }),
      flat: mat(p.roofCol || '#3a3e43', { roughness: .8 }),
      sill: mat('#d8d6d2')
    };
    mesh(g, new T.BoxGeometry(w + .12, PL, d + .12), M.plinth, 0, PL / 2, 0);
    mesh(g, new T.BoxGeometry(w, H, d), M.wall, 0, PL + H / 2, 0);

    // okná
    function win(face, u, y0, ww, wh, kind) {
      const grp = new T.Group(); const t = .1;
      const fr = kind === 'door' ? M.door : M.glass;
      mesh(grp, new T.BoxGeometry(ww + .14, wh + .14, t), M.frame, 0, wh / 2, 0);
      mesh(grp, new T.BoxGeometry(ww, wh, t + .02), fr, 0, wh / 2, .01);
      if (kind === 'glass') for (let i = 1; i < 3; i++) mesh(grp, new T.BoxGeometry(.06, wh, t + .04), M.frame, -ww / 2 + i * ww / 3, wh / 2, .01);
      if (kind === 'win' && y0 > PL + .3) mesh(grp, new T.BoxGeometry(ww + .3, .05, .22), M.sill, 0, -.03, .06);
      if (face === 'front') { grp.position.set(u, y0, d / 2 + (kind === 'door' ? .07 : .01)); }
      if (face === 'back') { grp.position.set(u, y0, -d / 2 - .01); grp.rotation.y = Math.PI; }
      if (face === 'right') { grp.position.set(w / 2 + .01, y0, u); grp.rotation.y = Math.PI / 2; }
      if (face === 'left') { grp.position.set(-w / 2 - .01, y0, u); grp.rotation.y = -Math.PI / 2; }
      g.add(grp);
    }
    const span = (a, b, ww, gap) => { const n = Math.max(1, Math.floor((b - a + gap) / (ww + gap))); const st = (b - a) / n; return [...Array(n)].map((_, i) => a + st * (i + .5)); };
    for (let f = 0; f < floors; f++) {
      const yb = PL + f * FH;
      if (f === 0) {
        const dx = -w / 2 + 1.5;
        if (p.wood) { const cl = mesh(g, new T.BoxGeometry(3, H, .04), M.wood, -w / 2 + 1.5, PL + H / 2, d / 2 + .02); cl.material = mat('#9a6a44', { map: repTex(tx.wood, 1.5, 1) }); }
        win('front', dx, yb + .02, 1.1, 2.25, 'door');
        let a = -w / 2 + 3.4, b = w / 2 - .9;
        if (p.glass) { const gw = Math.min(4.6, (b - a) * .55); win('front', b - gw / 2, yb + .1, gw, 2.3, 'glass'); b -= gw + .9; }
        if (b - a > 1.5) span(a, b, 1.4, 1.3).forEach(x => win('front', x, yb + .9, 1.4, 1.5, 'win'));
      } else span(-w / 2 + (p.wood ? 3.5 : 1), w / 2 - 1, 1.3, 1.4).forEach(x => win('front', x, yb + .9, 1.3, 1.4, 'win'));
      span(-w / 2 + 1, w / 2 - 1, 1.5, 1.6).forEach((x, i, arr) => win('back', x, yb + (p.glass && f === 0 && i === arr.length - 1 ? .1 : .9), 1.5, p.glass && f === 0 && i === arr.length - 1 ? 2.3 : 1.5, p.glass && f === 0 && i === arr.length - 1 ? 'glass' : 'win'));
      span(-d / 2 + 1.2, d / 2 - 1.2, 1.2, 2.2).forEach(z => { win('left', z, yb + .9, 1.2, 1.4, 'win'); if (!p.garage) win('right', z, yb + .9, 1.2, 1.4, 'win'); });
    }

    // strecha
    const ov = .55, RW = w + 2 * ov, RD = d + 2 * ov, roof = p.roof || 'sedlova';
    if (roof === 'plocha') {
      mesh(g, new T.BoxGeometry(w + .3, .45, d + .3), M.flat, 0, yR + .22, 0);
      mesh(g, new T.BoxGeometry(w + .36, .08, d + .36), M.frame, 0, yR + .48, 0);
    } else if (roof === 'pultova') {
      const a = 12 * Math.PI / 180, rise = d * Math.tan(a), L = RD / Math.cos(a);
      const s = mesh(g, new T.BoxGeometry(RW, .22, L), M.flat, 0, yR + rise / 2 + .11, 0); s.rotation.x = a;
      const sh = new T.Shape(); sh.moveTo(-d / 2, 0); sh.lineTo(d / 2, 0); sh.lineTo(d / 2, rise); sh.lineTo(-d / 2, 0);
      [-1, 1].forEach(sg => { const gg = new T.ExtrudeGeometry(sh, { depth: .2, bevelEnabled: false }); gg.translate(0, 0, -.1);
        const o = mesh(g, gg, p.wood ? M.wood : M.wall, sg * (w / 2 - .1), yR, 0); o.rotation.y = Math.PI / 2; });
    } else {
      const a = (roof === 'valbova' ? 28 : 36) * Math.PI / 180, rise = (d / 2) * Math.tan(a);
      const yE = yR - ov * Math.tan(a), top = yR + rise;
      const r = roof === 'valbova' ? Math.max(0, w - d) / 2 : RW / 2;
      const P = (x, z) => new T.Vector3(x, x === undefined ? 0 : 0, z);
      const A = [-RW / 2, yE, RD / 2], B = [RW / 2, yE, RD / 2], C = [RW / 2, yE, -RD / 2], D = [-RW / 2, yE, -RD / 2], R1 = [-r, top, 0], R2 = [r, top, 0];
      const tris = [A, B, R2, A, R2, R1, C, D, R1, C, R1, R2];
      if (roof === 'valbova') tris.push(B, C, R2, D, A, R1);
      const pos = [], uv = [], vs = .32 * Math.sin(a);
      tris.forEach(v => { pos.push(...v); uv.push((v[0] + v[2]) / 2.4, v[1] / vs); });
      const geo = new T.BufferGeometry(); geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); geo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); geo.computeVertexNormals();
      const rm = mesh(g, geo, M.roof); rm.position.y = .12;
      // čelá a podbitie
      [[RW, RD / 2], [RW, -RD / 2]].forEach(([l, z]) => mesh(g, new T.BoxGeometry(l, .2, .06), M.frame, 0, yE + .02, z));
      if (roof === 'valbova') [-1, 1].forEach(sg => mesh(g, new T.BoxGeometry(.06, .2, RD), M.frame, sg * RW / 2, yE + .02, 0));
      mesh(g, new T.BoxGeometry(RW - .1, .06, RD - .1), mat('#e7e4df'), 0, yE - .02, 0);
      if (roof === 'sedlova') {
        const sh = new T.Shape(); sh.moveTo(-d / 2, 0); sh.lineTo(d / 2, 0); sh.lineTo(0, rise); sh.lineTo(-d / 2, 0);
        [-1, 1].forEach(sg => { const gg = new T.ExtrudeGeometry(sh, { depth: .2, bevelEnabled: false }); gg.translate(0, 0, -.1);
          const o = mesh(g, gg, p.wood ? M.wood : M.wall, sg * (w / 2 - .1), yR, 0); o.rotation.y = Math.PI / 2; });
        [-1, 1].forEach(sg => { const L = (RD / 2) / Math.cos(a); [1, -1].forEach(sz => { const b = mesh(g, new T.BoxGeometry(.08, .24, L), M.frame, sg * RW / 2, yE + (rise + ov * Math.tan(a)) / 2 + .1, sz * RD / 4); b.rotation.x = sz * a; }); });
      }
      if (floors === 1 && roof !== 'valbova') mesh(g, new T.BoxGeometry(.6, 1.6, .6), mat('#4a4d51'), w * .22, top - .2, -d * .18);
    }

    // garáž
    if (p.garage) {
      const gw = 3.8, gd = Math.min(6.4, d), gx = w / 2 + gw / 2;
      mesh(g, new T.BoxGeometry(gw, .4, gd), M.plinth, gx, .2, d / 2 - gd / 2);
      mesh(g, new T.BoxGeometry(gw, 2.8, gd), M.wall, gx, .4 + 1.4, d / 2 - gd / 2);
      mesh(g, new T.BoxGeometry(gw + .3, .35, gd + .3), M.flat, gx, 3.38, d / 2 - gd / 2);
      mesh(g, new T.BoxGeometry(2.7, 2.2, .06), mat('#c9cbcd', { map: repTex(tx.ribs, 1, 1), roughness: .5 }), gx, .4 + 1.1, d / 2 + .02);
    }
    // terasa s pergolou
    if (p.terrace) {
      const tw = Math.min(6.5, w * .55), tx0 = w / 2 - tw / 2 - .3, td = 3.2;
      mesh(g, new T.BoxGeometry(tw, .2, td), mat('#8a6040', { map: repTex(tx.wood, tw / 2, 1) }), tx0, PL - .1, d / 2 + td / 2);
      [-1, 1].forEach(sg => mesh(g, new T.BoxGeometry(.14, 2.7, .14), M.frame, tx0 + sg * (tw / 2 - .1), PL + 1.35, d / 2 + td - .1));
      mesh(g, new T.BoxGeometry(tw, .16, td), M.frame, tx0, PL + 2.75, d / 2 + td / 2);
    }
    g.userData.size = { w: w + (p.garage ? 3.8 : 0), d: d + (p.terrace ? 3.2 : 0), h: yR + 3 };
    return g;
  }

  /* ---------- okolie ---------- */
  function environment(scene, mood) {
    const tx = textures();
    const sky = mood === 'dusk' ? ['#1d3a66', '#f3a15e'] : ['#5f9bd6', '#e4ecef'];
    const sg = new T.SphereGeometry(180, 32, 16), cs = [], ct = col(sky[0]), ch = col(sky[1]);
    for (let i = 0; i < sg.attributes.position.count; i++) { const y = sg.attributes.position.getY(i) / 180; const c = ch.clone().lerp(ct, Math.pow(Math.max(0, y), mood === 'dusk' ? .3 : .55)); cs.push(c.r, c.g, c.b); }
    sg.setAttribute('color', new T.Float32BufferAttribute(cs, 3));
    scene.add(new T.Mesh(sg, new T.MeshBasicMaterial({ vertexColors: true, side: T.BackSide, fog: false })));
    scene.fog = new T.Fog(col(sky[1]), 60, 170);
    const gm = mat(mood === 'dusk' ? '#5d7440' : '#76924f', { map: repTex(tx.grass, 60, 60), roughness: 1 });
    const gr = new T.Mesh(new T.PlaneGeometry(400, 400), gm); gr.rotation.x = -Math.PI / 2; gr.receiveShadow = true; scene.add(gr);
    const env = new T.Group(); scene.add(env); return env;
  }
  function garden(env, size, seed) {
    while (env.children.length) env.remove(env.children[0]);
    let s = seed || 7; const rnd = () => (s = (s * 9301 + 49297) % 233280) / 233280;
    const tx = textures(), W = size.w, D = size.d;
    const pv = new T.Mesh(new T.PlaneGeometry(2.2, 12), mat('#cfcac2', { map: repTex(tx.paving, 1, 6) })); pv.rotation.x = -Math.PI / 2; pv.position.set(size.dx, .02, size.hd + 6); pv.receiveShadow = true; env.add(pv);
    const tree = (x, z, k) => {
      const t = new T.Group(); const h = 2 + rnd() * 1.5;
      const tr = new T.Mesh(new T.CylinderGeometry(.12, .18, h, 6), mat('#5a4230')); tr.position.y = h / 2; tr.castShadow = true; t.add(tr);
      if (k) { const cn = new T.Mesh(new T.ConeGeometry(1.4 + rnd(), 4.5 + rnd() * 2, 7), mat('#3f5e3a', { flatShading: true })); cn.position.y = h + 1.6; cn.castShadow = true; t.add(cn); }
      else for (let i = 0; i < 3; i++) { const b = new T.Mesh(new T.IcosahedronGeometry(1.3 + rnd() * .8, 1), mat(['#5e7f3e', '#6d8c45', '#557638'][i], { flatShading: true })); b.position.set((rnd() - .5) * 1.4, h + .8 + rnd() * 1.2, (rnd() - .5) * 1.4); b.castShadow = true; t.add(b); }
      t.position.set(x, 0, z); env.add(t);
    };
    tree(-W / 2 - 5, -D / 2 - 2, 0); tree(W / 2 + 6, -D / 2 - 4, 1); tree(-W / 2 - 9, D / 2 + 1, 1); tree(W / 2 + 10, D / 2 + 2, 0); tree(-2, -D / 2 - 8, 0); tree(6, -D / 2 - 10, 1);
    for (let i = 0; i < 4; i++) { const b = new T.Mesh(new T.IcosahedronGeometry(.42 + rnd() * .25, 1), mat('#58783b', { flatShading: true })); b.position.set(size.dx - 1.6 - i * 1.0, .35, size.hd + .9); b.castShadow = true; env.add(b); }
  }

  /* ---------- scéna / pohľad ---------- */
  function view(canvas, o = {}) {
    const R = new T.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: !!o.capture });
    R.setPixelRatio(o.pixelRatio || Math.min(devicePixelRatio, 2));
    R.outputEncoding = T.sRGBEncoding; R.toneMapping = T.ACESFilmicToneMapping; R.toneMappingExposure = o.mood === 'dusk' ? .95 : 1.05;
    R.shadowMap.enabled = true; R.shadowMap.type = T.PCFSoftShadowMap;
    const S = new T.Scene(), cam = new T.PerspectiveCamera(32, 1, .1, 400);
    S.add(new T.HemisphereLight(col('#dbe8f5'), col('#56643f'), o.mood === 'dusk' ? .45 : .7));
    const sun = new T.DirectionalLight(col(o.mood === 'dusk' ? '#ffc58a' : '#fff4e2'), o.mood === 'dusk' ? 2.4 : 2.1);
    sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -.0004; sun.shadow.normalBias = .02; S.add(sun); S.add(sun.target);
    const env = environment(S, o.mood);
    let house = null, size = { w: 12, d: 9, h: 6 }, az = o.az ?? -.65, el = o.el ?? .22, zoom = o.zoom || 1, dirty = true, params = null;
    function set(p) {
      params = p; if (house) { S.remove(house); house.traverse(m => { if (m.geometry) m.geometry.dispose(); }); }
      house = build(p); S.add(house); size = house.userData.size;
      if (p.garage) house.position.x = -1.9; else house.position.x = 0;
      house.position.z = p.terrace ? -1.6 : 0;
      garden(env, { w: size.w, d: size.d, hw: p.w / 2 - house.position.x, dx: house.position.x - p.w / 2 + 1.5, hd: p.d / 2 + house.position.z }, o.seed);
      const s = Math.max(size.w, size.d) * .9 + 8;
      Object.assign(sun.shadow.camera, { left: -s, right: s, top: s, bottom: -s, near: 1, far: 120 }); sun.shadow.camera.updateProjectionMatrix();
      dirty = true;
    }
    function place() {
      const W = canvas.clientWidth || canvas.width, Hh = canvas.clientHeight || canvas.height; cam.aspect = W / Hh; cam.updateProjectionMatrix();
      const span = Math.max(size.w, size.d * .8, size.h * 1.6);
      let dist = (span * .5 + 2) / Math.tan(cam.fov * Math.PI / 360) / Math.min(1.25, Math.max(cam.aspect, .7)) * 1.25 / zoom;
      cam.position.set(Math.sin(az) * dist * Math.cos(el), 1.6 + Math.sin(el) * dist, Math.cos(az) * dist * Math.cos(el));
      cam.lookAt(0, size.h * .3, 0);
      if (o.offset) cam.setViewOffset(W, Hh, -W * o.offset, 0, W, Hh); else cam.clearViewOffset();
      const sa = az + (o.mood === 'dusk' ? 1.1 : .9); sun.position.set(Math.sin(sa) * 40, o.mood === 'dusk' ? 14 : 30, Math.cos(sa) * 40);
    }
    function render() { place(); R.render(S, cam); dirty = false; }
    function size_() { const W = canvas.clientWidth, Hh = canvas.clientHeight; if (W && Hh) { R.setSize(W, Hh, false); dirty = true; } }
    if (!o.fixedSize) { new ResizeObserver(size_).observe(canvas); size_(); }
    if (o.drag) {
      canvas.style.touchAction = 'pan-y'; let down = null;
      canvas.addEventListener('pointerdown', e => { down = { x: e.clientX, az }; canvas.setPointerCapture(e.pointerId); canvas.classList.add('grab'); });
      canvas.addEventListener('pointermove', e => { if (!down) return; az = down.az - (e.clientX - down.x) / 160; dirty = true; });
      const up = () => { down = null; canvas.classList.remove('grab'); };
      canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up);
    }
    let running = !o.capture;
    function loop() { if (!running) return; if (o.spin && !matchMedia('(prefers-reduced-motion: reduce)').matches) { az += .0015; dirty = true; } if (dirty) render(); requestAnimationFrame(loop); }
    if (running) requestAnimationFrame(loop);
    return { set, render, setView(a, e, z) { if (a != null) az = a; if (e != null) el = e; if (z != null) zoom = z; dirty = true; }, get az() { return az; },
      stop() { running = false; }, start() { if (!running) { running = true; requestAnimationFrame(loop); } }, renderer: R, setSize(w, h) { R.setSize(w, h, false); } };
  }

  /* parametre z položky katalógu */
  function fromCatalog(h, roof) {
    const body = h.zast - (h.garaz ? 24 : 0); const w = Math.sqrt(body * 1.55), d = body / w;
    const st = { klasik: { wall: '#f1eee8', roofCol: '#3b3f45' }, drevo: { wall: '#f4f2ee', roofCol: '#45484c', wood: true }, moderny: { wall: '#eceae6', roofCol: '#2f3236', wood: true, glass: true, terrace: true } }[h.styl];
    return Object.assign({ w: +w.toFixed(2), d: +d.toFixed(2), floors: 1, roof: roof || Object.keys(h.ceny)[0], garage: !!h.garaz }, st);
  }
  return { view, build, fromCatalog };
})();
