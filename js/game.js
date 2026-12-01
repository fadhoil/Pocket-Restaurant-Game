(() => {
  const C = CONFIG, K = C.COLORS, ANIM_DIR = 'assets/processed/';
  const cv = document.getElementById('game'), ctx = cv.getContext('2d');
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  cv.width = C.W * dpr; cv.height = C.H * dpr;

  // ---- persisted choices (storage can be unavailable) ----
  const store = {
    get(k, d) { try { return localStorage.getItem(k) || d; } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem(k, v); } catch (e) { /* ignore */ } }
  };
  const st = {
    scene: 'start', lang: store.get('pr_lang', 'id'), gender: null, coins: 0,
    chef: null, chefs: [], locks: { stove: null, counter: null }, nextId: 1,
    floaters: [], hint: '', hintT: 0, target: null, t: 0
  };
  const T = () => TEXT[st.lang];

  // ---- assets ----
  const sprites = { meta: null, img: {} };
  async function load() {
    sprites.meta = await (await fetch(ANIM_DIR + 'chef_sprites.json')).json();
    await Promise.all(Object.entries(sprites.meta.sheets).map(([k, s]) => new Promise((ok, no) => {
      const im = new Image(); im.onload = ok; im.onerror = () => no(new Error('missing ' + s.file));
      im.src = ANIM_DIR + s.file; sprites.img[k] = im;
    })));
  }
  // draw frame of animation `key` with feet at (x, y)
  function drawChef(key, x, y, scale, flip, time) {
    const s = sprites.meta.sheets[key], [cw, ch] = sprites.meta.cell;
    const f = Math.floor(time * s.fps) % sprites.meta.frames, w = cw * scale, h = ch * scale;
    ctx.save(); ctx.translate(x, y); if (flip) ctx.scale(-1, 1);
    ctx.drawImage(sprites.img[key], f * cw, 0, cw, ch, -w / 2, -h + 6 * scale, w, h);
    ctx.restore();
  }
  const anim = (ch, name) => ch.gender + '_' + name;

  // ---- level layout ----
  const stoveStand = { c: C.STOVE.c - 1, r: C.STOVE.r }, counterStand = { c: C.COUNTER.c - 1, r: C.COUNTER.r };
  const blocked = new Set([C.STOVE.c + ',' + C.STOVE.r, C.COUNTER.c + ',' + C.COUNTER.r]);
  const same = (a, b) => a.c === b.c && a.r === b.r;
  const rand = (lo, hi) => lo + Math.random() * (hi - lo);

  function newChef(gender, isPlayer, cell) {
    return { id: st.nextId++, gender, isPlayer, c: cell.c, r: cell.r, path: [], pending: null, state: 'idle',
      carry: false, cookT: 0, face: Logic.facing(1, 0), wait: rand(...C.NPC_WAIT) };
  }
  function freeCell() {
    for (let i = 0; i < 50; i++) {
      const cell = { c: Math.floor(Math.random() * C.GRID), r: Math.floor(Math.random() * C.GRID) };
      if (!blocked.has(cell.c + ',' + cell.r)) return cell;
    }
    return C.START_CELL;
  }
  function releaseLocks(ch) { for (const k in st.locks) if (st.locks[k] === ch.id) st.locks[k] = null; }
  function say(msg) { st.hint = msg; st.hintT = 2.2; }
  // path to `cell`; `pending` ('cook' | 'serve') takes the stove / counter lock first. Returns false if unreachable.
  function goTo(ch, cell, pending) {
    let start = { c: Math.round(ch.c), r: Math.round(ch.r) }, head = [];
    if (ch.path.length) { head = [ch.path[0]]; start = ch.path[0]; }   // finish the step in progress
    const p = Logic.findPath(start, cell, C.GRID, blocked);
    if (!p) return false;
    if (ch.state === 'cook') { ch.state = 'idle'; ch.cookT = 0; }
    releaseLocks(ch);
    if (pending === 'cook') st.locks.stove = ch.id;
    if (pending === 'serve') st.locks.counter = ch.id;
    ch.path = head.concat(p); ch.pending = pending || null;
    if (ch.isPlayer) st.target = cell;
    return true;
  }
  function onArrive(ch) {
    if (ch.isPlayer) st.target = null;
    if (ch.pending === 'cook') { ch.state = 'cook'; ch.cookT = 0; ch.face = Logic.facing(1, 0); }
    else if (ch.pending === 'serve') {
      ch.carry = false; ch.face = Logic.facing(1, 0); releaseLocks(ch);
      if (ch.isPlayer) st.coins += C.REWARD_COINS;
      const s = Logic.toScreen(C.COUNTER.c, C.COUNTER.r, C);
      st.floaters.push({ x: s.x, y: s.y - 60, t: 0, text: ch.isPlayer ? '+' + C.REWARD_COINS : '+' });
    }
    ch.pending = null;
  }
  function npcThink(ch) {
    const act = Logic.pickAction(Math.random(), { carrying: ch.carry, counterFree: !st.locks.counter, stoveFree: !st.locks.stove });
    if (act === 'serve') goTo(ch, counterStand, 'serve');
    else if (act === 'cook') goTo(ch, stoveStand, 'cook');
    else if (act === 'wander') goTo(ch, freeCell(), null);
    ch.wait = rand(...C.NPC_WAIT);   // used again once this action ends
  }

  // ---- test helpers (also exposed as window.PR_TEST) ----
  function spawnChef(gender) {
    if (st.scene !== 'game') return null;
    if (st.chefs.length - 1 >= C.MAX_NPC) return null;
    const ch = newChef(gender || (Math.random() < 0.5 ? 'male' : 'female'), false, freeCell());
    st.chefs.push(ch); return ch.id;
  }
  function removeChef() {
    for (let i = st.chefs.length - 1; i > 0; i--) { releaseLocks(st.chefs[i]); st.chefs.splice(i, 1); return true; }
    return false;
  }
  window.PR_TEST = {
    spawnChef, removeChef,
    clearNpcs() { while (removeChef()); },
    npcCount: () => Math.max(0, st.chefs.length - 1),
    state: () => ({ scene: st.scene, locks: { ...st.locks }, chefs: st.chefs.map(c => ({ id: c.id, gender: c.gender, state: c.state, carry: c.carry, cell: [+c.c.toFixed(2), +c.r.toFixed(2)] })) })
  };

  // ---- input ----
  let hits = [];
  function pointer(e) {
    const b = cv.getBoundingClientRect();
    const x = (e.clientX - b.left) * C.W / b.width, y = (e.clientY - b.top) * C.H / b.height;
    for (const h of hits) if (x >= h.x && x <= h.x + h.w && y >= h.y && y <= h.y + h.h) { h.fn(); return; }
    if (st.scene === 'game') tapWorld(x, y);
  }
  cv.addEventListener('pointerdown', pointer);

  function tapWorld(x, y) {
    const cell = Logic.toCell(x, y, C), ch = st.chef;
    if (!Logic.inside(cell.c, cell.r, C.GRID)) return;
    if (same(cell, C.STOVE)) {
      if (ch.carry) return say(T().needServe);
      if (st.locks.stove && st.locks.stove !== ch.id) return say(T().busy);
      goTo(ch, stoveStand, 'cook');
    } else if (same(cell, C.COUNTER)) {
      if (!ch.carry) return say(T().needCook);
      if (st.locks.counter && st.locks.counter !== ch.id) return say(T().busy);
      goTo(ch, counterStand, 'serve');
    } else goTo(ch, cell, null);
  }

  // ---- update ----
  function updateChef(ch, dt) {
    if (ch.state === 'cook') {
      ch.cookT += dt;
      if (ch.cookT >= C.COOK_SECONDS) {
        ch.state = 'idle'; ch.carry = true; releaseLocks(ch);
        if (ch.isPlayer) say(T().done);
        if (!st.locks.counter) goTo(ch, counterStand, 'serve');
        else if (ch.isPlayer) say(T().busy);
      }
      return;
    }
    if (!ch.path.length) {
      ch.state = 'idle';
      if (!ch.isPlayer && !ch.pending && (ch.wait -= dt) <= 0) npcThink(ch);
      return;
    }
    ch.state = 'walk';
    const nx = ch.path[0], dc = nx.c - ch.c, dr = nx.r - ch.r, dist = Math.hypot(dc, dr), step = C.WALK_SPEED * dt;
    ch.face = Logic.facing(Math.sign(Math.round(dc * 100) / 100), Math.abs(dc) < 0.001 ? Math.sign(dr) : 0);
    if (dist <= step) { ch.c = nx.c; ch.r = nx.r; ch.path.shift(); if (!ch.path.length) { ch.state = 'idle'; onArrive(ch); } }
    else { ch.c += dc / dist * step; ch.r += dr / dist * step; }
  }
  function update(dt) {
    st.t += dt; st.hintT = Math.max(0, st.hintT - dt);
    st.floaters.forEach(f => { f.t += dt; });
    st.floaters = st.floaters.filter(f => f.t < 1.2);
    if (st.scene === 'game') st.chefs.forEach(ch => updateChef(ch, dt));
  }

  // ---- drawing helpers ----
  function font(px, w) { ctx.font = (w || 900) + ' ' + px + 'px ' + C.FONT; }
  function rr(x, y, w, h, r) { ctx.beginPath(); ctx.roundRect(x, y, w, h, r); }
  function text(s, x, y, px, fill, stroke, align) {
    font(px); ctx.textAlign = align || 'center'; ctx.textBaseline = 'middle'; ctx.lineJoin = 'round';
    if (stroke) { ctx.lineWidth = px * 0.22; ctx.strokeStyle = stroke; ctx.strokeText(s, x, y); }
    ctx.fillStyle = fill; ctx.fillText(s, x, y);
  }
  function button(x, y, w, h, label, color, fn, on = true) {
    ctx.save(); ctx.globalAlpha = on ? 1 : 0.45;
    const g = ctx.createLinearGradient(0, y, 0, y + h); g.addColorStop(0, '#ffffff55'); g.addColorStop(0.5, '#ffffff00');
    rr(x, y, w, h, h / 2.4); ctx.fillStyle = color; ctx.fill(); ctx.fillStyle = g; ctx.fill();
    ctx.lineWidth = 4; ctx.strokeStyle = K.ink; ctx.stroke(); ctx.restore();
    text(label, x + w / 2, y + h / 2 + 1, h * 0.42, '#fff', K.ink);
    if (on) hits.push({ x, y, w, h, fn });
  }
  function langToggle() {
    button(C.W - 92, 16, 76, 40, st.lang.toUpperCase(), K.blue, () => {
      st.lang = st.lang === 'id' ? 'en' : 'id'; store.set('pr_lang', st.lang);
    });
  }
  function diamond(cx, cy, w, h) {
    ctx.beginPath(); ctx.moveTo(cx, cy - h / 2); ctx.lineTo(cx + w / 2, cy); ctx.lineTo(cx, cy + h / 2); ctx.lineTo(cx - w / 2, cy); ctx.closePath();
  }
  function shade(hex, f) {
    const n = parseInt(hex.slice(1), 16), c = i => Math.max(0, Math.min(255, Math.round(((n >> i) & 255) * f)));
    return 'rgb(' + c(16) + ',' + c(8) + ',' + c(0) + ')';
  }
  // placeholder furniture: iso box. Replace with real sprites when available.
  function box(c, r, h, color, label) {
    const s = Logic.toScreen(c, r, C), hw = C.TW / 2, hh = C.TH / 2;
    ctx.lineWidth = 3; ctx.strokeStyle = K.ink; ctx.lineJoin = 'round';
    ctx.fillStyle = shade(color, 0.78); ctx.beginPath();
    ctx.moveTo(s.x - hw, s.y - h); ctx.lineTo(s.x, s.y + hh - h); ctx.lineTo(s.x, s.y + hh); ctx.lineTo(s.x - hw, s.y); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = shade(color, 0.58); ctx.beginPath();
    ctx.moveTo(s.x + hw, s.y - h); ctx.lineTo(s.x, s.y + hh - h); ctx.lineTo(s.x, s.y + hh); ctx.lineTo(s.x + hw, s.y); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = color; diamond(s.x, s.y - h, C.TW, C.TH); ctx.fill(); ctx.stroke();
    text(label, s.x, s.y - h, 11, '#fff', K.ink);
  }

  // ---- scenes ----
  function drawStart() {
    const g = ctx.createLinearGradient(0, 0, 0, C.H); g.addColorStop(0, '#FFF1D6'); g.addColorStop(1, '#F6D9A8');
    ctx.fillStyle = g; ctx.fillRect(0, 0, C.W, C.H);
    // checker strip, same floor language as the dining room
    for (let i = 0; i < 12; i++) for (let j = 0; j < 2; j++) {
      ctx.fillStyle = (i + j) % 2 ? K.dark : K.cream; ctx.fillRect(i * 40, C.H - 80 + j * 40, 40, 40);
    }
    langToggle();
    text(T().title.split(' ')[0], C.W / 2, 118, 64, K.gold, K.ink);
    text(T().title.split(' ')[1], C.W / 2, 184, 64, K.gold, K.ink);
    text(T().choose, C.W / 2, 262, 26, K.ink);
    [['male', 24], ['female', 252]].forEach(([g, x]) => {
      const sel = st.gender === g, y = 300, w = 204, h = 330;
      rr(x, y, w, h, 24); ctx.fillStyle = K.paper; ctx.fill();
      ctx.lineWidth = sel ? 8 : 4; ctx.strokeStyle = sel ? K.mint : K.ink; ctx.stroke();
      drawChef(g + '_idle', x + w / 2, y + 255, 0.56, false, st.t);
      text(T()[g], x + w / 2, y + h - 26, 26, sel ? K.mint : K.ink);
      hits.push({ x, y, w, h, fn: () => { st.gender = g; } });
    });
    button(90, 668, 300, 76, T().start, K.mint, startGame, !!st.gender);
  }

  function startGame() {
    store.set('pr_gender', st.gender); st.coins = 0; st.target = null; st.locks = { stove: null, counter: null };
    st.chef = newChef(st.gender, true, C.START_CELL); st.chefs = [st.chef]; st.scene = 'game';
    const n = parseInt(new URLSearchParams(location.search).get('npc'), 10);   // ?npc=3 spawns 3 NPC chefs for testing
    for (let i = 0; i < (n || 0); i++) spawnChef();
  }

  function drawGame() {
    ctx.fillStyle = '#CFE3B6'; ctx.fillRect(0, 0, C.W, C.H);     // grass outside, as in the mockup
    // floor
    for (let r = 0; r < C.GRID; r++) for (let c = 0; c < C.GRID; c++) {
      const s = Logic.toScreen(c, r, C);
      ctx.fillStyle = r >= C.KITCHEN_FROM_ROW ? K.kitchen : ((c + r) % 2 ? K.dark : K.cream);
      diamond(s.x, s.y, C.TW, C.TH); ctx.fill(); ctx.lineWidth = 1; ctx.strokeStyle = 'rgba(43,29,20,.25)'; ctx.stroke();
    }
    if (st.target) {
      const s = Logic.toScreen(st.target.c, st.target.r, C);
      ctx.strokeStyle = K.gold; ctx.lineWidth = 3; diamond(s.x, s.y, C.TW * 0.8, C.TH * 0.8); ctx.stroke();
    }
    // depth-sorted objects + chef
    const ch = st.chef, items = [
      { d: C.STOVE.c + C.STOVE.r + 0.5, fn: () => box(C.STOVE.c, C.STOVE.r, 26, '#8A94A6', T().stove) },
      { d: C.COUNTER.c + C.COUNTER.r + 0.5, fn: () => box(C.COUNTER.c, C.COUNTER.r, 30, '#A9743F', T().counter) }
    ].concat(st.chefs.map(c => ({ d: c.c + c.r + 0.01 + c.id * 1e-4, fn: () => drawChefInWorld(c) }))).sort((a, b) => a.d - b.d);
    items.forEach(i => i.fn());
    st.chefs.filter(c => c.state === 'cook').forEach(c => {   // progress bars on top of everything
      const s = Logic.toScreen(c.c, c.r, C), p = c.cookT / C.COOK_SECONDS, bw = 64;
      rr(s.x - bw / 2, s.y - 128, bw, 12, 6); ctx.fillStyle = K.paper; ctx.fill(); ctx.lineWidth = 3; ctx.strokeStyle = K.ink; ctx.stroke();
      rr(s.x - bw / 2 + 2, s.y - 126, (bw - 4) * p, 8, 4); ctx.fillStyle = K.red; ctx.fill();
    });
    st.floaters.forEach(f => { ctx.globalAlpha = 1 - f.t / 1.2; text(f.text, f.x, f.y - f.t * 40, 28, K.gold, K.ink); ctx.globalAlpha = 1; });
    // HUD
    rr(16, 16, 150, 44, 22); ctx.fillStyle = 'rgba(13,18,26,.7)'; ctx.fill();
    ctx.beginPath(); ctx.arc(40, 38, 15, 0, 7); ctx.fillStyle = K.gold; ctx.fill(); ctx.lineWidth = 3; ctx.strokeStyle = K.ink; ctx.stroke();
    text(String(st.coins), 62, 39, 24, '#fff', null, 'left');
    langToggle();
    if (C.DEBUG) {   // test controls
      button(16, 70, 84, 40, '+NPC', K.mint, () => spawnChef(), st.chefs.length - 1 < C.MAX_NPC);
      button(108, 70, 84, 40, '-NPC', K.red, removeChef, st.chefs.length > 1);
      text('NPC ' + (st.chefs.length - 1), 212, 91, 18, K.ink, null, 'left');
    }
    // bottom panel
    rr(24, 676, 432, 154, 24); ctx.fillStyle = K.paper; ctx.fill(); ctx.lineWidth = 4; ctx.strokeStyle = K.ink; ctx.stroke();
    const msg = st.hintT > 0 ? st.hint : ch.state === 'cook' ? T().hintCooking : ch.carry ? T().hintCounter : T().hintMove + '\n' + T().hintStove;
    msg.split('\n').forEach((line, i, a) => text(line, C.W / 2, 712 + i * 26 - (a.length - 1) * 6, 19, K.ink));
    button(130, 758, 220, 54, T().change, K.red, () => { st.scene = 'start'; });
  }
  function drawChefInWorld(ch) {
    const s = Logic.toScreen(ch.c, ch.r, C), f = ch.face;
    const key = ch.state === 'cook' ? 'cook' : ch.state === 'walk' ? (ch.carry ? 'carry' : f.back ? 'walk_back' : 'walk_front') : ch.carry ? 'carry' : 'idle';
    ctx.fillStyle = 'rgba(43,29,20,.22)'; ctx.beginPath(); ctx.ellipse(s.x, s.y + 4, 20, 8, 0, 0, 7); ctx.fill();   // soft shadow
    drawChef(anim(ch, key), s.x, s.y + 8, C.CHEF_SCALE, f.flip, st.t);
  }

  // ---- loop ----
  let last = 0;
  function frame(ts) {
    const dt = Math.min(0.05, (ts - last) / 1000 || 0); last = ts;
    update(dt); hits = [];
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (st.scene === 'start') drawStart(); else drawGame();
    requestAnimationFrame(frame);
  }
  load().then(() => {
    const g = store.get('pr_gender', ''); if (g === 'male' || g === 'female') st.gender = g;
    requestAnimationFrame(frame);
  }).catch(e => {
    ctx.fillStyle = K.paper; ctx.fillRect(0, 0, C.W, C.H);
    text('Asset gagal dimuat / assets failed to load', C.W / 2, 400, 18, K.red);
    text(e.message, C.W / 2, 430, 14, K.ink);
    text('Jalankan lewat server lokal / run via local server', C.W / 2, 470, 14, K.ink);
  });
})();
