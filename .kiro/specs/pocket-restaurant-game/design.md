# Design Document

## Overview

Desain ini menambahkan empat sistem inti ke `js/play.js` (adegan nyata, bukan prototipe `js/game.js`): **Fridge/Market**, **Decor fungsional vs estetika + auto-lock**, **Staff (chef/cashier) + stamina**, dan **Data_Layer yang dapat diganti**. Semua state baru digabung ke objek `st` yang sudah ada di `play.js`, semua teks baru ditambahkan ke `TXT`/`CONFIG.TEXT`, dan semua angka tunable (harga, kapasitas, laju stamina) ditambahkan ke `js/config.js` sesuai konvensi komentar "edit numbers here, not in game.js".

Prinsip desain:
- **Tidak mengubah arsitektur yang ada.** `play.js` tetap satu IIFE dengan `st` (state), `draw*` (render), `tap*` (input), `update` (loop). Modul baru adalah fungsi murni tambahan di file yang sama atau file baru `js/data.js` + `js/staff.js` yang di-include sebelum `play.js`.
- **Data_Layer terpisah dari Local_Store.** `Local_Store` adalah satu-satunya implementasi sekarang; Supabase nanti cukup mengimplementasikan antarmuka yang sama (`load`, `save`, `reset`) dan ditukar di satu titik instansiasi.
- **Logika murni dipisah dari DOM/Canvas** mengikuti pola `js/logic.js` agar bisa dites dengan Node tanpa browser, supaya properti lolos diuji sebagai unit functions.

## Architecture

```
index: play.html
  js/config.js   -> CONFIG (tunables, Capacity_Table, harga), TEXT (id/en)
  js/logic.js    -> Logic (grid, path, facing) -- TIDAK DIUBAH
  js/data.js     -> DataLayer interface + LocalStore implementation (BARU)
  js/restaurant.js -> fungsi murni: fridge, market, decor, pairing, staff, stamina (BARU)
  js/play.js     -> state st, render, input, game loop (DIPERLUAS)
```

Alasan memecah logika murni ke `js/restaurant.js`: fungsi-fungsi ini (beli ingredient, cek kapasitas, pairing table-chair, assign staff, decay/recovery stamina) tidak menyentuh DOM/Canvas sama sekali, sehingga bisa diuji lewat Node seperti `js/logic.js` sekarang, dan `play.js` hanya memanggilnya lalu menggambar hasilnya.

### Diagram Alur Data

```mermaid
flowchart LR
  UI[play.js: tap handlers] --> R[restaurant.js: pure functions]
  R --> ST[st: Restaurant_State in memory]
  ST -- debounce 1s --> DL[DataLayer.save]
  DL --> LS[LocalStore: localStorage key pr_state_v1]
  LS -- on boot --> DL
  DL -- load --> ST
  ST --> DRAW[play.js: draw*]
```

## Components and Interfaces

### 1. Data_Layer (`js/data.js`)

```javascript
// Antarmuka yang harus dipenuhi implementasi apa pun (localStorage, Supabase, ...)
const DataLayer = {
  load() { /* -> Restaurant_State | null */ },
  save(state) { /* -> void, boleh async */ },
  reset() { /* -> Restaurant_State awal */ }
};

const LocalStore = {
  KEY: 'pr_state_v1',          // satu kunci berawalan pr_ (Req 1.3)
  _memory: null,               // fallback saat localStorage tidak tersedia (Req 1.6)
  load() {
    try {
      const raw = localStorage.getItem(this.KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      if (!isValidState(parsed)) { console.warn('pr: corrupt save, resetting'); return null; } // Req 1.5
      return parsed;
    } catch (e) { return this._memory; }   // Req 1.6
  },
  save(state) {
    try { localStorage.setItem(this.KEY, JSON.stringify(state)); this._memory = state; }
    catch (e) { this._memory = state; showStorageError(); }           // Req 1.6
  },
  reset() { try { localStorage.removeItem(this.KEY); } catch (e) {} this._memory = null; }
};
```

