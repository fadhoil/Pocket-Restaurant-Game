# Implementation Plan: Pocket Restaurant Game

## Overview

Bahasa implementasi: JavaScript (vanilla, tanpa bundler), sesuai `js/play.js` yang sudah ada. Logika murni ditaruh di file baru `js/data.js` dan `js/restaurant.js` (diekspor juga lewat `module.exports` bila `module` tersedia, supaya bisa dites dengan Node). `js/play.js` hanya memanggil fungsi murni lalu menggambar hasilnya. Tes memakai `node:test` dan `fast-check`, ditaruh di folder `tests/`. Urutan: konfigurasi, Data_Layer, logika murni (market, dekorasi, pairing, staff, stamina, sanitize), lokalisasi, lalu integrasi ke `play.js`.

## Tasks

- [ ] 1. Siapkan konfigurasi dan infrastruktur tes
  - Tambah ke `js/config.js`: `CONFIG.INGREDIENTS` (id, name id/en, price), daftar starter Ingredient, Coins awal, `CONFIG.CAPACITY_TABLE`, `STAMINA_MAX`, `STAMINA_WORK_RATE`, `STAMINA_RECOVER_RATE`, dan field `kind` ('functional' | 'aesthetic') pada setiap entri katalog dekorasi
  - Tambah ekspor kondisional (`if (typeof module !== 'undefined') module.exports = ...`) pada `js/config.js` agar bisa di-`require` dari tes
  - Buat `package.json` (bila belum ada) dengan devDependency `fast-check` dan skrip `"test": "node --test tests/"`
  - Buat folder `tests/` dengan satu tes asap yang memuat `CONFIG`
  - Tambahkan `<script>` untuk `js/data.js` dan `js/restaurant.js` di `play.html` sebelum `js/play.js`
  - _Requirements: 2.2, 2.3, 5.1, 8.1, 8.3, 10.4_

- [ ] 2. Implementasi Data_Layer
  - [ ] 2.1 Buat `js/data.js` berisi `DataLayer`, `LocalStore`, `isValidState`, dan `initialState()`
    - `LocalStore` memakai satu kunci `pr_state_v1`, fallback `_memory`, `console.warn` saat data rusak, dan callback `onStorageError` saat `setItem` gagal
    - `initialState()` menghasilkan 2 Table, 2 Chair, 1 Stove, 0 Guest, Level 1, Coins dan Unlocked_Ingredient dari `config.js`
    - Ekspor lewat `module.exports` bila tersedia
    - _Requirements: 1.1, 1.2, 1.3, 1.5, 1.6, 2.1, 2.2, 2.3_

  - [ ]* 2.2 Tulis property test round-trip Data_Layer
    - File: `tests/data.roundtrip.test.js`
    - **Property 1: Restaurant_State round-trip melalui Data_Layer**
    - **Validates: Requirements 1.1, 1.4, 4.3, 9.1, 9.2**

  - [ ]* 2.3 Tulis property test data rusak
    - File: `tests/data.corrupt.test.js`
    - **Property 2: Data rusak jatuh kembali ke state awal**
    - **Validates: Requirements 1.5**

  - [ ]* 2.4 Tulis unit test Data_Layer
    - File: `tests/data.unit.test.js`
    - Uji kondisi awal, kunci berawalan `pr_`, dan `setItem` yang melempar exception (state tetap di memori, callback error terpanggil)
    - _Requirements: 1.3, 1.6, 2.1, 2.2, 2.3_

- [ ] 3. Implementasi Fridge dan Market (logika murni)
  - [ ] 3.1 Buat `js/restaurant.js` dengan `isUnlocked`, `buyIngredient`, `requestIngredient`, dan `renderFridgePanelModel`
    - `buyIngredient` menolak dengan reason `not-enough-coins` atau `already-unlocked` tanpa mengubah state
    - `requestIngredient` adalah Stub: mengembalikan state yang sama dan `rewardPreview` 10 persen dari harga
    - `renderFridgePanelModel(state, lang)` mengembalikan struktur data (nama sesuai bahasa, status, tombol beli/minta hanya untuk Ingredient terkunci)
    - _Requirements: 3.2, 3.4, 3.5, 3.6, 4.1, 4.2, 4.3, 4.4, 4.6_

  - [ ]* 3.2 Tulis property test pembelian Ingredient
    - File: `tests/market.buy.test.js`
    - **Property 5: Pembelian Ingredient sesuai Coins**
    - **Validates: Requirements 4.1, 4.2**

  - [ ]* 3.3 Tulis property test pembelian ulang
    - File: `tests/market.rebuy.test.js`
    - **Property 6: Pembelian ulang Ingredient yang sudah terbuka adalah no-op**
    - **Validates: Requirements 4.4**

  - [ ]* 3.4 Tulis property test model Fridge_Panel
    - File: `tests/fridge.model.test.js`
    - **Property 3: Render Fridge_Panel konsisten dengan status Unlocked_Ingredient**
    - **Property 4: Buka/tutup Fridge_Panel tidak mengubah Restaurant_State**
    - **Validates: Requirements 3.2, 3.3, 3.4, 3.5**

