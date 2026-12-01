# Design Document

## Overview

Revisi ini mengubah `js/play.js` saja (plus skrip Python offline baru untuk memotong sprite). Tidak ada perubahan pada `js/logic.js`, `js/config.js`, `js/game.js`, atau format RPC/Supabase (proyek ini saat ini berjalan sebagai game statis di `play.html` + `js/play.js`, bukan arsitektur Supabase yang dibahas di `architecture.md`).

Lima perubahan independen, semuanya di dalam `drawRoom()` dan fungsi yang dipanggilnya:

1. Tutup celah sudut dinding/lantai (geometri `wallPiece`/`drawBaseStrip`/`capPatch`).
2. Dinding bata belakang (`WALLS.back` segmen `s:4,n:3`) dirender penuh dengan `wallPiece`, bukan `drawBaseStrip`.
3. Ganti `tree()`/`drawRoad()` vektor dengan sprite yang dipotong dari `grass.webp`, `plants.webp`, `outdoor.webp`.
4. Ganti `flip` boolean dengan `dir` 0-3 untuk `table`/`chair`, dengan 4 sprite nyata per tipe (bukan mirroring).
5. Pindahkan `drawDoor()` agar berpusat pada batas r=2/r=3 di `Left_Wall`.

## Architecture

Tidak ada komponen baru di level modul. Semua perubahan tetap di dalam IIFE tunggal `js/play.js`, memakai pola yang sudah ada: `A.img`/`A.props` (sprite + metadata JSON hasil pipeline Python), fungsi gambar kecil yang dipanggil dari `drawRoom()` dalam urutan z-order tetap.

Pipeline aset baru (offline, dijalankan manual, tidak bagian dari runtime game):

```
raw assets/env/{grass,plants,outdoor,kursi-makan1,meja-makan1}.webp
  --(skrip Python PIL: tools/slice_outdoor.py)-->
assets/processed/outdoor/{grass_base.png, tree_a.png, ..., chair_0.png..chair_3.png, table_0.png..table_3.png}
  + assets/processed/outdoor/outdoor.json  (metadata: w, h, foot)
```

Metadata digabung ke objek yang sudah ada: props baru ditambahkan ke `props.json`-style map (file terpisah `assets/processed/outdoor/outdoor.json`, dimuat di `load()` seperti `A.props`/`A.ui` sekarang) sehingga kode render memanggil `A.img[name]` dan `A.props[name].foot` dengan cara yang sama seperti `door_closed`.

## Components and Interfaces

### 1. Sprite pipeline (`tools/slice_outdoor.py`, baru)

Skrip Python standalone (PIL), dijalankan manual sekali untuk menghasilkan PNG transparan:

- Dari `grass.webp` (grid 4x3 ubin isometrik di preview): potong 1 ubin dasar polos menjadi `grass_base.png`. Ubin varian (rumput, bunga, batu, dll.) tidak dipakai — Requirement 3.3 hanya minta "sprite dasar rumput".
- Dari `plants.webp` (grid 3x4: baris 1 = 4 jenis pohon, baris 2-3 = semak/rumput dekoratif): potong satu sprite pohon (`tree_a.png`, baris 1 kolom 1 — pohon bundar hijau, paling netral secara gaya) untuk dipakai berulang seperti `tree()` lama.
- Dari `outdoor.webp` (grid 3x4: baris 1 = ubin jalan, baris 2 = lampu jalan / bangku / tempat sampah, baris 3 = trotoar/aksesori): potong `road_straight.png`, `road_crossing.png` (baris 1), `street_lamp.png`, `bench.png`, `trash_can.png` (baris 2), `sidewalk.png` (baris 3, ubin polos kiri bawah).
- Dari `kursi-makan1.webp` (4 gambar kursi sudah dalam 4 orientasi berbeda, bukan mirror): potong `chair_0.png`..`chair_3.png` sesuai urutan kiri-ke-kanan pada sheet.
- Dari `meja-makan1.webp` (4 gambar meja, hampir identik — simetris 4 arah): potong `table_0.png`..`table_3.png` sesuai urutan kiri-ke-kanan.
- Setiap sprite dipotong dengan bounding-box alpha otomatis (crop ke piksel non-transparan), lalu titik kaki (`foot`) dihitung sebagai (lebar/2, tinggi) dari bounding box, kecuali kursi/meja yang foot.y diambil dari rentang y 540-590 pada sheet sumber sesuai Requirement 4.4.
- Metadata ditulis ke `assets/processed/outdoor/outdoor.json`: `{ name: { file, w, h, foot: [x,y] } }`.
- Kegagalan pemotongan (file sumber tidak ada) membuat skrip exit dengan pesan error — ini tidak mempengaruhi runtime game karena pipeline terpisah dari render loop.

