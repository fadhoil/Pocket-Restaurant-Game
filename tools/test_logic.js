// node tools/test_logic.js
const assert = require('assert');
const Logic = require('../js/logic.js');
const cfg = { TW: 64, TH: 32, ORIGIN: { x: 240, y: 330 } };
for (let c = 0; c < 7; c++) for (let r = 0; r < 7; r++) {
  const s = Logic.toScreen(c, r, cfg);
  assert.deepStrictEqual(Logic.toCell(s.x, s.y, cfg), { c, r });
}
const blocked = new Set(['1,0', '1,1']);
const p = Logic.findPath({ c: 0, r: 0 }, { c: 2, r: 0 }, 3, blocked);
assert.strictEqual(p.length, 6);                       // detours around the wall via row 2
assert.deepStrictEqual(p[p.length - 1], { c: 2, r: 0 });
assert.strictEqual(Logic.findPath({ c: 0, r: 0 }, { c: 1, r: 0 }, 3, blocked), null);
assert.deepStrictEqual(Logic.findPath({ c: 0, r: 0 }, { c: 0, r: 0 }, 3, blocked), []);
assert.deepStrictEqual(Logic.facing(1, 0), { back: false, flip: false });
assert.deepStrictEqual(Logic.facing(0, -1), { back: true, flip: false });
assert.strictEqual(Logic.pickAction(0.9, { carrying: true, counterFree: true }), 'serve');
assert.strictEqual(Logic.pickAction(0.1, { carrying: true, counterFree: false }), 'rest');
assert.strictEqual(Logic.pickAction(0.1, { carrying: false, stoveFree: true }), 'rest');
assert.strictEqual(Logic.pickAction(0.5, { carrying: false, stoveFree: true }), 'wander');
assert.strictEqual(Logic.pickAction(0.9, { carrying: false, stoveFree: true }), 'cook');
assert.strictEqual(Logic.pickAction(0.9, { carrying: false, stoveFree: false }), 'wander');
const wall = new Set(['0,0>1,0', '1,0>0,0']);   // wall between two cells, detour via row 1
const pw = Logic.findPath({ c: 0, r: 0 }, { c: 1, r: 0 }, 3, new Set(), wall);
assert.strictEqual(pw.length, 3);
assert.strictEqual(Logic.findPath({ c: 0, r: 0 }, { c: 0, r: 2 }, 3, new Set(), null, 2), null);   // row 2 is outside a 3x2 grid
console.log('logic ok');