- [ ] 4. Implementasi dekorasi fungsional vs estetika
  - [ ] 4.1 Tambah `capacityFor`, `cellIsFree`, `countOfType`, dan `canPlace` ke `js/restaurant.js`
    - Aesthetic_Decor tanpa batas, Functional_Decor dibatasi `CAPACITY_TABLE` menurut Level
    - Tolak petak terisi atau di luar batas grid
    - _Requirements: 5.1, 5.2, 5.3, 5.4, 5.5, 5.6_

  - [ ]* 4.2 Tulis property test kapasitas dekorasi
    - File: `tests/decor.capacity.test.js`
    - **Property 8: Penempatan dekorasi dibatasi tepat oleh klasifikasi dan kapasitas**
    - **Validates: Requirements 5.2, 5.3, 5.4, 5.6**

  - [ ]* 4.3 Tulis property test petak tidak valid
    - File: `tests/decor.cell.test.js`
    - **Property 9: Penempatan pada petak tidak valid selalu ditolak**
    - **Validates: Requirements 5.5**

- [ ] 5. Implementasi auto-lock Table, Chair, dan Guest
  - [ ] 5.1 Tambah `pairNewChair`, `seatGuest`, `unpair`, `hasChairPaired`, `guestOf`, dan `upsertGuest` ke `js/restaurant.js`
    - Jaga invariant: maksimal 1 Chair per Table, 1 Guest per Chair, Guest duduk tidak melebihi Chair terkunci
    - `unpair` melepas pasangan dan memindahkan Guest terkait ke status `waiting`
    - Pasangkan Guest yang menunggu saat Chair kosong tersedia
    - _Requirements: 6.1, 6.2, 6.3, 6.4, 6.5, 6.6, 6.7_

  - [ ]* 5.2 Tulis property test pairing Chair-Table
    - File: `tests/pairing.test.js`
    - **Property 10: Pemasangan Chair-Table menjaga invariant kardinalitas**
    - **Validates: Requirements 6.1, 6.2**

  - [ ]* 5.3 Tulis property test alokasi Guest
    - File: `tests/guest.seat.test.js`
    - **Property 11: Alokasi Guest ke Chair menjaga invariant kapasitas**
    - **Validates: Requirements 6.3, 6.4, 6.5, 6.6**

  - [ ]* 5.4 Tulis property test pelepasan pasangan
    - File: `tests/unpair.test.js`
    - **Property 12: Melepas Table/Chair membatalkan pasangan dan memindahkan Guest ke menunggu**
    - **Validates: Requirements 6.7**

- [ ] 6. Implementasi Staff dan Role
  - [ ] 6.1 Tambah `assignRole`, `unassign`, `hireStub`, dan `releaseContractStub` ke `js/restaurant.js`
    - Tegakkan 1 Stove = 1 Chef dan 1 Chef = 1 Stove (penugasan ulang mengosongkan Stove lama)
    - Cashier mengosongkan `stoveUid` sebelumnya dan mengisi `cashierSlot`
    - `unassign` mengosongkan slot yang ditempati
    - Kedua Stub mengembalikan state tanpa perubahan
    - _Requirements: 7.1, 7.2, 7.3, 7.4, 7.5, 7.6, 7.7, 7.8_

  - [ ]* 6.2 Tulis property test aturan 1 kompor = 1 chef
    - File: `tests/staff.chef.test.js`
    - **Property 13: Aturan 1 kompor = 1 chef dan 1 chef = 1 kompor**
    - **Validates: Requirements 7.2, 7.3, 7.4**

  - [ ]* 6.3 Tulis property test Cashier
    - File: `tests/staff.cashier.test.js`
    - **Property 14: Penugasan Cashier menempatkan Staff pada posisi kasir**
    - **Validates: Requirements 7.5**

  - [ ]* 6.4 Tulis property test pelepasan Role
    - File: `tests/staff.unassign.test.js`
    - **Property 15: Melepas Role Staff mengosongkan slot yang ditempatinya**
    - **Validates: Requirements 7.6**

  - [ ]* 6.5 Tulis property test Stub
    - File: `tests/stubs.test.js`
    - **Property 7: Stub Ingredient_Request dan Stub staf tidak mengubah state substantif**
    - **Validates: Requirements 3.6, 4.6, 7.7, 7.8**