### 2. Loading aset (`load()` di `js/play.js`)

Tambah satu fetch + loop seperti `A.props`:

```js
A.outdoor = await (await fetch('assets/processed/outdoor/outdoor.json')).json();
// di dalam Promise.all:
...Object.entries(A.outdoor).map(async ([k, p]) => { A.img[k] = await loadImg('assets/processed/outdoor/' + p.file); })
```

Sprite outdoor ditaruh di `A.img` yang sama (namespace sudah dipisah per nama file, tidak ada collision dengan nama prop dapur).

### 3. Outdoor scene (ganti `buildGrass`/`tree`/`bush`/`drawRoad`/`sceneryBack`/`sceneryFront`)

Fungsi baru `drawOutdoor()` menggambar, dengan urutan tetap (Requirement 3.9: di belakang lantai/dinding/perabot — tetap dipanggil paling awal dalam `drawRoom()`, sama seperti `drawRoad(); sceneryBack();` sekarang):

```js
function safeSprite(name, fn) {               // Req 3.8: lewati jika sprite gagal dimuat, tanpa melempar galat
  if (A.img[name]) { try { fn(A.img[name], A.outdoor[name]); } catch (e) { /* lanjut tanpa galat */ } }
}
function drawOutdoor() {
  // rumput dasar menutupi seluruh latar belakang (ganti buildGrass/A.bg untuk area luar rumah)
  for (let r = -14; r < 20; r++) for (let q = -14; q < 20; q++) {
    const s = toScreen(q, r);
    safeSprite('grass_base', (im) => ctx.drawImage(im, s.x - G.TW * 0.55, s.y - G.TH * 0.55, G.TW * 1.1, G.TH * 1.1));
  }
  // jalan + trotoar sepanjang Left_Wall (posisi sama seperti drawRoad() lama: kolom P(-0.5..-5.7, ...))
  for (let r = -12; r < 16; r += 1) {
    safeSprite('sidewalk', (im, m) => drawFootSprite(im, m, P(-1, r)));
    safeSprite('road_straight', (im, m) => drawFootSprite(im, m, P(-3.5, r)));
  }
  safeSprite('road_crossing', (im, m) => drawFootSprite(im, m, P(-2, 3)));
  // dekorasi titik tetap (posisi mengikuti sceneryBack/sceneryFront lama)
  [[2, -2], [3.2, -1.6], [1.6, -2.4]].forEach(([c, r]) => safeSprite('tree_a', (im, m) => drawFootSprite(im, m, P(c, r))));
  safeSprite('street_lamp', (im, m) => drawFootSprite(im, m, P(-1.2, -1)));
  safeSprite('bench', (im, m) => drawFootSprite(im, m, P(-1.2, 6)));
  safeSprite('trash_can', (im, m) => drawFootSprite(im, m, P(-1.2, 7.5)));
}
function drawFootSprite(im, m, p) { ctx.drawImage(im, p.x - m.foot[0], p.y - m.foot[1], m.w, m.h); }
```

`drawRoom()` mengganti baris `ctx.drawImage(A.bg, 0,0,W,H); drawRoad(); sceneryBack();` menjadi `drawOutdoor();`, dan menghapus panggilan `sceneryFront()` di akhir. `buildGrass`, `tree`, `bush`, `drawRoad`, `sceneryBack`, `sceneryFront`, dan `A.bg` dihapus dari kode (Requirement 3.7). Posisi numerik di atas adalah kerangka awal — nilai pasti disesuaikan saat implementasi agar susunan visual tetap serupa dengan tata letak vektor sebelumnya.

### 4. Dinding bata belakang penuh (`backRun`)

