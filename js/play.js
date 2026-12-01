// Pocket Restaurant: real game (start screen, restaurant, decor mode). game.html stays as the test page.
(() => {
  const K = CONFIG.COLORS, FONT = CONFIG.FONT, W = CONFIG.W, H = CONFIG.H;
  // ---- room geometry: 7 columns (c) x 5 rows (r); kitchen = 3x3 block at the right-back corner ----
  const G = { C: 7, R: 5, TW: 76, TH: 38, OX: 202, OY: 336, WALL_H: 128, DOOR_H: 104, SLAB: 10, WALK: 2.4, COOK: 4, COINS: 10, EXP: 8, CHEF: 0.32, START_COINS: 500 };
  const KIT = { c0: 4, r1: 2 };                      // kitchen: c >= 4 and r <= 2
  const STOVE_STAND = { c: 4, r: 1 }, CASHIER_STAND = { c: 3, r: 4 };
  const SAVE_KEY = 'pr_save_v1';

  // Locked furniture (cannot be moved or sold in decor mode). w = on-screen sprite width in px.
  const FIXED = [
    { id: 'stove', c: 5, r: 1, spr: 'stove_off', w: 71, hit: true },
    { id: 'fridge', c: 6, r: 0, spr: 'fridge', w: 55 },
    { id: 'cashier', c: 4, r: 4, spr: 'cashier', w: 71, hit: true }
  ];
  // Decor catalog (price in coins; selling returns half).
  const CATALOG = [
    { type: 'table', spr: 'table', w: 74, price: 150, name: { id: 'Meja', en: 'Table' } },
    { type: 'chair', spr: 'chair', w: 40, price: 60, name: { id: 'Kursi', en: 'Chair' } },
    { type: 'plant_small', spr: 'plant_small', w: 36, price: 40, name: { id: 'Tanaman', en: 'Plant' } },
    { type: 'plant_big', spr: 'plant_big', w: 46, price: 90, name: { id: 'Monstera', en: 'Monstera' } },
    { type: 'plant_tall', spr: 'plant_tall', w: 42, price: 80, name: { id: 'Hias', en: 'Foliage' } },
    { type: 'chalkboard', spr: 'chalkboard', w: 44, price: 100, name: { id: 'Papan', en: 'Board' } },
    { type: 'planter', spr: 'planter', w: 72, price: 70, name: { id: 'Bak', en: 'Planter' } },
    { type: 'dessert_case', spr: 'dessert_case', w: 80, price: 200, name: { id: 'Etalase', en: 'Display' } }
  ];
  const START_ITEMS = [
    { type: 'table', c: 2, r: 1, flip: false }, { type: 'table', c: 1, r: 3, flip: false },
    { type: 'chair', c: 1, r: 1, flip: true },    // faces +c (front-right), toward the table at (2,1)
    { type: 'chair', c: 1, r: 2, flip: false }    // faces +r (front-left), toward the table at (1,3)
  ];
  // Wall runs. Pieces are listed in order of r (left wall) or c (back wall). cream/brick span 3 cells, window/door 2.
  const WALLS = {
    left: [{ s: 0, n: 5, spr: 'wall_cream' }],                                                                          // along c=0, one piece (door is drawn on top, see drawDoor)
    back: [{ s: 0, n: 2, spr: 'wall_window' }, { s: 2, n: 2, spr: 'wall_window' }, { s: 4, n: 3, spr: 'wall_brick' }],   // along r=0
    part: [{ s: 0, n: 3, spr: 'wall_brick' }]                                                                            // along c=4, dining | kitchen
  };

  const TXT = {
    id: { choose: 'Pilih koki kamu', male: 'Cowok', female: 'Cewek', start: 'Mulai', staff: 'Staf', soon: 'Segera hadir', chef: 'Koki',
      menu: ['Dekor', 'Resep', 'Mesin', 'Kostum'], hint: 'Ketuk KOMPOR untuk memasak', cooking: 'Memasak...', serve: 'Antar ke KASIR',
      needCook: 'Masak dulu di kompor', needServe: 'Antar dulu ke kasir', done: 'Pesanan siap!', locked: 'Perabot ini terkunci',
      decorHint: 'Ketuk perabot, lalu ketuk petak kosong', rotate: 'Putar', sell: 'Jual', catalog: 'Katalog', done2: 'Selesai',
      noMoney: 'Koin tidak cukup', noSpace: 'Tidak ada tempat kosong', badCell: 'Petak tidak bisa dipakai', blocks: 'Menghalangi jalan koki' },
    en: { choose: 'Choose your chef', male: 'Male', female: 'Female', start: 'Start', staff: 'Staff', soon: 'Coming soon', chef: 'Chef',
      menu: ['Decor', 'Recipes', 'Machines', 'Costumes'], hint: 'Tap the STOVE to cook', cooking: 'Cooking...', serve: 'Deliver to the COUNTER',
      needCook: 'Cook at the stove first', needServe: 'Deliver to the counter first', done: 'Order ready!', locked: 'This furniture is locked',
      decorHint: 'Tap furniture, then tap an empty tile', rotate: 'Rotate', sell: 'Sell', catalog: 'Catalog', done2: 'Done',
      noMoney: 'Not enough coins', noSpace: 'No free space', badCell: 'Cannot place there', blocks: 'Blocks the chef' }
  };

  const cv = document.getElementById('game'), ctx = cv.getContext('2d');
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  cv.width = W * dpr; cv.height = H * dpr;
  const store = {
    get(k, d) { try { return localStorage.getItem(k) || d; } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem(k, v); } catch (e) { /* storage unavailable */ } }
  };
  const iso = { TW: G.TW, TH: G.TH, ORIGIN: { x: G.OX, y: G.OY } };
  const toScreen = (c, r) => Logic.toScreen(c, r, iso);
  const st = { scene: 'start', lang: store.get('pr_lang', 'id'), gender: null, coins: G.START_COINS, level: 1, exp: 0, items: [], uid: 1,
    chef: null, mode: 'play', panel: false, sel: null, target: null, hint: '', hintT: 0, floaters: [], t: 0 };
  const T = () => TXT[st.lang];

  // ---- assets ----
  const A = { chef: null, chefImg: {}, props: null, img: {}, ui: null, uiImg: {}, bg: null };
  const loadImg = (src) => new Promise((ok, no) => { const im = new Image(); im.onload = () => ok(im); im.onerror = () => no(new Error('missing ' + src)); im.src = src; });
  async function load() {
    A.chef = await (await fetch('assets/processed/chef_sprites.json')).json();
    A.props = await (await fetch('assets/processed/props/props.json')).json();
    A.ui = await (await fetch('assets/processed/ui/ui.json')).json();
    await Promise.all([
      ...Object.entries(A.chef.sheets).map(async ([k, s]) => { A.chefImg[k] = await loadImg('assets/processed/' + s.file); }),
      ...Object.entries(A.props).map(async ([k, p]) => { A.img[k] = await loadImg('assets/processed/props/' + p.file); }),
      ...Object.entries(A.ui).map(async ([k, p]) => { A.uiImg[k] = await loadImg('assets/processed/ui/' + p.file); })
    ]);
  }
  function drawChefFrame(key, x, y, scale, flip, time) {
    const s = A.chef.sheets[key], [cw, ch] = A.chef.cell, f = Math.floor(time * s.fps) % A.chef.frames, w = cw * scale, h = ch * scale;
    ctx.save(); ctx.translate(x, y); if (flip) ctx.scale(-1, 1);
    ctx.drawImage(A.chefImg[key], f * cw, 0, cw, ch, -w / 2, -h + 6 * scale, w, h); ctx.restore();
  }

  // ---- layout, save ----
  const same = (a, b) => a.c === b.c && a.r === b.r;
  const inKitchen = (c, r) => c >= KIT.c0 && r <= KIT.r1;
  const spec = (type) => CATALOG.find(x => x.type === type);
  const edges = new Set();                                   // partition wall between dining (c=3) and kitchen (c=4)
  for (let r = 0; r <= KIT.r1; r++) { edges.add(3 + ',' + r + '>' + 4 + ',' + r); edges.add(4 + ',' + r + '>' + 3 + ',' + r); }
  const blockedSet = (skip) => { const s = new Set(FIXED.map(o => o.c + ',' + o.r)); st.items.forEach(i => { if (i !== skip) s.add(i.c + ',' + i.r); }); return s; };
  const chefCell = () => ({ c: Math.round(st.chef.c), r: Math.round(st.chef.r) });
  function newItem(type, c, r, flip) { return { uid: st.uid++, type, c, r, flip: !!flip }; }
  function saveGame() {
    store.set(SAVE_KEY, JSON.stringify({ coins: st.coins, level: st.level, exp: st.exp, items: st.items.map(i => ({ type: i.type, c: i.c, r: i.r, flip: i.flip })) }));
  }
  function loadGame() {
    let d = null; try { d = JSON.parse(store.get(SAVE_KEY, 'null')); } catch (e) { d = null; }
    const ok = d && Array.isArray(d.items) && d.items.every(i => spec(i.type) && Number.isInteger(i.c) && Number.isInteger(i.r));
    st.coins = ok ? d.coins : G.START_COINS; st.level = ok ? d.level : 1; st.exp = ok ? d.exp : 0;
    st.items = (ok ? d.items : START_ITEMS).map(i => newItem(i.type, i.c, i.r, i.flip));
  }

  // can an item stand on (c,r)? skip = the item being moved
  function validCell(c, r, skip) {
    if (!Logic.inside(c, r, G.C, G.R) || inKitchen(c, r)) return false;
    const bl = blockedSet(skip);
    if (bl.has(c + ',' + r) || same({ c, r }, STOVE_STAND) || same({ c, r }, CASHIER_STAND) || same({ c, r }, chefCell())) return false;
    bl.add(c + ',' + r);
    const from = chefCell();
    return !!Logic.findPath(from, STOVE_STAND, G.C, bl, edges, G.R) && !!Logic.findPath(from, CASHIER_STAND, G.C, bl, edges, G.R);
  }
  function freeCell() {
    const cells = [];
    for (let r = 0; r < G.R; r++) for (let c = 0; c < G.C; c++) cells.push({ c, r, d: Math.abs(c - 2) + Math.abs(r - 2) });
    cells.sort((a, b) => a.d - b.d);
    return cells.find(x => validCell(x.c, x.r, null)) || null;
  }
  function buy(type) {
    const sp = spec(type);
    if (st.coins < sp.price) return say(T().noMoney);
    const cell = freeCell(); if (!cell) return say(T().noSpace);
    st.coins -= sp.price; const it = newItem(type, cell.c, cell.r, false); st.items.push(it); st.sel = it; st.panel = false; saveGame(); say(T().decorHint);
  }
  function sellSel() {
    const it = st.sel; if (!it) return;
    st.coins += Math.floor(spec(it.type).price / 2); st.items = st.items.filter(i => i !== it); st.sel = null; saveGame();
  }

  // ---- chef ----
  const newChef = () => ({ c: 3, r: 3, path: [], pending: null, state: 'idle', carry: false, cookT: 0, face: Logic.facing(1, 0) });
  function say(m) { st.hint = m; st.hintT = 2.2; }
  function goTo(cell, pending) {
    const ch = st.chef; let start = chefCell(), head = [];
    if (ch.path.length) { head = [ch.path[0]]; start = ch.path[0]; }
    const p = Logic.findPath(start, cell, G.C, blockedSet(null), edges, G.R);
    if (!p) return false;
    if (ch.state === 'cook') { ch.state = 'idle'; ch.cookT = 0; }
    ch.path = head.concat(p); ch.pending = pending || null; st.target = cell; return true;
  }
  function onArrive() {
    const ch = st.chef; st.target = null;
    if (ch.pending === 'cook') { ch.state = 'cook'; ch.cookT = 0; ch.face = Logic.facing(1, 0); }
    else if (ch.pending === 'serve') {
      ch.carry = false; ch.face = Logic.facing(1, 0); st.coins += G.COINS; st.exp += G.EXP;
      while (st.exp >= st.level * 50) { st.exp -= st.level * 50; st.level++; }
      const s = toScreen(4, 4); st.floaters.push({ x: s.x, y: s.y - 70, t: 0, text: '+' + G.COINS }); saveGame();
    }
    ch.pending = null;
  }
  function update(dt) {
    st.t += dt; st.hintT = Math.max(0, st.hintT - dt); st.floaters.forEach(f => { f.t += dt; });
    st.floaters = st.floaters.filter(f => f.t < 1.2);
    if (st.scene !== 'game' || st.mode === 'decor') return;
    const ch = st.chef;
    if (ch.state === 'cook') {
      ch.cookT += dt;
      if (ch.cookT >= G.COOK) { ch.state = 'idle'; ch.carry = true; say(T().done); goTo(CASHIER_STAND, 'serve'); }
      return;
    }
    if (!ch.path.length) { ch.state = 'idle'; return; }
    ch.state = 'walk';
    const nx = ch.path[0], dc = nx.c - ch.c, dr = nx.r - ch.r, dist = Math.hypot(dc, dr), step = G.WALK * dt;
    ch.face = Logic.facing(Math.sign(Math.round(dc * 100) / 100), Math.abs(dc) < 0.001 ? Math.sign(dr) : 0);
    if (dist <= step) { ch.c = nx.c; ch.r = nx.r; ch.path.shift(); if (!ch.path.length) { ch.state = 'idle'; onArrive(); } }
    else { ch.c += dc / dist * step; ch.r += dr / dist * step; }
  }

  // ---- rects of furniture on screen (hit testing) ----
  const rectOf = (o, w) => {
    const s = toScreen(o.c, o.r), im = A.props[o.spr || spec(o.type).spr], ww = w || o.w || spec(o.type).w, h = im.h * ww / im.w;
    return { x: s.x - ww / 2, y: s.y + ww * 0.25 - h, w: ww, h };
  };
  const inRect = (r, x, y) => x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h;

  // ---- input ----
  let hits = [];
  cv.addEventListener('pointerdown', (e) => {
    const b = cv.getBoundingClientRect(), x = (e.clientX - b.left) * W / b.width, y = (e.clientY - b.top) * H / b.height;
    for (let i = hits.length - 1; i >= 0; i--) { const h = hits[i]; if (x >= h.x && x <= h.x + h.w && y >= h.y && y <= h.y + h.h) return h.fn(); }
    if (st.scene === 'game') (st.mode === 'decor' ? tapDecor : tapWorld)(x, y);
  });
  function tapWorld(x, y) {
    const ch = st.chef;
    if (inRect(rectOf(FIXED[0]), x, y)) { if (ch.carry) return say(T().needServe); return void goTo(STOVE_STAND, 'cook'); }
    if (inRect(rectOf(FIXED[2]), x, y)) { if (!ch.carry) return say(T().needCook); return void goTo(CASHIER_STAND, 'serve'); }
    const cell = Logic.toCell(x, y, iso);
    if (Logic.inside(cell.c, cell.r, G.C, G.R)) goTo(cell, null);
  }
  function tapDecor(x, y) {
    const order = st.items.slice().sort((a, b) => (b.c + b.r) - (a.c + a.r));      // front-most first
    const hit = order.find(i => inRect(rectOf(i), x, y));
    if (hit) { st.sel = hit; return; }
    if (FIXED.some(o => inRect(rectOf(o), x, y))) return say(T().locked);
    const cell = Logic.toCell(x, y, iso);
    if (!st.sel) return say(T().decorHint);
    if (!Logic.inside(cell.c, cell.r, G.C, G.R)) return;
    if (!validCell(cell.c, cell.r, st.sel)) {
      const bl = blockedSet(st.sel); bl.add(cell.c + ',' + cell.r);
      const free = Logic.inside(cell.c, cell.r, G.C, G.R) && !inKitchen(cell.c, cell.r) && !blockedSet(st.sel).has(cell.c + ',' + cell.r);
      return say(free && !same(cell, STOVE_STAND) && !same(cell, CASHIER_STAND) && !same(cell, chefCell()) ? T().blocks : T().badCell);
    }
    st.sel.c = cell.c; st.sel.r = cell.r; saveGame();
  }
  function enterDecor() { st.mode = 'decor'; st.panel = true; st.sel = null; st.chef.path = []; st.chef.state = 'idle'; st.chef.pending = null; st.target = null; }
  function exitDecor() { st.mode = 'play'; st.panel = false; st.sel = null; saveGame(); }

  // ---- drawing helpers ----
  const font = (px) => { ctx.font = '900 ' + px + 'px ' + FONT; };
  const rr = (x, y, w, h, r) => { ctx.beginPath(); ctx.roundRect(x, y, w, h, r); };
  function text(s, x, y, px, fill, stroke, align) {
    font(px); ctx.textAlign = align || 'center'; ctx.textBaseline = 'middle'; ctx.lineJoin = 'round';
    if (stroke) { ctx.lineWidth = px * 0.24; ctx.strokeStyle = stroke; ctx.strokeText(s, x, y); }
    ctx.fillStyle = fill; ctx.fillText(s, x, y);
  }
  const OUT = '#1d2d4a';                                      // outline colour of the UI sheet text
  // draw a UI sprite at (x,y) with scale sc; register a hit when fn is given. returns its rect
  function ui(name, x, y, sc, fn, on = true) {
    const im = A.uiImg[name], w = im.width * sc, h = im.height * sc;
    ctx.save(); ctx.globalAlpha = on ? 1 : 0.5; ctx.drawImage(im, x, y, w, h); ctx.restore();
    if (fn && on) hits.push({ x, y, w, h, fn });
    return { x, y, w, h };
  }
  // bar built from <name>_empty / <name>_full, p in 0..1
  function uiBar(name, x, y, sc, p) {
    const m = A.ui[name + '_full'], e = A.uiImg[name + '_empty'], f = A.uiImg[name + '_full'], [, , x1] = m.bar, cut = m.dyn + (x1 - m.dyn) * Math.max(0, Math.min(1, p));
    ctx.drawImage(e, x, y, e.width * sc, e.height * sc);
    ctx.save(); ctx.beginPath(); ctx.rect(x, y, cut * sc + 1, f.height * sc + 2); ctx.clip(); ctx.drawImage(f, x, y, f.width * sc, f.height * sc); ctx.restore();
  }
  const langToggle = (x, y) => { const r = ui('gear', x, y, 0.5, () => { st.lang = st.lang === 'id' ? 'en' : 'id'; store.set('pr_lang', st.lang); });
    text(st.lang.toUpperCase(), r.x + r.w / 2, r.y + r.h + 9, 13, '#fff', OUT); };
  function labelBtn(name, label, x, y, sc, fn, on = true) {
    const r = ui(name, x, y, sc, fn, on), px = Math.round(21 * sc / 0.62 * 0.62 + 2);
    text(label, r.x + r.w / 2, r.y + r.h * 0.79, px, '#fff', OUT); return r;
  }

  // ---- outside: grass, road, trees ----
  function buildGrass() {
    const c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d');
    g.fillStyle = '#8FCB56'; g.fillRect(0, 0, W, H);
    for (let r = -14; r < 20; r++) for (let q = -14; q < 20; q++) {
      if ((q + r) % 2) continue;
      const s = toScreen(q, r); g.fillStyle = '#97D25C'; g.beginPath();
      g.moveTo(s.x, s.y - G.TH / 2); g.lineTo(s.x + G.TW / 2, s.y); g.lineTo(s.x, s.y + G.TH / 2); g.lineTo(s.x - G.TW / 2, s.y); g.closePath(); g.fill();
    }
    let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    g.strokeStyle = '#6FAE3E'; g.lineWidth = 2; g.lineCap = 'round';
    for (let i = 0; i < 70; i++) {   // grass tufts
      const x = rnd() * W, y = rnd() * H; g.beginPath(); g.moveTo(x - 4, y); g.lineTo(x - 6, y - 7); g.moveTo(x, y); g.lineTo(x, y - 9); g.moveTo(x + 4, y); g.lineTo(x + 6, y - 7); g.stroke();
    }
    A.bg = c;
  }
  const quad = (a, b, c, d, fill, stroke) => {
    ctx.beginPath(); [a, b, c, d].forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y))); ctx.closePath();
    if (fill) { ctx.fillStyle = fill; ctx.fill(); } if (stroke) { ctx.lineWidth = 2; ctx.strokeStyle = stroke; ctx.stroke(); }
  };
  const P = (c, r) => toScreen(c, r);                         // continuous grid position (cell edges are at +-0.5)
  function drawRoad() {                                       // runs along the left wall (the guest entrance side)
    const r0 = -12, r1 = 16;
    quad(P(-0.5, r0), P(-1.5, r0), P(-1.5, r1), P(-0.5, r1), '#D8D1C2', null);                    // sidewalk
    quad(P(-1.5, r0), P(-1.62, r0), P(-1.62, r1), P(-1.5, r1), '#A89F8C', null);                  // curb
    quad(P(-1.6, r0), P(-5.6, r0), P(-5.6, r1), P(-1.6, r1), '#5D6571', null);                    // asphalt
    quad(P(-5.6, r0), P(-5.72, r0), P(-5.72, r1), P(-5.6, r1), '#A89F8C', null);
    for (const cc of [-1.9, -5.3]) quad(P(cc, r0), P(cc - 0.08, r0), P(cc - 0.08, r1), P(cc, r1), '#EDEDED', null);   // edge lines
    for (let r = r0; r < r1; r += 1.6) quad(P(-3.64, r), P(-3.56, r), P(-3.56, r + 0.9), P(-3.64, r + 0.9), '#F2C94C', null);   // centre dashes
    for (let k = 0; k < 6; k++) { const c = -1.9 - 0.3 - k * 0.6; quad(P(c, 2.5), P(c - 0.35, 2.5), P(c - 0.35, 4.5), P(c, 4.5), 'rgba(255,255,255,.9)', null); } // zebra crossing at the door
  }
  function tree(x, y, s) {                                    // cartoon tree, base at (x,y)
    ctx.save(); ctx.translate(x, y); ctx.scale(s, s); ctx.lineWidth = 3; ctx.strokeStyle = K.ink; ctx.lineJoin = 'round';
    ctx.fillStyle = 'rgba(43,29,20,.18)'; ctx.beginPath(); ctx.ellipse(0, 2, 26, 9, 0, 0, 7); ctx.fill();
    ctx.fillStyle = '#8A5A33'; rr(-6, -34, 12, 36, 4); ctx.fill(); ctx.stroke();
    [[-16, -46, 19, '#3E9A38'], [16, -46, 19, '#3E9A38'], [0, -66, 22, '#4DAE42'], [0, -42, 22, '#4DAE42']].forEach(([cx, cy, r, f]) => {
      ctx.fillStyle = f; ctx.beginPath(); ctx.arc(cx, cy, r, 0, 7); ctx.fill(); ctx.stroke(); });
    ctx.fillStyle = 'rgba(255,255,255,.22)'; ctx.beginPath(); ctx.arc(-6, -72, 8, 0, 7); ctx.fill();
    ctx.restore();
  }
  function bush(x, y, s) {
    ctx.save(); ctx.translate(x, y); ctx.scale(s, s); ctx.lineWidth = 3; ctx.strokeStyle = K.ink;
    [[-11, -9, 11], [11, -9, 11], [0, -15, 13]].forEach(([cx, cy, r]) => { ctx.fillStyle = '#4DAE42'; ctx.beginPath(); ctx.arc(cx, cy, r, 0, 7); ctx.fill(); ctx.stroke(); });
    ctx.restore();
  }
  const sceneryBack = () => { [[330, 205, 0.75], [420, 238, 0.8], [250, 190, 0.6]].forEach(([x, y, s]) => tree(x, y, s)); bush(448, 180, 1); bush(40, 120, 1); };
  const sceneryFront = () => { tree(48, 572, 1.05); bush(104, 566, 1); tree(432, 560, 1.1); bush(376, 576, 0.9); bush(462, 586, 0.8); };

  // ---- room ----
  function drawFloor() {
    for (let r = 0; r < G.R; r++) for (let c = 0; c < G.C; c++) {
      const s = toScreen(c, r), im = A.img[inKitchen(c, r) ? 'floor_ceramic' : 'floor_checker'];
      const w = G.TW * 1.045 + 0.5, h = w * im.height / im.width;           // tiles are cut slightly inside their outline, so grow them to meet
      ctx.drawImage(im, s.x - w / 2, s.y - h / 2, w, h);
    }
    const L = P(-0.5, G.R - 0.5), B = P(G.C - 0.5, G.R - 0.5), Rg = P(G.C - 0.5, -0.5), d = { x: 0, y: G.SLAB };
    const sh = (p) => ({ x: p.x + d.x, y: p.y + d.y });
    quad(L, B, sh(B), sh(L), '#8A6A4F', K.ink); quad(B, Rg, sh(Rg), sh(B), '#6B4F3A', K.ink);       // floor slab, front edges
  }
  // one wall piece from a flattened strip; first/last decide whether end cap / outline are kept so pieces join with no gap
  function wallPiece(name, side, first, last, a, dx, dy) {
    const m = A.props[name + '_' + side], im = A.img[name + '_' + side], [cl, cr] = m.cap;
    const sx0 = first ? 0 : cl, sx1 = m.w - (last ? 0 : cr), sw = sx1 - sx0, k = dx / sw, d = G.WALL_H / m.h;
    ctx.save(); ctx.transform(k, dy / sw, 0, d, a.x - k * sx0, a.y - G.WALL_H - (dy / sw) * sx0);
    ctx.drawImage(im, sx0, 0, Math.min(sw + (last ? 0 : 1), m.w - sx0), m.h, sx0, 0, Math.min(sw + (last ? 0 : 1), m.w - sx0), m.h); ctx.restore();
  }
  const vtx = (c, r, v) => { const s = toScreen(c, r); return v === 'L' ? { x: s.x - G.TW / 2, y: s.y } : v === 'T' ? { x: s.x, y: s.y - G.TH / 2 } : { x: s.x + G.TW / 2, y: s.y }; };
  function leftRun(c, segs) {                                 // screen order = larger r first
    const o = segs.slice().sort((a, b) => b.s - a.s);
    o.forEach((sg, i) => wallPiece(sg.spr, 'l', i === 0, i === o.length - 1, vtx(c, sg.s + sg.n - 1, 'L'), sg.n * G.TW / 2, -sg.n * G.TH / 2));
  }
  function backRun(segs) {
    segs.forEach((sg, i) => wallPiece(sg.spr, 'r', i === 0, i === segs.length - 1, vtx(sg.s, 0, 'T'), sg.n * G.TW / 2, sg.n * G.TH / 2));
  }
  // closed entrance door seated on the base line of the left wall, centred on the boundary of rows 3 and 4
  function drawDoor() {
    const m = A.props.door_closed, sc = G.DOOR_H / m.h, a = vtx(0, 4, 'L'), b = vtx(0, 3, 'T'), mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2;
    ctx.drawImage(A.img.door_closed, mx - m.foot[0] * sc, my - m.foot[1] * sc, m.w * sc, m.h * sc);
  }
  function drawProp(o, spr, flip) {
    const s = toScreen(o.c, o.r), im = A.img[spr || o.spr], w = o.w, h = im.height * w / im.width;
    ctx.save(); ctx.translate(s.x, s.y + w * 0.25); if (flip) ctx.scale(-1, 1); ctx.drawImage(im, -w / 2, -h, w, h); ctx.restore();
  }
  function drawChef(ch) {
    const s = toScreen(ch.c, ch.r), f = ch.face;
    const key = ch.state === 'cook' ? 'cook' : ch.state === 'walk' ? (ch.carry ? 'carry' : f.back ? 'walk_back' : 'walk_front') : ch.carry ? 'carry' : 'idle';
    ctx.fillStyle = 'rgba(43,29,20,.22)'; ctx.beginPath(); ctx.ellipse(s.x, s.y + 5, 24, 9, 0, 0, 7); ctx.fill();
    drawChefFrame(st.gender + '_' + key, s.x, s.y + 8, G.CHEF, f.flip, st.t);
  }
  const diamondAt = (c, r, k, fill, stroke, lw) => {
    const s = toScreen(c, r), hw = G.TW / 2 * k, hh = G.TH / 2 * k;
    ctx.beginPath(); ctx.moveTo(s.x, s.y - hh); ctx.lineTo(s.x + hw, s.y); ctx.lineTo(s.x, s.y + hh); ctx.lineTo(s.x - hw, s.y); ctx.closePath();
    if (fill) { ctx.fillStyle = fill; ctx.fill(); } if (stroke) { ctx.lineWidth = lw || 3; ctx.strokeStyle = stroke; ctx.stroke(); }
  };

  function drawRoom() {
    ctx.drawImage(A.bg, 0, 0, W, H);
    drawRoad(); sceneryBack();
    drawFloor();
    leftRun(0, WALLS.left); drawDoor(); backRun(WALLS.back);
    if (st.mode === 'decor' && st.sel) {                       // valid destinations
      for (let r = 0; r < G.R; r++) for (let c = 0; c < G.C; c++) if (validCell(c, r, st.sel)) diamondAt(c, r, 0.86, 'rgba(120,230,120,.35)', null);
      diamondAt(st.sel.c, st.sel.r, 0.95, null, K.gold, 4);
    }
    if (st.target && st.mode === 'play') diamondAt(st.target.c, st.target.r, 0.7, null, K.gold, 3);
    const ch = st.chef, cooking = ch.state === 'cook';
    const items = FIXED.map(o => ({ c: o.c, d: o.c + o.r, fn: () => drawProp(o, o.id === 'stove' && cooking ? 'stove_pot' : null) }))
      .concat(st.items.map(i => { const sp = spec(i.type); return { c: i.c, d: i.c + i.r, fn: () => drawProp({ c: i.c, r: i.r, spr: sp.spr, w: sp.w }, null, i.flip) }; }))
      .concat([{ c: ch.c, d: ch.c + ch.r + 0.02, fn: () => drawChef(ch) }]).sort((a, b) => a.d - b.d);
    items.filter(i => i.c < KIT.c0 - 0.5).forEach(i => i.fn());   // dining side, behind the partition
    leftRun(KIT.c0, WALLS.part);
    items.filter(i => i.c >= KIT.c0 - 0.5).forEach(i => i.fn());
    sceneryFront();
    if (cooking) {                                              // cooking bar above the chef
      const s = toScreen(ch.c, ch.r), sc = 0.3, w = A.uiImg.cooking_full.width * sc, x = s.x - w / 2, y = s.y - 150;
      uiBar('cooking', x, y, sc, ch.cookT / G.COOK); text(T().cooking, x + w * 0.53, y + 131 * sc * 0.22 + 2, 11, K.ink);
    }
    st.floaters.forEach(f => { ctx.globalAlpha = 1 - f.t / 1.2; text(f.text, f.x, f.y - f.t * 40, 28, K.gold, K.ink); ctx.globalAlpha = 1; });
  }

  // ---- HUD, bottom bar, decor panels ----
  function drawHud() {
    const sc1 = 0.5, sc2 = 0.44, sc3 = 0.42;
    const star = A.uiImg.star_exp_full; ui('star_exp_empty', 6, 8, 0); uiBar('star_exp', 6, 8, sc1, st.exp / (st.level * 50));
    text(String(st.level), 6 + star.width * sc1 * 0.15, 8 + star.height * sc1 * 0.5, 26, '#fff', OUT);
    const x2 = 6 + star.width * sc1 + 4, r2 = ui('coin_pill', x2, 12, sc2, null);
    text(String(st.coins), r2.x + r2.w * 0.765, r2.y + r2.h * 0.5, 19, '#fff', '#3b2514', 'right');
    const x3 = r2.x + r2.w + 4, r3 = ui('gem_pill', x3, 11, sc3, null);
    text('0', r3.x + r3.w * 0.77, r3.y + r3.h * 0.5, 19, '#fff', '#3b2514', 'right');
    langToggle(W - 52, 66);
  }
  function drawBottom() {
    ctx.fillStyle = '#A06A3C'; ctx.fillRect(0, 640, W, H - 640); ctx.fillStyle = '#7A4A25'; ctx.fillRect(0, 640, W, 8);
    const names = ['btn_shop', 'btn_restaurant', 'btn_stats', 'btn_cook'], sc = 0.62, bw = A.uiImg.btn_shop.width * sc;
    names.forEach((n, i) => labelBtn(n, T().menu[i], 14 + i * (bw + 8), 572, sc, i === 0 ? () => { if (st.mode === 'play') enterDecor(); } : () => say(T().soon), st.mode === 'play' || i === 0));
    rr(10, 670, W - 20, 174, 18); ctx.fillStyle = K.paper; ctx.fill(); ctx.lineWidth = 4; ctx.strokeStyle = K.ink; ctx.stroke();
    text(T().staff, W / 2, 690, 20, K.ink);
    rr(24, 706, 110, 126, 12); ctx.fillStyle = '#F2E4CB'; ctx.fill(); ctx.lineWidth = 3; ctx.stroke();
    ctx.save(); rr(30, 712, 98, 76, 8); ctx.clip(); ctx.fillStyle = '#D9E8EE'; ctx.fillRect(30, 712, 98, 76);
    drawChefFrame(st.gender + '_idle', 79, 814, 0.24, false, st.t); ctx.restore();
    text(T().chef, 79, 800, 14, K.ink);
    uiBar('energy', 30, 806, 0.38, 1);
    const ch = st.chef, msg = st.hintT > 0 ? st.hint : ch.state === 'cook' ? T().cooking : ch.carry ? T().serve : T().hint;
    text(msg, 300, 745, 18, K.ink);
  }
  function drawDecorBar() {                                    // replaces the staff panel while editing
    ctx.fillStyle = '#A06A3C'; ctx.fillRect(0, 640, W, H - 640); ctx.fillStyle = '#7A4A25'; ctx.fillRect(0, 640, W, 8);
    rr(10, 664, W - 20, 180, 18); ctx.fillStyle = K.paper; ctx.fill(); ctx.lineWidth = 4; ctx.strokeStyle = K.ink; ctx.stroke();
    const msg = st.hintT > 0 ? st.hint : T().decorHint; text(msg, W / 2, 692, 17, K.ink);
    const it = st.sel, sp = it && spec(it.type), btn = (x, label, color, fn, on = true) => {
      ctx.save(); ctx.globalAlpha = on ? 1 : 0.4; rr(x, 716, 104, 52, 14); ctx.fillStyle = color; ctx.fill(); ctx.lineWidth = 4; ctx.strokeStyle = K.ink; ctx.stroke(); ctx.restore();
      text(label, x + 52, 743, 17, '#fff', K.ink); if (on) hits.push({ x, y: 716, w: 104, h: 52, fn });
    };
    btn(22, T().rotate, K.blue, () => { it.flip = !it.flip; saveGame(); }, !!it);
    btn(136, T().sell + (sp ? ' +' + Math.floor(sp.price / 2) : ''), K.red, sellSel, !!it);
    btn(250, T().catalog, '#B83FCF', () => { st.panel = true; });
    const r = ui('btn_check', 374, 704, 0.9, exitDecor); text(T().done2, r.x + r.w / 2, r.y + r.h + 14, 15, K.ink);
    text(String(st.coins), W / 2, 806, 22, K.ink); ctx.fillStyle = K.gold; ctx.beginPath(); ctx.arc(W / 2 - 40, 806, 12, 0, 7); ctx.fill(); ctx.lineWidth = 3; ctx.strokeStyle = K.ink; ctx.stroke();
  }
  function drawCatalog() {                                     // modal built on the sheet's Menu panel
    ctx.fillStyle = 'rgba(13,18,26,.55)'; ctx.fillRect(0, 0, W, H);
    hits.push({ x: 0, y: 0, w: W, h: H, fn: () => { st.panel = false; } });                          // tap outside closes
    const m = A.ui.panel_menu, sc = 1.38, pw = m.w * sc, ph = m.h * sc, px = (W - pw) / 2, py = 120;
    hits.push({ x: px, y: py, w: pw, h: ph, fn: () => { } });                                         // swallow taps on the panel body
    ui('panel_menu', px, py, sc);
    const [bx, by, br] = m.xbtn; hits.push({ x: px + (bx - br) * sc, y: py + (by - br) * sc, w: br * 2 * sc, h: br * 2 * sc, fn: () => { st.panel = false; } });
    const gx = px + 22, gy = py + 70, cw = (pw - 44 - 3 * 8) / 4, chh = 118;
    CATALOG.forEach((it, i) => {
      const x = gx + (i % 4) * (cw + 8), y = gy + Math.floor(i / 4) * (chh + 8), can = st.coins >= it.price;
      rr(x, y, cw, chh, 10); ctx.fillStyle = can ? '#FFF6E2' : '#E5D9C4'; ctx.fill(); ctx.lineWidth = 3; ctx.strokeStyle = '#8A5A33'; ctx.stroke();
      const im = A.img[it.spr], k = Math.min((cw - 14) / im.width, 52 / im.height); ctx.drawImage(im, x + (cw - im.width * k) / 2, y + 8 + (52 - im.height * k) / 2, im.width * k, im.height * k);
      text(it.name[st.lang], x + cw / 2, y + 74, 13, K.ink);
      ctx.fillStyle = K.gold; ctx.beginPath(); ctx.arc(x + cw / 2 - 22, y + 98, 8, 0, 7); ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = K.ink; ctx.stroke();
      text(String(it.price), x + cw / 2 + 12, y + 99, 15, can ? K.ink : K.red, null, 'center');
      hits.push({ x, y, w: cw, h: chh, fn: () => buy(it.type) });
    });
    text(String(st.coins), W / 2 + 8, py + ph + 24, 24, '#fff', K.ink); ctx.fillStyle = K.gold; ctx.beginPath(); ctx.arc(W / 2 - 28, py + ph + 24, 13, 0, 7); ctx.fill(); ctx.lineWidth = 3; ctx.strokeStyle = K.ink; ctx.stroke();
  }

  function drawStart() {
    ctx.drawImage(A.bg, 0, 0, W, H);
    langToggle(W - 56, 14);
    text('Pocket', W / 2, 118, 64, K.gold, K.ink); text('Restaurant', W / 2, 184, 64, K.gold, K.ink);
    text(T().choose, W / 2, 262, 26, K.ink, '#ffffffaa');
    [['male', 24], ['female', 252]].forEach(([g, x]) => {
      const sel = st.gender === g, y = 300, w = 204, h = 330;
      rr(x, y, w, h, 24); ctx.fillStyle = K.paper; ctx.fill(); ctx.lineWidth = sel ? 8 : 4; ctx.strokeStyle = sel ? K.mint : K.ink; ctx.stroke();
      drawChefFrame(g + '_idle', x + w / 2, y + 255, 0.56, false, st.t);
      text(T()[g], x + w / 2, y + h - 26, 26, sel ? K.mint : K.ink);
      hits.push({ x, y, w, h, fn: () => { st.gender = g; } });
    });
    const sc = 1.3, bw = A.uiImg.btn_play.width * sc;
    const r = ui('btn_play', (W - bw) / 2, 652, sc, startGame, !!st.gender);
    text(T().start, r.x + r.w / 2, r.y + r.h * 0.5, 34, '#fff', OUT);
  }
  function startGame() {
    store.set('pr_gender', st.gender); loadGame(); st.chef = newChef(); st.target = null; st.mode = 'play'; st.panel = false; st.sel = null; st.scene = 'game';
  }
  window.PR_GAME = {                                          // test hooks
    state: () => ({ scene: st.scene, mode: st.mode, panel: st.panel, coins: st.coins, level: st.level, exp: st.exp, items: st.items.map(i => ({ type: i.type, c: i.c, r: i.r, flip: i.flip })),
      chef: st.chef && { c: +st.chef.c.toFixed(2), r: +st.chef.r.toFixed(2), state: st.chef.state, carry: st.chef.carry } }),
    buy, validCell: (c, r) => validCell(c, r, st.sel), select: (n) => { st.sel = st.items[n] || null; }
  };

  let last = 0;
  function frame(ts) {
    const dt = Math.min(0.05, (ts - last) / 1000 || 0); last = ts; update(dt); hits = [];
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.imageSmoothingQuality = 'high';
    if (st.scene === 'start') drawStart();
    else {
      drawRoom(); if (st.mode === 'decor') drawDecorBar(); else drawBottom();
      drawHud(); if (st.mode === 'decor') { labelBtn('btn_shop', T().menu[0], 14, 572, 0.62, null); }
      if (st.panel) drawCatalog();
    }
    requestAnimationFrame(frame);
  }
  load().then(() => {
    buildGrass(); const g = store.get('pr_gender', ''); if (g === 'male' || g === 'female') st.gender = g;
    requestAnimationFrame(frame);
  }).catch((e) => {
    ctx.fillStyle = K.paper; ctx.fillRect(0, 0, W, H); font(18); ctx.textAlign = 'center'; ctx.fillStyle = K.red;
    ctx.fillText('Asset gagal dimuat / assets failed to load', W / 2, 400); ctx.fillStyle = K.ink; font(14);
    ctx.fillText(e.message, W / 2, 430); ctx.fillText('Jalankan lewat server lokal / run via local server', W / 2, 470);
  });
})();