- [ ] 7. Implementasi Stamina dan Rest_Mode
  - [ ] 7.1 Tambah `tickStamina`, `catchUpRest`, dan `renderStaffModel` ke `js/restaurant.js`
    - Stamina selalu di-clamp ke 0..`staminaMax`
    - Stamina 0 mengaktifkan Rest_Mode dan menyimpan `preRestRole`; `staminaMax` mengembalikan Role
    - `renderStaffModel` mengembalikan proporsi bar Stamina dan flag indikator istirahat
    - _Requirements: 8.1, 8.2, 8.3, 8.4, 8.5, 8.6, 8.7, 9.3_

  - [ ]* 7.2 Tulis property test peluruhan Stamina
    - File: `tests/stamina.work.test.js`
    - **Property 16: Peluruhan dan transisi Stamina saat bekerja**
    - **Validates: Requirements 8.1, 8.2**

  - [ ]* 7.3 Tulis property test pemulihan Stamina
    - File: `tests/stamina.rest.test.js`
    - **Property 17: Pemulihan dan transisi Stamina saat istirahat**
    - **Validates: Requirements 8.3, 8.4, 9.3**

  - [ ]* 7.4 Tulis property test rentang Stamina dan model render Staff
    - File: `tests/stamina.range.test.js`
    - **Property 18: Stamina selalu berada dalam rentang valid**
    - **Property 19: Render indikator Rest_Mode dan bar Stamina sesuai state**
    - **Validates: Requirements 8.5, 8.6, 8.7**

- [ ] 8. Implementasi sanitize dan pemulihan saat boot
  - [ ] 8.1 Tambah `sanitize(state)` dan `restoreState(saved, now)` ke `js/restaurant.js`
    - `sanitize` mereset `pairedTableUid`, `chairUid`, `stoveUid`, `cashierSlot` yang menunjuk uid tidak ada menjadi `null`, tanpa membuang entitas lain
    - `restoreState` memanggil `sanitize` lalu `catchUpRest` dengan selisih `savedAt`, dibatasi `staminaMax`
    - _Requirements: 9.1, 9.2, 9.3, 9.4_

  - [ ]* 8.2 Tulis property test sanitize
    - File: `tests/sanitize.test.js`
    - **Property 20: Data tersimpan dengan referensi tidak valid dibersihkan tanpa kehilangan data lain**
    - **Validates: Requirements 9.4**

- [ ] 9. Checkpoint - Ensure all tests pass
  - Ensure all tests pass, ask the user if questions arise.

- [ ] 10. Lokalisasi ID/EN
  - [ ] 10.1 Tambah string UI baru ke `TXT.id` dan `TXT.en` di `js/play.js` dan fungsi lookup dengan fallback Inggris
    - Cakup Fridge_Panel, Market, panel Staff, pesan error (`storageError`, `noMoney`, `noSpace`, `badCell`, `stoveBusy`), dan pesan Stub "segera hadir"
    - Lookup: `T()[key] ?? TXT.en[key]`
    - _Requirements: 10.1, 10.2, 10.3, 10.4_

  - [ ]* 10.2 Tulis property test lookup teks
    - File: `tests/i18n.test.js`
    - **Property 21: Lookup teks UI selalu mengembalikan string dan jatuh ke Inggris bila perlu**
    - **Validates: Requirements 10.1, 10.3**