Perubahan satu baris pada `backRun()`: segmen dengan `spr:'wall_brick'` saat ini masuk cabang `drawBaseStrip('r', ...)`. Untuk `WALLS.back`, cabang ini diganti agar brick dirender dengan `wallPiece` (tinggi `G.WALL_H`) seperti segmen lain, bukan `drawBaseStrip` (tinggi `G.BASE_H`). Karena `leftRun` (dipakai untuk `WALLS.part`, partisi dapur) harus **tetap** memakai `drawBaseStrip` (Requirement 2.3, 2.4 — agar Chef tidak tertutup), kedua fungsi perlu dipisah perilakunya:

```js
function backRun(segs) {
  segs.forEach((sg, i) => {
    const a = vtx(sg.s, 0, 'T'), dx = sg.n * G.TW / 2, dy = sg.n * G.TH / 2;
    if (i === 0) wallPiece(sg.spr, 'r', false, i === segs.length - 1, { x: a.x - 3, y: a.y - 1.5 }, dx + 3, dy + 1.5);
    else wallPiece(sg.spr, 'r', false, i === segs.length - 1, a, dx, dy);
  });
}
// leftRun (dipakai untuk WALLS.left dan WALLS.part) tidak berubah: tetap memeriksa sg.spr === 'wall_brick' -> drawBaseStrip
```

`backRun` tidak lagi memeriksa `sg.spr === 'wall_brick'` sama sekali — semua segmen `WALLS.back` (termasuk brick) memakai `wallPiece`. `leftRun` tidak tersentuh, sehingga `WALLS.part` (dipanggil lewat `leftRun(KIT.c0, WALLS.part)`) tetap base-strip rendah.

### 5. Celah sudut dinding/lantai

Dua celah berasal dari geometri `capPatch` (notch sudut kiri dekat pintu) dan dari transisi `wall_cream`→`wall_window` di sudut atas kiri-belakang. Perbaikan bersifat penyesuaian konstanta, bukan arsitektur baru:

- **Left_Corner_Gap** (dekat Door, sudut kiri-bawah c=0,r=4): `capPatch()` memakai `CAP_LIFT=12, CAP_DROP=14` untuk menutup notch bevel ujung `wall_cream_l`. Celah muncul karena `drawFloor()` menggambar slab lantai dengan offset `d:{x:0,y:G.SLAB}` (SLAB=10) yang tidak dikompensasi di sisi kiri. Perbaikan: tambah patch segitiga kecil tambahan di `leftRun` pada ujung terbawah (`sg.s + sg.n - 1 === G.R - 1`) yang mengisi celah antara tepi bawah `wall_cream_l` dan tepi slab lantai kiri, memakai warna sampling yang sama (`capPatch.fill`) dan lebar sama dengan `G.SLAB`.
- **Top_Corner_Gap** (sudut r=0 antara `wall_cream` kiri dan `wall_window` belakang pertama): `backRun` saat ini menggeser piece pertama `{x: a.x-3, y: a.y-1.5}, dx+3, dy+1.5` untuk menutup celah ini secara parsial. Perbaikan: perbesar offset kompensasi (nilai `-3/-1.5` dan `+3/+1.5`) lewat pengukuran piksel manual di canvas uji sampai celah transparan hilang pada resolusi kanvas bawaan (`W`x`H` dari `config.js`), tanpa mengubah posisi piece lain (`last` cap tetap presisi, Requirement 1.4: dinding lain bergeser ≤1px).

Tidak ada aset baru untuk perbaikan ini; hanya tuning transform.

### 6. Rotasi 4 arah (`table`/`chair`)

#### Skema data

- `newItem(type, c, r, dir)` menggantikan parameter `flip` dengan `dir` (integer, dinormalkan `((dir % 4) + 4) % 4` — Requirement 4.9).
- `START_ITEMS`, `saveGame`, `loadGame`, `window.PR_GAME.state` memakai field `dir` menggantikan `flip`.
- Migrasi di `loadGame`:

```js
function migrateDir(i) {
  if (Number.isInteger(i.dir)) return ((i.dir % 4) + 4) % 4;           // Req 6.3
  if (typeof i.flip === 'boolean') return i.flip ? 1 : 0;               // Req 6.1, 6.2 — lihat Direction_Mapping di bawah
  return 0;                                                             // Req 6.5
}
```

