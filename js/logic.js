// Pure logic (no DOM) so it can be tested with node.
const Logic = {
  // grid cell centre -> screen
  toScreen(c, r, cfg) {
    return { x: cfg.ORIGIN.x + (c - r) * cfg.TW / 2, y: cfg.ORIGIN.y + (c + r) * cfg.TH / 2 };
  },
  // screen -> nearest grid cell (cells are diamonds centred on toScreen)
  toCell(x, y, cfg) {
    const dx = (x - cfg.ORIGIN.x) / (cfg.TW / 2), dy = (y - cfg.ORIGIN.y) / (cfg.TH / 2);
    return { c: Math.round((dy + dx) / 2), r: Math.round((dy - dx) / 2) };
  },
  inside(c, r, n, rows) { return c >= 0 && r >= 0 && c < n && r < (rows || n); },
  // 4-direction BFS. blocked = Set of "c,r"; edges = optional Set of "c,r>c,r" (one-way wall segments, list both ways). Returns cells after start, or null.
  findPath(from, to, n, blocked, edges, rows) {
    rows = rows || n;                                   // grid may be non-square: n columns x rows
    const key = (c, r) => c + ',' + r;
    if (!Logic.inside(to.c, to.r, n, rows) || blocked.has(key(to.c, to.r))) return null;
    if (from.c === to.c && from.r === to.r) return [];
    const prev = new Map([[key(from.c, from.r), null]]), q = [from];
    while (q.length) {
      const cur = q.shift();
      for (const [dc, dr] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const c = cur.c + dc, r = cur.r + dr, k = key(c, r);
        if (!Logic.inside(c, r, n, rows) || blocked.has(k) || prev.has(k)) continue;
        if (edges && edges.has(cur.c + ',' + cur.r + '>' + k)) continue;   // wall between two neighbouring cells
        prev.set(k, cur);
        if (c === to.c && r === to.r) {
          const out = [{ c, r }];
          for (let p = cur; p && prev.get(key(p.c, p.r)); p = prev.get(key(p.c, p.r))) out.unshift({ c: p.c, r: p.r });
          return out;
        }
        q.push({ c, r });
      }
    }
    return null;
  },
  // NPC decision. r in [0,1). One stove and one counter: busy ones are skipped (1 stove = 1 chef).
  pickAction(r, o) {
    if (o.carrying) return o.counterFree ? 'serve' : 'rest';
    if (r < 0.25) return 'rest';
    if (r < 0.65) return 'wander';
    return o.stoveFree ? 'cook' : 'wander';
  },
  // grid step -> sprite choice. Sheets only face front-right / back-right; left = mirrored.
  facing(dc, dr) {
    if (dc > 0) return { back: false, flip: false };   // +c: screen right-down
    if (dr > 0) return { back: false, flip: true };    // +r: screen left-down
    if (dc < 0) return { back: true, flip: true };     // -c: screen left-up
    return { back: true, flip: false };                // -r: screen right-up
  }
};
if (typeof module !== 'undefined') module.exports = Logic;