- [ ] 11. Integrasi ke `js/play.js`
  - [ ] 11.1 Hubungkan boot, penyimpanan, dan loop stamina
    - Ganti penyimpanan Restaurant_State ke `DataLayer.load/save` lewat `scheduleSave()` dengan debounce 1000 ms; `store.get/set` hanya untuk `pr_lang`
    - Saat boot pakai `restoreState` atau `DataLayer.reset()`
    - Panggil `tickStamina` untuk setiap Staff di `update(dt)`
    - Tampilkan pesan error penyimpanan lewat callback `onStorageError`
    - _Requirements: 1.2, 1.4, 1.6, 2.1, 8.1, 8.3, 9.1, 9.2, 9.3_

  - [ ] 11.2 Tambah Fridge_Panel dan pembelian Market
    - Deteksi ketukan pada objek `fridge` di `tapWorld`, gambar panel dari `renderFridgePanelModel`, tombol Beli, Minta (Stub), dan tutup
    - Setelah pembelian perbarui Coins dan panel, tampilkan pesan koin tidak cukup bila ditolak
    - Muat di lebar 360 px tanpa scroll horizontal; tombol minimal 44 x 44 px
    - _Requirements: 3.1, 3.2, 3.3, 3.4, 3.5, 3.6, 3.7, 4.1, 4.2, 4.4, 4.5, 4.6, 11.1, 11.3_

  - [ ] 11.3 Hubungkan penempatan dekorasi, auto-lock, dan Guest
    - Panggil `canPlace` sebelum `st.items.push` di `buy()`, tampilkan pesan kapasitas/petak tidak valid
    - Panggil `pairNewChair` setelah Chair ditempatkan dan `unpair` sebelum memindah/menghapus Table atau Chair
    - Panggil `seatGuest` saat Guest tiba dan isi Chair kosong dari antrean menunggu
    - _Requirements: 5.2, 5.3, 5.4, 5.5, 5.6, 6.1, 6.3, 6.5, 6.7_

  - [ ] 11.4 Tambah panel Staff, bar Stamina, dan indikator istirahat
    - Tombol Assign ke Stove, Jadikan Cashier, Lepas, dan Hire (Stub), semua minimal 44 x 44 px
    - Gambar bar Stamina via `uiBar('energy', ...)` dan badge "Zzz" saat `restMode`
    - Pesan `stoveBusy` saat penugasan ditolak; umpan balik visual ketukan dalam 100 ms
    - _Requirements: 7.2, 7.3, 7.5, 7.6, 7.7, 7.8, 8.6, 8.7, 11.3, 11.4_

  - [ ]* 11.5 Tulis unit test kontrak tombol dan token desain
    - File: `tests/ui.contract.test.js`
    - Ekspor definisi kontrol dari `play.js` (atau helper di `restaurant.js`) dan uji lebar dan tinggi minimal 44 px; uji warna `CONFIG.COLORS` terhadap `design_system.md`
    - **Property 22: Target sentuh kontrol baru memenuhi ukuran minimum**
    - **Validates: Requirements 11.2, 11.3**

  - [ ]* 11.6 Tulis unit test kelengkapan katalog
    - File: `tests/catalog.test.js`
    - Setiap entri `CONFIG.CATALOG` punya `kind`; setiap `CONFIG.INGREDIENTS` punya `price`, `name.id`, `name.en`
    - _Requirements: 5.1, 10.4_

- [ ] 12. Final checkpoint - Ensure all tests pass
  - Ensure all tests pass, ask the user if questions arise.

## Notes

- Tugas bertanda `*` bersifat opsional dan bisa dilewati untuk MVP lebih cepat
- Setiap tugas merujuk requirement spesifik untuk keterlacakan
- Property test memakai `fast-check` dengan minimal 100 iterasi; tag tes: **Feature: pocket-restaurant-game, Property {nomor}: {judul}**
- Di luar cakupan: Supabase, login Google, kunjungan real-time, Duel, Gym, Panel Admin
- Tes render (Property 3 dan 19) menguji fungsi model berbentuk data, bukan Canvas

## Task Dependency Graph

```json
{
  "waves": [
    { "id": 0, "tasks": ["1"] },
    { "id": 1, "tasks": ["2.1", "3.1"] },
    { "id": 2, "tasks": ["2.2", "2.3", "2.4", "3.2", "3.3", "3.4", "4.1"] },
    { "id": 3, "tasks": ["4.2", "4.3", "5.1"] },
    { "id": 4, "tasks": ["5.2", "5.3", "5.4", "6.1"] },
    { "id": 5, "tasks": ["6.2", "6.3", "6.4", "6.5", "7.1"] },
    { "id": 6, "tasks": ["7.2", "7.3", "7.4", "8.1"] },
    { "id": 7, "tasks": ["8.2"] },
    { "id": 8, "tasks": ["9"] },
    { "id": 9, "tasks": ["10.1"] },
    { "id": 10, "tasks": ["10.2", "11.1"] },
    { "id": 11, "tasks": ["11.2"] },
    { "id": 12, "tasks": ["11.3"] },
    { "id": 13, "tasks": ["11.4"] },
    { "id": 14, "tasks": ["11.5", "11.6"] },
    { "id": 15, "tasks": ["12"] }
  ]
}
```