#### Direction_Mapping dan migrasi flip->dir

Rendering lama: `drawProp` memakai satu sprite `table`/`chair` dan melakukan `ctx.scale(-1,1)` bila `flip` benar. Sprite lama digambar menghadap arah tetap (mirip "kanan-bawah", +c) ketika `flip=false`; mirror horizontal membuatnya tampak menghadap +r ("kiri-bawah") ketika `flip=true` — ini konsisten dengan komentar di `START_ITEMS` lama (`chair c:1,r:1, flip:true // faces +c ... toward table at (2,1)` dan `chair c:1,r:2, flip:false // faces +r`). Membaca komentar tersebut secara literal: `flip:true` -> menghadap +c, `flip:false` -> menghadap +r. Mapping arah baru (sesuai Glossary Direction_Mapping requirements.md: 0=+c, 1=+r, 2=-c, 3=-r) sehingga migrasi:

| Legacy flip | Orientasi visual lama | dir baru |
|---|---|---|
| `true`  | menghadap +c | 0 |
| `false` | menghadap +r | 1 |

`START_ITEMS` baru (Requirement 4.8 — kursi (1,1) hadap +c, kursi (1,2) hadap +r, setara tampilan sebelumnya):

```js
const START_ITEMS = [
  { type: 'table', c: 2, r: 1, dir: 0 }, { type: 'table', c: 1, r: 3, dir: 0 },
  { type: 'chair', c: 1, r: 1, dir: 0 },   // menghadap +c, ke meja (2,1) — setara flip:true lama
  { type: 'chair', c: 1, r: 2, dir: 1 }    // menghadap +r, ke meja (1,3) — setara flip:false lama
];
```

Meja memakai sprite simetris (`table_0..3` hampir identik secara visual di preview), jadi `dir:0` untuk kedua meja tetap konsisten dengan tampilan lama yang juga tidak membedakan arah meja secara visual.

#### Render

```js
const CHAIR_SPR = ['chair_0', 'chair_1', 'chair_2', 'chair_3'];   // index = dir, Req 4.2
const TABLE_SPR = ['table_0', 'table_1', 'table_2', 'table_3'];   // index = dir, Req 4.3
function furnitureSprite(type, dir) {
  const d = ((dir % 4) + 4) % 4;                                   // Req 4.9
  if (type === 'chair') return CHAIR_SPR[d];
  if (type === 'table') return TABLE_SPR[d];
  return spec(type).spr;                                           // tipe lain: satu sprite tetap, tidak berarah
}
```

`drawProp` tidak lagi menerima parameter `flip`/mirror untuk meja/kursi; pemanggil memilih nama sprite lewat `furnitureSprite` sebelum memanggil `drawProp(o, name, false)`. Karena setiap sprite `chair_0..3`/`table_0..3` adalah gambar nyata (bukan mirror), anchor digambar sama seperti sekarang: `drawProp` tetap menaruh titik kaki pada `toScreen(o.c, o.r)` + offset `w*0.25` yang **tidak bergantung pada sprite spesifik** (Requirement 4.7) karena `w` berasal dari `spec(type).w`, konstan per tipe untuk ke-4 arah.

#### Rotate button

```js
btn(22, T().rotate, K.blue, () => { it.dir = ((it.dir ?? 0) + 1) % 4; saveGame(); }, !!it);
```

Berlaku untuk semua `it` terpilih di `CATALOG` (Requirement 4.6) — termasuk tipe tanpa sprite berarah (`plant_small`, dst.): `dir` tetap berubah dan tersimpan, namun `furnitureSprite` untuk tipe tersebut selalu mengembalikan `spec(type).spr` yang sama untuk semua `dir` (tidak ada efek visual, sesuai Requirement 4.3 yang hanya menuntut rotasi visual untuk table/chair).

### 7. Pintu di tengah dinding kiri

`drawDoor()` memakai `vtx(0, 4, 'L')` dan `vtx(0, 3, 'T')` untuk titik tengah — ini **sudah** di batas r=3/r=4. Requirement 5.1 minta batas r=2/r=3. Perubahan satu baris:

