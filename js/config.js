// Tunables + UI text. Rules live in architecture.md / product_requirements.md; edit numbers here, not in game.js.
const CONFIG = {
  W: 480, H: 854,                 // logical portrait size (mobile-first)
  GRID: 7,                        // 7x7 room
  TW: 64, TH: 32,                 // iso tile (2:1 diamond)
  ORIGIN: { x: 240, y: 330 },     // screen centre of cell (0,0)
  KITCHEN_FROM_ROW: 4,            // rows >= this are kitchen floor, rest is dining (checkered)
  START_CELL: { c: 3, r: 4 },
  STOVE: { c: 3, r: 6 },          // chef stands at (c-1, r) and faces the stove
  COUNTER: { c: 5, r: 3 },        // chef stands at (c-1, r)
  WALK_SPEED: 2.4,                // cells per second
  COOK_SECONDS: 4,
  DEBUG: true,                    // shows the +NPC / -NPC test buttons; set false for release
  MAX_NPC: 8,
  NPC_WAIT: [0.5, 2],             // seconds an NPC pauses between actions
  REWARD_COINS: 10,
  CHEF_SCALE: 0.27,               // processed cell 256x420 -> on screen
  COLORS: {                       // from design_system.md
    ink: '#2B1D14', outer: '#0D121A', paper: '#FFF9EF', cream: '#F8F4EC',
    dark: '#2C3545', kitchen: '#EFE1C9', red: '#E0432B', mint: '#209E6B',
    gold: '#F0B429', blue: '#2F77E8'
  },
  FONT: '"Trebuchet MS","Segoe UI",system-ui,sans-serif'
};

const TEXT = {
  id: {
    title: 'Pocket Restaurant', choose: 'Pilih koki kamu', male: 'Cowok', female: 'Cewek',
    start: 'Mulai', change: 'Ganti koki', hintMove: 'Ketuk lantai untuk berjalan',
    hintStove: 'Ketuk KOMPOR untuk memasak', hintCounter: 'Antar pesanan ke KASIR',
    hintCooking: 'Sedang memasak...', busy: 'Sedang dipakai koki lain', needCook: 'Masak dulu di kompor', needServe: 'Antar dulu ke kasir',
    stove: 'KOMPOR', counter: 'KASIR', done: 'Pesanan siap!'
  },
  en: {
    title: 'Pocket Restaurant', choose: 'Choose your chef', male: 'Male', female: 'Female',
    start: 'Start', change: 'Change chef', hintMove: 'Tap the floor to walk',
    hintStove: 'Tap the STOVE to cook', hintCounter: 'Deliver the order to the COUNTER',
    hintCooking: 'Cooking...', busy: 'In use by another chef', needCook: 'Cook at the stove first', needServe: 'Deliver to the counter first',
    stove: 'STOVE', counter: 'COUNTER', done: 'Order ready!'
  }
};
