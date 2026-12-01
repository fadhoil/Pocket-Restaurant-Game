# Implementation Plan: scene-visual-revision-2

## Overview

Bahasa implementasi: JavaScript (`js/play.js`) dan Python PIL (skrip pemotong sprite offline). Perubahan dibuat bertahap di satu file `js/play.js`, dimulai dari aset, lalu pemuatan, migrasi `dir`, pintu, dinding, celah, dan scene luar ruangan.

Proyek ini belum punya test harness. Semua sub-tugas properti bersifat opsional (`*`). Jika dikerjakan, tulis sebagai skrip Node mandiri tanpa framework, dengan `Math.random` untuk input acak, dan jalankan dengan `node`. Fungsi murni seperti `migrateDir` perlu bisa diakses dari Node (mis. `module.exports` kondisional).

## Tasks

- [x] 1. Skrip pemotong sprite dan aset
  - [x] 1.1 Tulis `tools/slice_outdoor.py`
    - Potong `grass_base`, `tree_a`, `road_straight`, `road_crossing`, `street_lamp`, `bench`, `trash_can`, `sidewalk` dari `raw assets/env/{grass,plants,outdoor}.webp`
    - Potong `chair_0..3` dari `kursi-makan1.webp` dan `table_0..3` dari `meja-makan1.webp`, kiri ke kanan, titik kaki y pada 540-590 di sheet sumber
    - Crop bounding-box alpha, tulis `assets/processed/outdoor/outdoor.json` berisi `{ name: { file, w, h, foot: [x,y] } }`
    - Exit dengan pesan error jika file sumber tidak ada
    - _Requirements: 3.1, 3.2, 3.3, 3.4, 3.5, 4.4_

  - [x] 1.2 Jalankan skrip dan periksa hasilnya
    - Jalankan `python tools/slice_outdoor.py`, pastikan PNG transparan dan `outdoor.json` terbuat di `assets/processed/outdoor/`
    - Periksa `outdoor.json`: tiap entri punya `file`, `w>0`, `h>0`, `foot` dua angka
    - _Requirements: 3.1, 3.5, 4.4_

- [x] 2. Muat sprite outdoor di `load()` pada `js/play.js`
  - Fetch `assets/processed/outdoor/outdoor.json` ke `A.outdoor`
  - Muat setiap sprite ke `A.img[nama]` di dalam `Promise.all`, mengikuti pola `A.props`
  - _Requirements: 3.5, 3.6_

- [x] 3. Migrasi `flip` ke `dir` dan tombol Putar
  - [x] 3.1 Ubah skema data ke `dir`
    - `newItem(type, c, r, dir)` dengan normalisasi `((d % 4) + 4) % 4`
    - Tambah `migrateDir` (dir ada -> pakai; `flip:true` -> 0; `flip:false` -> 1; lainnya -> 0) dan pakai di `loadGame`
    - `saveGame` dan `window.PR_GAME.state` menulis `dir`
    - Perbarui `START_ITEMS`: kursi (1,1) `dir:0`, kursi (1,2) `dir:1`, meja `dir:0`
    - _Requirements: 4.1, 4.8, 4.9, 6.1, 6.2, 6.3, 6.4, 6.5, 6.7_

  - [x] 3.2 Render sprite berarah dan tombol Putar
    - Tambah `furnitureSprite(type, dir)` dengan `CHAIR_SPR`/`TABLE_SPR`; tipe lain memakai `spec(type).spr`
    - Hapus mirror `ctx.scale(-1,1)` berbasis `flip` di `drawProp`; titik kaki tetap dari `toScreen(c, r)` dan `spec(type).w`
    - Tombol Putar: `it.dir = ((it.dir ?? 0) + 1) % 4; saveGame()` untuk semua item di `CATALOG`
    - _Requirements: 4.2, 4.3, 4.5, 4.6, 4.7, 6.6_

  - [ ]* 3.3 Tulis property test migrasi flip ke dir
    - **Property 1: Migrasi flip ke dir setara secara visual**
    - **Validates: Requirements 6.1, 6.2, 6.5**

  - [ ]* 3.4 Tulis property test dir yang sudah ada tidak berubah
    - **Property 2: dir yang sudah ada tidak berubah oleh migrasi**
    - **Validates: Requirements 6.3**

  - [ ]* 3.5 Tulis property test normalisasi dir
    - **Property 3: Normalisasi dir selalu dalam rentang valid**
    - **Validates: Requirements 4.9**