```js
function drawDoor() {
  const m = A.props.door_closed, sc = G.DOOR_H / m.h, a = vtx(0, 3, 'L'), b = vtx(0, 2, 'T'), mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2;
  ctx.drawImage(A.img.door_closed, mx - m.foot[0] * sc, my - m.foot[1] * sc, m.w * sc, m.h * sc);
}
```

`vtx(0,4,'L')` → `vtx(0,3,'L')`, `vtx(0,3,'T')` → `vtx(0,2,'T')` (menggeser pusat pintu satu baris ke tengah `G.R=5` baris, yaitu batas antara r=2 dan r=3). `sc`, `m.foot`, `G.DOOR_H` tidak berubah (Requirement 5.2, 5.3). Panggilan `leftRun(0, WALLS.left); drawDoor();` tetap pada urutan yang sama di `drawRoom()` (Requirement 5.4: Door setelah Left_Wall, dan perabot digambar belakangan di loop `items`).

## Data Models

```ts
// Item perabot tersimpan (menggantikan { type, c, r, flip: boolean })
interface PlacedItem {
  uid: number;
  type: string;   // key di CATALOG
  c: number;
  r: number;
  dir: 0 | 1 | 2 | 3;   // Furniture_Direction, dinormalkan (d % 4 + 4) % 4
}

// Legacy save (dibaca saat migrasi, tidak ditulis lagi)
interface LegacyPlacedItem { type: string; c: number; r: number; flip?: boolean; }

// Metadata sprite outdoor/furniture baru (assets/processed/outdoor/outdoor.json)
interface OutdoorSpriteMeta { file: string; w: number; h: number; foot: [number, number]; }
```

`Save_Data` (`localStorage` key `pr_save_v1`) tetap `{ coins, level, exp, items: PlacedItem[] }`; hanya bentuk tiap elemen `items` yang berubah dari `flip` ke `dir`.

## Error Handling

- **Sprite outdoor gagal dimuat**: `safeSprite()` membungkus setiap panggilan gambar individual dengan `if (A.img[name])` + `try/catch`; kegagalan satu sprite tidak menghentikan `drawOutdoor()` atau `drawRoom()` (Requirement 3.8).
- **Save lama tanpa `dir`/`flip`**: `migrateDir()` mengembalikan `0` sebagai default (Requirement 6.5), dipakai juga ketika `d.items` berisi campuran item lama dan baru.
- **`dir` di luar rentang** (korup secara manual atau bug lain): `furnitureSprite` dan tombol rotate menormalkan dengan `((dir % 4) + 4) % 4` di titik pembacaan, sehingga nilai negatif atau >3 tidak membuat indeks array sprite di luar batas.
- **Prop/wall sprite hilang pada sudut yang diperbaiki**: `drawBaseStrip` sudah punya fallback vektor (`if (!m || !im) { ... }`) yang dipertahankan; perubahan desain ini tidak menghapus fallback itu.

## Testing Strategy

**Unit test** (node, tanpa DOM — mengikuti pola `logic.js` yang sudah testable tanpa browser): ekstrak `migrateDir`, fungsi normalisasi dir, dan `furnitureSprite`/pemilihan nama sprite ke bentuk yang bisa diimpor murni (mis. dipindah ke `logic.js` atau diexport lewat `module.exports` tambahan di `play.js` seperti pola `window.PR_GAME`), supaya dapat diuji tanpa canvas.

- Contoh: `migrateDir({flip:false}) === 1`, `migrateDir({flip:true}) === 0`, `migrateDir({dir:2}) === 2`, `migrateDir({}) === 0`.
- Contoh: `START_ITEMS` baru menghasilkan orientasi chair (1,1)=0, (1,2)=1.
- Contoh skema: setiap entri `outdoor.json` punya `file`, `w>0`, `h>0`, `foot` berisi 2 angka.

**Property test** (tag format: `Feature: scene-visual-revision-2, Property N: ...`), jalankan ≥100 iterasi acak:

Lihat bagian Correctness Properties di bawah untuk daftar lengkap. Properti 1-7 dapat diuji murni tanpa canvas nyata (fungsi migrasi, normalisasi, pemetaan sprite, serialisasi JSON). Properti 8 (sprite gagal dimuat) diuji dengan mem-mock `A.img` di Node menggunakan stub `ctx` yang mencatat pemanggilan `drawImage`, menghapus entri acak dari `A.img`, lalu memastikan `drawOutdoor()` tidak melempar.

