# Requirements Document

## Introduction

Dokumen ini mendefinisikan fitur inti restoran Pocket Restaurant: kulkas interaktif, dekorasi (fungsional dan estetika) dengan auto-lock meja/bangku/tamu, staf (chef dan kasir) dengan aturan 1 kompor = 1 chef, stamina dengan istirahat otomatis, dan persistensi posisi serta role setelah reload. Game dibangun dengan vanilla JS, adegan isometrik di `js/play.js`, portrait mobile-first, UI dua bahasa (ID/EN) dan design token dari `design_system.md`. Penyimpanan memakai localStorage melalui lapisan data yang dapat diganti (Supabase di masa depan).

Di luar cakupan: Supabase, login Google, kunjungan real-time, Duel, Gym, Panel Admin. Kunci kontrak serta hire via teman/publik hanya berupa stub.

## Glossary

- **Game**: Aplikasi web Pocket Restaurant (vanilla JS).
- **Scene**: Adegan isometrik restoran yang dirender oleh `js/play.js`.
- **Data_Layer**: Antarmuka penyimpanan data pemain yang memiliki implementasi localStorage dan dapat diganti implementasi lain tanpa mengubah logika game.
- **Local_Store**: Implementasi Data_Layer berbasis localStorage.
- **Player**: Pemain yang memiliki satu restoran.
- **Level**: Bilangan bulat Player yang ditambah melalui EXP.
- **Coins**: Mata uang dalam game untuk membeli komposisi di Market.
- **Fridge**: Objek kulkas pada Scene di posisi `{id:'fridge', c:6, r:0}`.
- **Fridge_Panel**: Panel UI yang tampil saat Fridge diklik.
- **Ingredient**: Komposisi/bahan masakan yang memiliki id, nama ID/EN, dan harga Market.
- **Unlocked_Ingredient**: Ingredient yang sudah dimiliki Player secara permanen.
- **Market**: Bagian UI tempat Player membeli Ingredient dengan Coins.
- **Ingredient_Request**: Permintaan Ingredient ke pemain lain (stub).
- **Functional_Decor**: Dekorasi dengan batas jumlah: kompor, meja, bangku.
- **Aesthetic_Decor**: Dekorasi tanpa batas jumlah: tanaman, pajangan, jendela, dan sejenisnya.
- **Table**: Functional_Decor meja.
- **Chair**: Functional_Decor bangku.
- **Stove**: Functional_Decor kompor.
- **Guest**: NPC tamu yang menempati satu Chair.
- **Capacity_Table**: Tabel konfigurasi di `js/config.js` yang memetakan Level ke batas jumlah Stove, Table, dan Chair.
- **Staff**: Karakter yang mengisi Role di restoran.
- **Role**: Peran Staff, yaitu `chef` atau `cashier`.
- **Chef**: Staff dengan Role `chef` yang ditempatkan pada satu Stove.
- **Cashier**: Staff dengan Role `cashier`.
- **Stamina**: Nilai bilangan bulat 0 sampai `stamina_max` pada Staff.
- **Rest_Mode**: Status Staff yang memulihkan Stamina dan tidak bekerja.
- **Restaurant_State**: Data persisten Player: Level, Coins, Unlocked_Ingredient, dekorasi dan posisinya, Staff beserta Role, posisi, dan Stamina.
- **Language_Setting**: Nilai `pr_lang` (`id` atau `en`) yang dibaca lewat `store.get('pr_lang')`.
- **Stub**: Fungsi placeholder yang tampil di UI dan menampilkan pesan "segera hadir" tanpa mengubah Restaurant_State.

## Requirements

### Requirement 1: Lapisan Data yang Dapat Diganti

**User Story:** As a developer, I want a swappable data layer, so that Supabase can replace localStorage later without changing game logic.

#### Acceptance Criteria

1. THE Data_Layer SHALL menyediakan operasi `load`, `save`, dan `reset` untuk Restaurant_State.
2. THE Game SHALL mengakses Restaurant_State hanya melalui Data_Layer.
3. THE Local_Store SHALL menyimpan Restaurant_State di localStorage dengan satu kunci berawalan `pr_`.
4. WHEN Restaurant_State berubah, THE Game SHALL memanggil `save` pada Data_Layer dalam 1 detik.
5. IF Local_Store membaca data yang tidak valid atau rusak, THEN THE Local_Store SHALL memuat Restaurant_State awal dan mencatat peringatan di konsol.
6. IF localStorage tidak tersedia atau penuh, THEN THE Local_Store SHALL mempertahankan Restaurant_State di memori dan menampilkan pesan error dalam bahasa Language_Setting.

### Requirement 2: Kondisi Awal Restoran

**User Story:** As a new player, I want to start with a basic restaurant, so that I can begin playing immediately.

#### Acceptance Criteria

