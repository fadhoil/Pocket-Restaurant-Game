# Implementation Plan: wall-floor-visual-fix

## Overview

Perubahan hanya pada rendering di `js/play.js` plus aset strip dasar baru, mengikuti design.md. Verifikasi akhir dilakukan secara visual di `play.html`.

## Tasks

- [x] 1. Dinding bata menjadi Base_Strip
  - [x] 1.1 Tambah aset dan entri `props.json`
    - Buat `wall_brick_base_l.png` dan `wall_brick_base_r.png` di `assets/processed/props/` (potongan dasar `wall_brick`)
    - Tambah entri `wall_brick_base_l` dan `wall_brick_base_r` di `assets/processed/props/props.json` (`file`, `w`, `h`=BASE_H, `cap`), mengikuti pola `wall_brick_l`/`wall_brick_r`
    - _Requirements: 4.1, 4.3_

  - [x] 1.2 Tambah `G.BASE_H` dan fungsi `drawBaseStrip` di `js/play.js`
    - Tambah `BASE_H: 24` pada objek `G` tanpa mengubah konstanta Geometry_G lain
    - Implementasikan `drawBaseStrip(side, a, dx, dy)` dengan fallback `quad` vektor jika sprite/entri belum termuat
    - _Requirements: 1.1, 1.2, 1.3, 3.4, 4.3, 4.4_

  - [x] 1.3 Cabangkan `leftRun`/`backRun` untuk segmen `wall_brick`
    - Segmen `spr === 'wall_brick'` memanggil `drawBaseStrip`; segmen lain tetap `wallPiece`
    - Pertahankan urutan sort, `vtx`, dan posisi pemanggilan di `drawRoom` (z-order sama); jangan ubah `WALLS`
    - _Requirements: 1.1, 1.4, 1.5, 2.1, 2.2, 2.3, 4.2_

  - [ ]* 1.4 Tulis unit test untuk `drawBaseStrip` dan percabangan
    - `drawBaseStrip` dipanggil untuk setiap segmen `wall_brick` di `WALLS.back` dan `WALLS.part`
    - Fallback ke `quad` saat `A.img['wall_brick_base_l']` undefined
    - Argumen `ctx.transform`/`drawImage` untuk Cream_Wall, `wall_window`, dan `drawDoor` sama dengan sebelumnya
    - _Requirements: 1.1, 1.2, 1.3, 2.1, 2.2, 2.3, 4.4_

- [x] 2. Tutup empat Corner_Gaps
  - [x] 2.1 Sesuaikan `vtx`, cap `wallPiece`/`drawBaseStrip`, dan lebar petak `drawFloor`
    - (a) sudut kiri dekat pintu, (b) sambungan dinding krem dan dinding belakang, (c) sudut atas dekat kompor, (d) ujung kanan Brick_Wall/Base_Strip rata dengan tepi Floor
    - Tanpa mengubah Geometry_G dan tanpa gap baru antar segmen
    - _Requirements: 3.1, 3.2, 3.3, 3.4, 3.5_

  - [ ]* 2.2 Tulis property test untuk sambungan segmen dinding
    - **Property 1: Sambungan antar segmen dinding tidak berubah setelah perbaikan gap**
    - **Validates: Requirements 3.5**

  - [ ]* 2.3 Tulis property test untuk path dan penempatan grid
    - **Property 2: Kemampuan path dan penempatan grid tidak berubah**
    - **Validates: Requirements 4.2**

- [x] 3. Checkpoint - Verifikasi visual di `play.html`
  - Buka `play.html` dan periksa: tidak ada celah di empat sudut; Brick_Wall hanya tampil sebagai Base_Strip di dinding belakang dapur dan sekat c=4; dinding krem, jendela, dan pintu identik dengan sebelumnya. Pastikan semua tes lulus, tanyakan kepada pengguna jika ada pertanyaan.
  - _Requirements: 5.1, 5.2, 5.3_

## Notes

- Tugas bertanda `*` bersifat opsional dan boleh dilewati.
- Tidak ada harness tes otomatis di proyek; tes opsional memerlukan penyiapan sederhana (mis. mock `ctx`).

## Task Dependency Graph

```json
{
  "waves": [
    { "id": 0, "tasks": ["1.1"] },
    { "id": 1, "tasks": ["1.2"] },
    { "id": 2, "tasks": ["1.3"] },
    { "id": 3, "tasks": ["1.4", "2.1"] },
    { "id": 4, "tasks": ["2.2", "2.3"] },
    { "id": 5, "tasks": ["3"] }
  ]
}
```