**Example/integration test** (manual atau script pixel-check terhadap canvas offscreen, 1-3 kasus, bukan PBT): celah sudut (1.1-1.4), tinggi dinding bata (2.1-2.5), urutan panggilan render (3.6, 3.7, 3.9), posisi pintu (5.1-5.4), skema metadata pipeline (3.5, 4.4), skema `PR_GAME.state` (6.7). Ini sesuai keputusan "Testable: example/edge-case" di prework — perilaku tidak bervariasi dengan input, jadi tidak cocok untuk PBT.

## Correctness Properties

*A property is a characteristic or behavior that should hold true across all valid executions of a system — essentially, a formal statement about what the system should do.*

### Property 1: Migrasi flip ke dir setara secara visual

Untuk semua item lama dengan `flip` boolean (dan tanpa field `dir`), memetakannya menghasilkan `dir` sama dengan 0 jika `flip` adalah `true` dan 1 jika `flip` adalah `false`, dan untuk semua item tanpa `dir` maupun `flip`, hasilnya selalu `dir = 0`.

**Validates: Requirements 6.1, 6.2, 6.5**

### Property 2: dir yang sudah ada tidak berubah oleh migrasi

Untuk semua integer `dir` pada rentang 0 sampai 3 yang sudah ada pada sebuah item, memuat ulang item tersebut (migrasi) menghasilkan nilai `dir` yang sama persis, terlepas dari ada atau tidaknya field `flip` pada item yang sama.

**Validates: Requirements 6.3**

### Property 3: Normalisasi dir selalu dalam rentang valid

Untuk semua bilangan bulat `d` (termasuk negatif dan lebih besar dari 3), menormalkan `d` menghasilkan nilai di rentang 0 sampai 3 yang kongruen dengan `d` modulo 4.

**Validates: Requirements 4.9**

### Property 4: Pemetaan arah ke sprite kursi dan meja bersifat total dan berbeda

Untuk semua `dir` pada rentang 0 sampai 3, memilih sprite kursi menghasilkan salah satu dari 4 nama sprite kursi yang berbeda sesuai Direction_Mapping, dan memilih sprite meja menghasilkan salah satu dari 4 nama sprite meja yang berbeda sesuai Direction_Mapping; untuk `dir` yang berbeda, nama sprite yang dihasilkan juga berbeda.

**Validates: Requirements 4.2, 4.3**

### Property 5: Rotasi menambah satu arah secara siklis untuk semua jenis perabot

Untuk semua jenis perabot di `CATALOG` (termasuk yang hanya memiliki satu sprite tetap) dan semua nilai `dir` awal pada rentang 0 sampai 3, menekan Rotate_Button pada item tersebut menghasilkan `dir` baru sama dengan `(dir + 1) mod 4`, dan memicu penyimpanan game.

**Validates: Requirements 4.5, 4.6**

### Property 6: Titik kaki sprite konsisten di semua arah

Untuk semua item perabot dan semua nilai `dir` pada rentang 0 sampai 3, titik layar tempat titik kaki sprite ditempatkan (dihitung dari `toScreen(c, r)` dan lebar `w` milik tipe item) sama persis untuk keempat nilai `dir`.

**Validates: Requirements 4.7**

### Property 7: Serialisasi menyimpan dir untuk setiap item

Untuk semua kumpulan item perabot acak (tipe, posisi, dan `dir` valid sembarang), menyimpan game lalu membaca representasi JSON yang dihasilkan menghasilkan setiap item dengan field `dir` yang nilainya sama dengan `dir` item aslinya sebelum disimpan.

**Validates: Requirements 6.4**

### Property 8: Render luar ruangan tahan terhadap sprite yang hilang

Untuk semua subset acak dari nama sprite Outdoor_Sprite yang dihapus/gagal dimuat sebelum render dipanggil, memanggil fungsi render Outdoor_Scene tidak melempar galat dan tetap menyelesaikan seluruh frame.

**Validates: Requirements 3.8**