- `isValidState(obj)` memvalidasi bentuk minimal: `level`, `coins` number; `items`, `staff` array; menolak referensi yang tidak dikenal (lihat Error Handling).
- `play.js` memanggil `DataLayer.load()` sekali saat boot dan `DataLayer.save(st)` lewat **debounce 1 detik** (Req 1.4) setiap kali Restaurant_State berubah (dekorasi, staff, coins, dll). Debounce dipakai alih-alih `saveGame()` yang sekarang dipanggil langsung, supaya tetap sesuai pola `play.js`, tapi dibungkus `scheduleSave()` dengan `setTimeout` 1000 ms yang di-reset tiap perubahan.
- Game (termasuk `play.js`) **tidak pernah** memanggil `localStorage` langsung lagi untuk Restaurant_State; `store.get/set` lama tetap hanya dipakai untuk `pr_lang` (preferensi UI, bukan Restaurant_State) agar Requirement 1.2 terpenuhi.

### 2. Fridge & Market (`js/restaurant.js`)

```javascript
// Ingredient: { id, name: {id, en}, price }
function isUnlocked(state, ingredientId) { return state.unlocked.includes(ingredientId); }

function buyIngredient(state, ingredientId, catalog) {
  const ing = catalog.find(i => i.id === ingredientId);
  if (isUnlocked(state, ingredientId)) return { ok: false, reason: 'already-unlocked', state };
  if (state.coins < ing.price) return { ok: false, reason: 'not-enough-coins', state };
  const next = { ...state, coins: state.coins - ing.price, unlocked: [...state.unlocked, ingredientId] };
  return { ok: true, state: next };
}

function requestIngredient(state, ingredientId) {
  // Stub: tidak mengubah coins/state (Req 4.6); reward 10% dicatat hanya untuk UI toast.
  return { ok: true, state, rewardPreview: Math.floor(priceOf(ingredientId) * 0.1) };
}
```

- `Fridge_Panel` adalah sheet baru (`drawFridgePanel`, pola `drawCatalog`) dipicu saat `tapWorld` mendeteksi hit-rect pada `FIXED.find(o=>o.id==='fridge')` (posisi sudah ada di `FIXED`: `{id:'fridge', c:6, r:0}`).
- Panel menampilkan daftar `CONFIG.INGREDIENTS` (baru) dengan nama sesuai `st.lang`, status (unlocked/locked), tombol **Beli** (memanggil `buyIngredient`) dan tombol **Minta** (memanggil `requestIngredient`, stub) untuk tiap item terkunci.
- Menutup panel (`tapWorld`/tombol X) hanya mengubah `st.panel`/`st.fridgeOpen`, tidak menyentuh field lain di `st` → Restaurant_State utuh (Req 3.3).

### 3. Decor: Functional vs Aesthetic + Capacity (`js/restaurant.js` + `config.js`)

```javascript
// js/config.js tambahan
CONFIG.CAPACITY_TABLE = [       // milestone level -> batas kumulatif
  { level: 1, stove: 1, table: 2, chair: 2 },
  { level: 3, stove: 2, table: 4, chair: 4 },
  { level: 5, stove: 3, table: 6, chair: 6 }
];
// setiap entri CATALOG mendapat field kind: 'functional' | 'aesthetic'
```

```javascript
function capacityFor(level, type) {           // type: 'stove' | 'table' | 'chair'
  const rows = CONFIG.CAPACITY_TABLE.filter(r => r.level <= level);
  return rows[rows.length - 1][type];          // milestone terakhir yang sudah tercapai
}

function canPlace(state, item, cell) {
  if (!cellIsFree(state, cell)) return false;                              // Req 5.5
  if (item.kind !== 'functional') return true;                             // Req 5.2
  const count = countOfType(state, item.type);
  return count < capacityFor(state.level, item.type);                      // Req 5.3 / 5.4
}
```