1. WHEN Player membuka Game tanpa Restaurant_State tersimpan, THE Game SHALL membuat Restaurant_State awal berisi 2 Table, 2 Chair, 1 Stove, dan 0 Guest.
2. THE Game SHALL menetapkan Level awal 1 dan Coins awal sesuai nilai di `js/config.js`.
3. THE Game SHALL menetapkan Unlocked_Ingredient awal sesuai daftar starter di `js/config.js`.

### Requirement 3: Kulkas Interaktif

**User Story:** As a player, I want to tap the fridge to see my ingredients, so that I know what I can cook.

#### Acceptance Criteria

1. WHEN Player mengetuk Fridge pada Scene, THE Game SHALL membuka Fridge_Panel.
2. THE Fridge_Panel SHALL menampilkan setiap Ingredient dengan nama dalam bahasa Language_Setting dan status terbuka atau terkunci.
3. WHEN Player menutup Fridge_Panel, THE Game SHALL kembali ke Scene tanpa kehilangan Restaurant_State.
4. THE Fridge_Panel SHALL menampilkan tombol beli di Market untuk setiap Ingredient yang terkunci.
5. THE Fridge_Panel SHALL menampilkan tombol Ingredient_Request untuk setiap Ingredient yang terkunci.
6. WHEN Player memilih tombol Ingredient_Request, THE Game SHALL menjalankan Stub Ingredient_Request.
7. THE Fridge_Panel SHALL muat dalam layar portrait selebar 360 px tanpa scroll horizontal.

### Requirement 4: Pembelian Ingredient di Market

**User Story:** As a player, I want to buy ingredients with coins, so that I can unlock more recipes.

#### Acceptance Criteria

1. WHEN Player memilih beli pada Ingredient terkunci dan Coins sama dengan atau lebih besar dari harga Market, THE Game SHALL mengurangi Coins sebesar harga Market dan menandai Ingredient sebagai Unlocked_Ingredient.
2. IF Coins lebih kecil dari harga Market, THEN THE Game SHALL menolak pembelian, mempertahankan Coins, dan menampilkan pesan koin tidak cukup dalam bahasa Language_Setting.
3. THE Game SHALL mempertahankan status Unlocked_Ingredient secara permanen setelah dibeli, termasuk setelah reload.
4. WHEN Ingredient sudah menjadi Unlocked_Ingredient, THE Game SHALL menolak pembelian ulang Ingredient yang sama dan mempertahankan Coins.
5. WHEN pembelian berhasil, THE Game SHALL memperbarui tampilan Coins dan Fridge_Panel dalam 500 ms.
6. WHEN Player memilih Ingredient_Request untuk Ingredient terkunci, THE Game SHALL menjalankan Stub reward 10 persen dari harga Market tanpa mengubah Coins.

### Requirement 5: Pemisahan Dekorasi Fungsional dan Estetika

**User Story:** As a player, I want to decorate freely while functional furniture stays limited, so that the restaurant stays balanced.

#### Acceptance Criteria

1. THE Game SHALL mengklasifikasikan setiap item dekorasi sebagai Functional_Decor atau Aesthetic_Decor dalam `js/config.js`.
2. THE Game SHALL mengizinkan penempatan Aesthetic_Decor tanpa batas jumlah.
3. WHEN Player menempatkan Functional_Decor dan jumlah item sejenis lebih kecil dari batas Capacity_Table untuk Level Player, THE Game SHALL menambahkan item tersebut ke Scene.
4. IF jumlah Functional_Decor sejenis sama dengan batas Capacity_Table untuk Level Player, THEN THE Game SHALL menolak penempatan dan menampilkan pesan batas kapasitas dalam bahasa Language_Setting.
5. IF Player menempatkan dekorasi pada petak yang sudah terisi atau di luar batas Scene, THEN THE Game SHALL menolak penempatan.
6. WHEN Player menaikkan Level melewati milestone di Capacity_Table, THE Game SHALL menaikkan batas Stove, Table, dan Chair sesuai Capacity_Table.

### Requirement 6: Auto-Lock Meja, Bangku, dan Tamu

**User Story:** As a player, I want tables, chairs, and guests to pair automatically, so that seating stays consistent.

#### Acceptance Criteria

1. WHEN sebuah Chair ditempatkan dan terdapat Table tanpa pasangan Chair, THE Game SHALL mengunci Chair tersebut ke Table itu sebagai satu pasangan.
2. THE Game SHALL mengizinkan maksimal 1 Chair per Table pada tahap awal.
3. WHEN sebuah Guest tiba dan terdapat Chair terkunci tanpa Guest, THE Game SHALL menempatkan Guest pada Chair tersebut.
4. THE Game SHALL mengizinkan maksimal 1 Guest per Chair.
5. IF tidak ada Chair terkunci yang kosong, THEN THE Game SHALL menahan Guest baru sampai Chair kosong tersedia.
6. THE Game SHALL membatasi jumlah Guest bersamaan sebesar jumlah Chair terkunci.
7. WHEN Table atau Chair dipindahkan atau dihapus, THE Game SHALL melepas pasangan terkait dan memindahkan Guest pada Chair itu ke status menunggu.