- [x] 4. Pindahkan pintu ke tengah dinding kiri
  - Di `drawDoor()` ganti `vtx(0,4,'L')` menjadi `vtx(0,3,'L')` dan `vtx(0,3,'T')` menjadi `vtx(0,2,'T')`
  - Biarkan `sc`, `m.foot`, `G.DOOR_H`, dan urutan panggilan di `drawRoom()` tidak berubah
  - _Requirements: 5.1, 5.2, 5.3, 5.4_

- [x] 5. Dinding bata belakang setinggi penuh
  - Di `backRun()` hapus cabang `wall_brick` -> `drawBaseStrip`; semua segmen `WALLS.back` memakai `wallPiece`
  - Jangan ubah `leftRun` agar `WALLS.part` tetap strip dasar
  - _Requirements: 2.1, 2.2, 2.3, 2.4, 2.5_

- [x] 6. Perbaiki celah dinding dan lantai
  - Left_Corner_Gap: tambah patch pengisi di ujung bawah `leftRun` (lebar `G.SLAB`, warna `capPatch.fill`)
  - Top_Corner_Gap: sesuaikan offset kompensasi piece pertama di `backRun` (nilai `-3/-1.5`, `+3/+1.5`) sampai celah hilang
  - Pastikan dinding dan lantai lain tidak bergeser lebih dari 1px
  - _Requirements: 1.1, 1.2, 1.3, 1.4_

- [x] 7. Scene luar ruangan berbasis sprite
  - [x] 7.1 Ganti `tree()`/`drawRoad()` dengan `drawOutdoor()`
    - Tambah `safeSprite` (cek `A.img[name]` + try/catch) dan `drawFootSprite`
    - `drawOutdoor()` menggambar rumput, trotoar, jalan, penyeberangan, pohon, lampu jalan, bangku, tempat sampah
    - Di `drawRoom()` ganti `ctx.drawImage(A.bg...); drawRoad(); sceneryBack();` dengan `drawOutdoor();` dan hapus `sceneryFront()`
    - Hapus `buildGrass`, `tree`, `bush`, `drawRoad`, `sceneryBack`, `sceneryFront`, `A.bg`
    - Sesuaikan posisi numerik agar susunan mirip tata letak lama
    - _Requirements: 3.6, 3.7, 3.8, 3.9_

  - [ ]* 7.2 Tulis property test render tahan sprite hilang
    - **Property 8: Render luar ruangan tahan terhadap sprite yang hilang**
    - **Validates: Requirements 3.8**

- [x] 8. Checkpoint visual
  - Buka `play.html`, periksa: tidak ada celah di sudut kiri dan atas, dinding bata belakang penuh, Chef tetap terlihat di balik partisi, pintu di tengah dinding kiri, scene luar tampil dari sprite, tombol Putar memutar meja/kursi 4 arah, save lama tetap termuat
  - Ensure all tests pass, ask the user if questions arise.

## Notes

- Tugas bertanda `*` opsional dan bisa dilewati; proyek belum punya test harness
- Setiap tugas merujuk requirement untuk keterlacakan
- Semua perubahan runtime ada di `js/play.js`; skrip Python hanya dijalankan manual
- Tugas 3 sampai 7 menyentuh `js/play.js`, jadi dijadwalkan di wave berbeda

## Task Dependency Graph

```json
{
  "waves": [
    { "id": 0, "tasks": ["1.1"] },
    { "id": 1, "tasks": ["1.2"] },
    { "id": 2, "tasks": ["2"] },
    { "id": 3, "tasks": ["3.1"] },
    { "id": 4, "tasks": ["3.2"] },
    { "id": 5, "tasks": ["3.3"] },
    { "id": 6, "tasks": ["3.4"] },
    { "id": 7, "tasks": ["3.5"] },
    { "id": 8, "tasks": ["4"] },
    { "id": 9, "tasks": ["5"] },
    { "id": 10, "tasks": ["6"] },
    { "id": 11, "tasks": ["7.1"] },
    { "id": 12, "tasks": ["7.2"] },
    { "id": 13, "tasks": ["8"] }
  ]
}
```