- `Aesthetic_Decor` (`plant_small`, `plant_big`, `plant_tall`, `chalkboard`, `planter`, `dessert_case`, dll.) tidak pernah dibatasi jumlah.
- `Functional_Decor` (`stove`, `table`, `chair`) dibatasi oleh `capacityFor`. `buy()` di `play.js` dipanggil lebih dulu lewat `canPlace` sebelum `st.items.push`.
- Saat level naik (`onArrive` reward EXP → level up), UI tidak perlu aksi tambahan: `capacityFor` selalu membaca `state.level` terbaru, sehingga batas otomatis naik begitu `state.level` berubah (Req 5.6).

### 4. Auto-Lock Table–Chair–Guest (`js/restaurant.js`)

```javascript
// Table/Chair/Guest disimpan sebagai item desain dengan field tambahan:
// chair item: { ..., pairedTableUid: number|null }
// guest: { uid, chairUid: number|null, status: 'seated'|'waiting' }

function pairNewChair(state, chair) {
  const freeTable = state.items.find(i => i.type === 'table' && !hasChairPaired(state, i.uid));
  if (!freeTable) return state;                                            // tetap tanpa pasangan
  return updateItem(state, chair.uid, { pairedTableUid: freeTable.uid });  // Req 6.1, invariant 6.2
}

function seatGuest(state, guest) {
  const freeChair = state.items.find(i => i.type === 'chair' && i.pairedTableUid != null && !guestOf(state, i.uid));
  if (!freeChair) return { ...state, guests: upsertGuest(state, { ...guest, status: 'waiting' }) };   // Req 6.5
  return { ...state, guests: upsertGuest(state, { ...guest, chairUid: freeChair.uid, status: 'seated' }) }; // Req 6.3, invariant 6.4/6.6
}

function unpair(state, furnitureUid) {
  // melepas pasangan table<->chair dan memindahkan guest terkait ke status 'waiting' (Req 6.7)
}
```

- Invariant yang dijaga setiap transisi: setiap `table.uid` muncul di `pairedTableUid` paling banyak 1 kali (maks 1 chair/table), setiap `chair.uid` muncul sebagai `chairUid` guest paling banyak 1 kali (maks 1 guest/chair), dan `guests.filter(seated).length <= chairs.filter(paired).length` selalu.
- Memindahkan/menghapus table atau chair (lewat mode decor yang sudah ada, `st.sel` drag) memanggil `unpair` sebelum memindahkan posisi.

### 5. Staff, Role, Stove Assignment (`js/restaurant.js`)

```javascript
// Staff: { uid, name, role: 'chef'|'cashier'|null, stoveUid: null, stamina, staminaMax, restMode: false, lastTick }

function assignRole(state, staffUid, role, slotUid) {
  if (role === 'chef') {
    const occupied = state.staff.some(s => s.stoveUid === slotUid && s.uid !== staffUid);
    if (occupied) return { ok: false, reason: 'stove-occupied', state };           // Req 7.3
    const next = state.staff.map(s => s.uid === staffUid
      ? { ...s, role: 'chef', stoveUid: slotUid, cashierSlot: null }               // Req 7.4: lepas slot lama
      : s);
    return { ok: true, state: { ...state, staff: next } };                        // Req 7.2
  }
  if (role === 'cashier') {
    const next = state.staff.map(s => s.uid === staffUid ? { ...s, role: 'cashier', stoveUid: null, cashierSlot: slotUid } : s);
    return { ok: true, state: { ...state, staff: next } };                        // Req 7.5
  }
}

function unassign(state, staffUid) {    // Req 7.6
  return { ...state, staff: state.staff.map(s => s.uid === staffUid ? { ...s, role: null, stoveUid: null, cashierSlot: null } : s) };
}

function hireStub(state) { return state; }        // Req 7.7: jumlah staff tidak berubah
function releaseContractStub(state) { return state; } // Req 7.8: state tidak berubah
```