### Requirement 7: Staf, Role, dan Aturan 1 Kompor = 1 Chef

**User Story:** As a player, I want to assign chefs and a cashier, so that my restaurant operates.

#### Acceptance Criteria

1. THE Game SHALL mendukung Role `chef` dan `cashier` untuk Staff.
2. WHEN Player menugaskan Staff sebagai Chef pada Stove tanpa Chef aktif, THE Game SHALL menempatkan Chef pada Stove tersebut.
3. IF Stove sudah memiliki Chef aktif, THEN THE Game SHALL menolak penugasan Chef kedua dan menampilkan pesan Stove terisi dalam bahasa Language_Setting.
4. THE Game SHALL mengizinkan maksimal 1 Stove per Chef.
5. WHEN Player menugaskan Staff sebagai Cashier, THE Game SHALL menempatkan Staff pada posisi kasir di Scene.
6. WHEN Player melepas Staff dari Role, THE Game SHALL mengosongkan Stove atau posisi kasir yang ditempati Staff tersebut.
7. WHEN Player memilih opsi hire via teman atau publik, THE Game SHALL menjalankan Stub hire tanpa menambah Staff.
8. WHEN Player memilih opsi lepas pada Staff milik pemain lain, THE Game SHALL menjalankan Stub kunci kontrak tanpa mengubah Restaurant_State.

### Requirement 8: Stamina dan Istirahat Otomatis

**User Story:** As a player, I want staff to tire and rest automatically, so that work has a realistic rhythm.

#### Acceptance Criteria

1. WHILE Staff bekerja pada Role, THE Game SHALL mengurangi Stamina Staff sebesar laju kerja di `js/config.js` per detik.
2. WHEN Stamina Staff mencapai 0, THE Game SHALL mengubah Staff ke Rest_Mode secara otomatis.
3. WHILE Staff berada di Rest_Mode, THE Game SHALL menambah Stamina Staff sebesar laju pemulihan di `js/config.js` per detik.
4. WHEN Stamina Staff mencapai `stamina_max`, THE Game SHALL mengembalikan Staff ke Role sebelumnya.
5. THE Game SHALL menjaga Stamina dalam rentang 0 sampai `stamina_max`.
6. WHILE Staff berada di Rest_Mode, THE Scene SHALL menampilkan indikator istirahat pada Staff tersebut.
7. THE Scene SHALL menampilkan bar Stamina untuk setiap Staff.

### Requirement 9: Persistensi Posisi dan Role

**User Story:** As a player, I want my setup to survive a reload, so that I continue where I left off.

#### Acceptance Criteria

1. WHEN Player memuat ulang halaman, THE Game SHALL memulihkan Level, Coins, Unlocked_Ingredient, dekorasi beserta posisi petaknya, dan pasangan Table-Chair dari Data_Layer.
2. WHEN Player memuat ulang halaman, THE Game SHALL memulihkan posisi, Role, penugasan Stove, Stamina, dan status Rest_Mode setiap Staff.
3. WHEN Player memuat ulang halaman setelah jeda, THE Game SHALL menghitung pemulihan Stamina Staff di Rest_Mode berdasarkan selisih waktu, dibatasi pada `stamina_max`.
4. IF data tersimpan merujuk ke Stove, Chair, atau petak yang tidak ada, THEN THE Game SHALL melepas referensi tersebut dan memuat sisa data yang valid.

### Requirement 10: Lokalisasi ID/EN

**User Story:** As an Indonesian or English speaker, I want the UI in my language, so that I understand the game.

#### Acceptance Criteria

1. THE Game SHALL menampilkan seluruh teks UI fitur ini dalam bahasa sesuai Language_Setting.
2. WHEN Language_Setting berubah, THE Game SHALL memperbarui teks Fridge_Panel dan pesan UI dalam 500 ms tanpa reload.
3. IF kunci terjemahan tidak ditemukan untuk bahasa terpilih, THEN THE Game SHALL menampilkan teks bahasa Inggris untuk kunci tersebut.
4. THE Game SHALL menyimpan seluruh string UI fitur ini di `js/config.js` per bahasa.

### Requirement 11: Antarmuka Mobile-First

**User Story:** As a mobile player, I want a portrait layout with consistent styling, so that the game is comfortable to use.

#### Acceptance Criteria

1. THE Game SHALL menampilkan seluruh UI fitur ini pada orientasi portrait mulai lebar 360 px.
2. THE Game SHALL memakai warna, tipografi, dan radius dari design token di `design_system.md`.
3. THE Game SHALL menyediakan target sentuh minimal 44 x 44 px untuk setiap tombol interaktif.
4. WHEN Player mengetuk objek interaktif pada Scene, THE Game SHALL memberi umpan balik visual dalam 100 ms.