- "1 kompor = 1 chef" ditegakkan di `assignRole`: sebelum menempatkan, cek apakah `stoveUid` sudah dipegang staff lain; jika assignment ini milik staff yang sama dengan stove lama, stove lama otomatis dikosongkan (tidak pernah 1 chef pegang 2 stove).
- Panel UI Staff baru (`drawStaffPanel`, perluasan `drawBottom`'s staff strip yang sudah ada) menambah tombol **Assign ke Stove**, **Jadikan Cashier**, **Lepas**, **Hire (stub)**.

### 6. Stamina & Rest Mode (`js/restaurant.js`)

```javascript
function tickStamina(staff, dt, cfg) {
  if (staff.role && !staff.restMode) {
    const next = clamp(staff.stamina - cfg.STAMINA_WORK_RATE * dt, 0, staff.staminaMax);   // Req 8.1, 8.5
    return next <= 0 ? { ...staff, stamina: 0, restMode: true, preRestRole: staff.role } : { ...staff, stamina: next }; // Req 8.2
  }
  if (staff.restMode) {
    const next = clamp(staff.stamina + cfg.STAMINA_RECOVER_RATE * dt, 0, staff.staminaMax); // Req 8.3, 8.5
    return next >= staff.staminaMax ? { ...staff, stamina: staff.staminaMax, restMode: false, role: staff.preRestRole } : { ...staff, stamina: next }; // Req 8.4
  }
  return staff;
}

function catchUpRest(staff, elapsedSeconds, cfg) {   // Req 9.3: pemulihan offline
  if (!staff.restMode) return staff;
  return tickStamina(staff, elapsedSeconds, cfg);    // dt besar, hasil tetap diclamp stamina_max oleh tickStamina
}
```

- `CONFIG.STAMINA_WORK_RATE`, `CONFIG.STAMINA_RECOVER_RATE`, `CONFIG.STAMINA_MAX` ditambah ke `js/config.js`.
- `play.js`'s `update(dt)` memanggil `st.staff = st.staff.map(s => tickStamina(s, dt, CONFIG))` tiap frame (while bekerja/istirahat, Req 8.1/8.3).
- Render: staff strip (sudah ada di `drawBottom`) diperluas memanggil `uiBar('energy', x, y, sc, staff.stamina/staff.staminaMax)` (Req 8.7) dan menggambar badge "Zzz" semi-transparan ketika `staff.restMode` true (Req 8.6), mengikuti pola `uiBar`/`ui` yang sudah ada.

### 7. Persistensi (gabungan Req 1, 4.3, 9)

`Restaurant_State` yang di-save/load mencakup seluruh field di atas:

```javascript
// bentuk Restaurant_State lengkap
{
  version: 1,
  level, coins, exp,
  unlocked: [ingredientId, ...],
  items: [{ uid, type, c, r, flip, pairedTableUid? }, ...],
  guests: [{ uid, chairUid, status }, ...],
  staff: [{ uid, gender, role, stoveUid, cashierSlot, stamina, staminaMax, restMode, c, r }, ...],
  savedAt: <epoch ms>     // dipakai catchUpRest saat load (Req 9.3)
}
```

Saat boot:
```javascript
const saved = DataLayer.load();
let state = saved ? sanitize(saved) : DataLayer.reset();   // Req 2.1-2.3 bila null
if (saved) {
  const elapsed = (Date.now() - (saved.savedAt || Date.now())) / 1000;
  state.staff = state.staff.map(s => catchUpRest(s, elapsed, CONFIG));  // Req 9.3
}
```

`sanitize(state)` (Req 9.4) menghapus:
- Item/guest/staff dengan `uid` yang tidak unik atau field wajib hilang.
- `pairedTableUid`/`chairUid`/`stoveUid`/`cashierSlot` yang menunjuk ke `uid` yang tidak ada di `items`/FIXED — direset ke `null` tanpa membuang entitas itu sendiri.

### 8. Lokalisasi (Req 10)

- Semua string baru (Fridge_Panel, Market, Staff panel, pesan error) ditambahkan ke `TXT.id`/`TXT.en` di `js/play.js` (pola yang sudah ada), bukan tabel baru.
- Fungsi lookup: `T()[key] || TXT.en[key]` — fallback otomatis ke Inggris bila kunci hilang di bahasa aktif (Req 10.3).
- Ganti bahasa (`langToggle`) sudah memanggil `st.lang = ...` lalu render ulang pada frame berikutnya (<16 ms, memenuhi batas 500 ms di Req 10.2) tanpa reload halaman.

### 9. Target Sentuh & Desain Token (Req 11)

- Semua tombol baru didaftarkan lewat helper `ui()`/`labelBtn()` yang sudah ada; ditambah pemeriksaan desain: setiap rect yang didaftarkan ke `hits` untuk kontrol baru (slot staff, tombol beli, tombol X panel) memiliki `w >= 44 && h >= 44` (Req 11.3), dicek lewat unit test atas definisi tombol, bukan lewat piksel layar nyata.
- Warna dipakai dari `CONFIG.COLORS` (sudah memetakan token `design_system.md`: `ink #2B1D14`, `red #E0432B`, `mint #209E6B`, `gold #F0B429`, `blue #2F77E8`, dll.) dan font `CONFIG.FONT` yang sudah menggunakan `Trebuchet MS/Segoe UI/system-ui` sesuai §3 `design_system.md`. Tidak ada token baru yang diperlukan untuk fitur ini.

## Data Models

```text
Ingredient        { id: string, name: {id,en}: string, price: number }
DecorCatalogItem  { type: string, kind: 'functional'|'aesthetic', spr, w, price, name: {id,en} }
Item (placed)     { uid: number, type: string, c: number, r: number, flip: boolean, pairedTableUid?: number|null }
Guest             { uid: number, chairUid: number|null, status: 'seated'|'waiting' }
Staff             { uid: number, gender: 'male'|'female', role: 'chef'|'cashier'|null,
                    stoveUid: number|null, cashierSlot: number|null,
                    stamina: number, staminaMax: number, restMode: boolean,
                    c: number, r: number }
Restaurant_State  { version, level, coins, exp, unlocked: string[], items: Item[],
                    guests: Guest[], staff: Staff[], savedAt: number }
```

## Error Handling

| Kondisi | Penanganan |
| :--- | :--- |
| localStorage berisi JSON rusak / bentuk tidak valid | `isValidState` gagal → `load()` kembalikan `null` → game memuat `DataLayer.reset()` (Restaurant_State awal) dan `console.warn` (Req 1.5) |
| localStorage penuh / tidak tersedia (mode privat, kuota) | `try/catch` pada `setItem` menangkap exception, state dipertahankan di `_memory`, toast pesan error memakai `T().storageError` (Req 1.6) |
| Beli ingredient dengan Coins kurang | `buyIngredient` mengembalikan `{ok:false, reason:'not-enough-coins'}`, UI memanggil `say(T().noMoney)` tanpa mengubah `state` |
| Beli ingredient yang sudah unlocked | `buyIngredient` mengembalikan `{ok:false, reason:'already-unlocked'}`, Coins tidak berubah |
| Tempatkan Functional_Decor saat kapasitas penuh | `canPlace` → `false`, UI memanggil `say(T().noSpace)` (reuse pesan kapasitas) |
| Tempatkan dekorasi pada petak terisi/di luar grid | `cellIsFree`/`Logic.inside` → `false`, `say(T().badCell)` (reuse logic `validCell` yang sudah ada) |
| Assign Chef ke Stove yang sudah terisi | `assignRole` → `{ok:false, reason:'stove-occupied'}`, UI `say(T().stoveBusy)` |
| Guest baru tiba tanpa Chair kosong | `seatGuest` menyimpan guest dengan `status:'waiting'`, tidak error — guest akan diisi otomatis saat Chair kosong tersedia |
| Save data memuat referensi uid yang hilang (stove/chair/petak) | `sanitize()` membersihkan field referensi ke `null`, entitas lain tetap dimuat (Req 9.4), tidak melempar exception |
| Field terjemahan hilang di bahasa aktif | Lookup `TXT[lang][key] ?? TXT.en[key]` — selalu ada fallback, tidak pernah `undefined` di UI |

## Correctness Properties

*A property is a characteristic or behavior that should hold true across all valid executions of a system—essentially, a formal statement about what the system should do. Properties serve as the bridge between human-readable specifications and machine-verifiable correctness guarantees.*

### Property 1: Restaurant_State round-trip melalui Data_Layer

Untuk semua Restaurant_State valid (termasuk Unlocked_Ingredient, dekorasi dengan posisinya, pasangan Table-Chair, dan Staff dengan Role/posisi/Stove/Stamina/Rest_Mode), menyimpannya lewat `DataLayer.save` lalu memuatnya lewat `DataLayer.load` SELALU menghasilkan state yang setara (deep-equal) dengan state asli.

**Validates: Requirements 1.1, 1.4, 4.3, 9.1, 9.2**

### Property 2: Data rusak jatuh kembali ke state awal

Untuk semua string acak yang disimpan di kunci `pr_state_v1` (termasuk JSON tidak valid dan JSON valid tetapi bentuknya salah), memanggil `DataLayer.load` SELALU mengembalikan `null` atau Restaurant_State awal yang valid, tidak pernah melempar exception atau mengembalikan state yang bentuknya rusak.

**Validates: Requirements 1.5**

### Property 3: Render Fridge_Panel konsisten dengan status Unlocked_Ingredient

Untuk semua daftar Ingredient dan semua subset Unlocked_Ingredient serta semua Language_Setting, hasil render Fridge_Panel SELALU menampilkan nama Ingredient dalam bahasa yang dipilih, menampilkan tombol beli dan tombol Ingredient_Request hanya untuk Ingredient yang belum terbuka, dan tidak menampilkan kedua tombol itu untuk Ingredient yang sudah menjadi Unlocked_Ingredient.

**Validates: Requirements 3.2, 3.4, 3.5**

### Property 4: Buka/tutup Fridge_Panel tidak mengubah Restaurant_State

Untuk semua Restaurant_State, membuka lalu menutup Fridge_Panel SELALU menghasilkan Restaurant_State yang setara dengan sebelum panel dibuka.

**Validates: Requirements 3.3**

### Property 5: Pembelian Ingredient sesuai Coins

Untuk semua Restaurant_State dan semua Ingredient terkunci, JIKA Coins lebih besar atau sama dengan harga Market MAKA pembelian SELALU berhasil, mengurangi Coins tepat sebesar harga, dan menandai Ingredient sebagai Unlocked_Ingredient; JIKA Coins lebih kecil dari harga MAKA pembelian SELALU ditolak dan Coins tidak berubah.

**Validates: Requirements 4.1, 4.2**

### Property 6: Pembelian ulang Ingredient yang sudah terbuka adalah no-op

Untuk semua Restaurant_State dan semua Ingredient yang sudah menjadi Unlocked_Ingredient, memanggil pembelian pada Ingredient itu lagi SELALU ditolak dan tidak mengubah Coins maupun daftar Unlocked_Ingredient.

**Validates: Requirements 4.4**

### Property 7: Stub Ingredient_Request dan Stub staf tidak mengubah state substantif

Untuk semua Restaurant_State dan semua Ingredient terkunci, menjalankan Stub Ingredient_Request SELALU mengembalikan Coins dan Unlocked_Ingredient yang tidak berubah. Untuk semua Restaurant_State, menjalankan Stub hire via teman/publik SELALU mengembalikan jumlah Staff yang tidak berubah, dan menjalankan Stub lepas kontrak Staff pemain lain SELALU mengembalikan Restaurant_State yang setara dengan sebelumnya.

**Validates: Requirements 3.6, 4.6, 7.7, 7.8**

### Property 8: Penempatan dekorasi dibatasi tepat oleh klasifikasi dan kapasitas

Untuk semua Restaurant_State, semua item Aesthetic_Decor, dan semua petak kosong valid, penempatan SELALU berhasil terlepas dari berapa banyak item sejenis sudah ada. Untuk semua Restaurant_State, semua item Functional_Decor, dan semua Level, penempatan SELALU berhasil ketika jumlah item sejenis yang sudah ditempatkan lebih kecil dari batas Capacity_Table pada Level itu, dan SELALU ditolak ketika jumlah itu sama dengan atau lebih besar dari batas tersebut.

**Validates: Requirements 5.2, 5.3, 5.4, 5.6**

### Property 9: Penempatan pada petak tidak valid selalu ditolak

Untuk semua Restaurant_State dan semua petak yang sudah terisi item lain atau berada di luar batas Scene, penempatan dekorasi apa pun SELALU ditolak dan Restaurant_State tidak berubah.

**Validates: Requirements 5.5**

### Property 10: Pemasangan Chair-Table menjaga invariant kardinalitas

Untuk semua Restaurant_State dengan sejumlah Table dan Chair, setiap kali sebuah Chair baru ditempatkan, hasilnya SELALU memenuhi: jika ada Table tanpa pasangan maka Chair baru terkunci ke salah satu Table tersebut, dan pada semua kondisi setiap Table memiliki paling banyak satu Chair terkunci serta setiap Chair terkunci ke paling banyak satu Table.

**Validates: Requirements 6.1, 6.2**

### Property 11: Alokasi Guest ke Chair menjaga invariant kapasitas

Untuk semua Restaurant_State dengan sejumlah Chair terkunci (kosong atau terisi), setiap kedatangan Guest baru SELALU ditempatkan pada salah satu Chair terkunci yang kosong jika tersedia, atau ditahan dalam status menunggu jika tidak ada yang kosong; pada semua kondisi jumlah Guest berstatus duduk tidak pernah melebihi jumlah Chair terkunci, dan setiap Chair memiliki paling banyak satu Guest.

**Validates: Requirements 6.3, 6.4, 6.5, 6.6**

### Property 12: Melepas Table/Chair membatalkan pasangan dan memindahkan Guest ke menunggu

Untuk semua Restaurant_State dengan pasangan Table-Chair yang terbentuk (dengan atau tanpa Guest duduk), memindahkan atau menghapus Table atau Chair tersebut SELALU melepas pasangan terkait, dan jika ada Guest yang sebelumnya duduk di Chair itu, Guest tersebut SELALU berubah ke status menunggu.

**Validates: Requirements 6.7**

### Property 13: Aturan 1 kompor = 1 chef dan 1 chef = 1 kompor

Untuk semua Restaurant_State dan semua Stove, menugaskan seorang Staff sebagai Chef pada Stove tanpa Chef aktif SELALU berhasil menempatkannya di sana; menugaskan Staff lain sebagai Chef pada Stove yang sudah memiliki Chef aktif SELALU ditolak; dan menugaskan ulang seorang Chef ke Stove yang berbeda SELALU melepaskannya dari Stove sebelumnya sehingga pada semua kondisi setiap Chef menempati paling banyak satu Stove dan setiap Stove ditempati paling banyak satu Chef.

**Validates: Requirements 7.2, 7.3, 7.4**

### Property 14: Penugasan Cashier menempatkan Staff pada posisi kasir

Untuk semua Restaurant_State dan semua Staff, menugaskan Staff itu sebagai Cashier SELALU menetapkan posisi kasir Staff tersebut ke slot kasir di Scene dan melepaskan penugasan Chef/Stove sebelumnya jika ada.

**Validates: Requirements 7.5**

### Property 15: Melepas Role Staff mengosongkan slot yang ditempatinya

Untuk semua Restaurant_State dan semua Staff yang memiliki Role (Chef pada Stove tertentu atau Cashier), melepas Role Staff tersebut SELALU mengosongkan Stove atau posisi kasir yang sebelumnya ditempati, sehingga slot itu tersedia untuk Staff lain.

**Validates: Requirements 7.6**

### Property 16: Peluruhan dan transisi Stamina saat bekerja

Untuk semua Staff yang bekerja dengan Stamina awal dan durasi dt bilangan non-negatif apa pun, Stamina setelah tick SELALU sama dengan Stamina awal dikurangi laju kerja dikali dt, dibatasi tidak kurang dari 0; dan ketika hasil itu mencapai 0, Staff SELALU berubah ke Rest_Mode secara otomatis.

**Validates: Requirements 8.1, 8.2**

### Property 17: Pemulihan dan transisi Stamina saat istirahat

Untuk semua Staff dalam Rest_Mode dengan Stamina awal dan durasi dt bilangan non-negatif apa pun (termasuk durasi besar yang mensimulasikan jeda offline), Stamina setelah tick SELALU sama dengan Stamina awal ditambah laju pemulihan dikali dt, dibatasi tidak lebih dari stamina_max; dan ketika hasil itu mencapai stamina_max, Staff SELALU kembali ke Role sebelumnya.

**Validates: Requirements 8.3, 8.4, 9.3**

### Property 18: Stamina selalu berada dalam rentang valid

Untuk semua Staff dan semua urutan tick (bekerja, istirahat, atau campuran) dengan dt apa pun, Stamina Staff tersebut SELALU berada dalam rentang 0 sampai stamina_max pada setiap titik waktu.

**Validates: Requirements 8.5**

### Property 19: Render indikator Rest_Mode dan bar Stamina sesuai state

Untuk semua Staff dengan nilai Stamina dan status Rest_Mode apa pun, hasil render Staff tersebut SELALU menampilkan bar Stamina dengan proporsi yang sama dengan `stamina / stamina_max`, dan SELALU menampilkan indikator istirahat jika dan hanya jika Staff berada dalam Rest_Mode.

**Validates: Requirements 8.6, 8.7**

### Property 20: Data tersimpan dengan referensi tidak valid dibersihkan tanpa kehilangan data lain

Untuk semua Restaurant_State yang memuat referensi (pairedTableUid, chairUid, stoveUid, cashierSlot) ke uid atau petak yang tidak ada di Scene, memuat data tersebut SELALU menghasilkan Restaurant_State valid di mana referensi yang menggantung direset ke kosong, sementara seluruh entitas lain yang valid tetap termuat tanpa hilang.

**Validates: Requirements 9.4**

### Property 21: Lookup teks UI selalu mengembalikan string dan jatuh ke Inggris bila perlu

Untuk semua kunci teks UI fitur ini dan semua Language_Setting, lookup teks SELALU mengembalikan string non-kosong; untuk semua kunci yang hanya tersedia dalam bahasa Inggris, lookup dalam bahasa apa pun SELALU mengembalikan teks Inggris tersebut.

**Validates: Requirements 10.1, 10.3**

### Property 22: Target sentuh kontrol baru memenuhi ukuran minimum

Untuk semua definisi kontrol interaktif baru yang didaftarkan oleh fitur ini (slot Staff, tombol Market, tombol panel Fridge), lebar dan tinggi area sentuhnya SELALU lebih besar atau sama dengan 44 piksel.

**Validates: Requirements 11.3**

## Testing Strategy

**Unit tests (contoh & edge case):**
- Kondisi awal Restaurant_State baru: 2 Table, 2 Chair, 1 Stove, 0 Guest, Level 1, Coins dan Unlocked_Ingredient sesuai `config.js` (Req 2.1-2.3).
- `LocalStore.save`/`load` menulis ke kunci berawalan `pr_` (Req 1.3).
- Simulasi `localStorage.setItem` melempar exception → state tetap di memori, pesan error sesuai `Language_Setting` (Req 1.6).
- Setiap entri `CONFIG.CATALOG`/`CONFIG.INGREDIENTS` punya field `kind`/`price`/`name.id`/`name.en` terisi (Req 5.1, 11.2).
- Warna di `CONFIG.COLORS` cocok dengan token `design_system.md` (Req 11.2).

**Property-based tests (lihat Correctness Properties di atas):**
- Properti 1–22 diimplementasikan di atas fungsi murni `js/restaurant.js` dan `js/data.js` (tidak menyentuh Canvas), dijalankan minimal 100 iterasi per properti dengan generator untuk: Restaurant_State acak, Ingredient acak, Level acak, konfigurasi Table/Chair/Guest acak, dt/rate stamina acak.
- Properti rendering (3, 19, 22) diuji terhadap fungsi `renderFridgePanelModel`/`renderStaffModel` yang mengembalikan struktur data (bukan langsung Canvas), yang kemudian dipetakan ke gambar oleh `play.js` — ini memisahkan logika "apa yang ditampilkan" (testable) dari "bagaimana menggambar" (visual, tidak di-PBT).

Format tag test: **Feature: pocket-restaurant-game, Property {number}: {judul properti}**
