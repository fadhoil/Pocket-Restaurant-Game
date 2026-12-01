# Requirements Document

## Introduction

Perbaikan visual pada rendering ruangan restoran di `play.html` (kode `js/play.js`). Ada dua tujuan: (1) dinding bata dapur belakang dan sekat dapur/ruang makan dibuat tembus pandang dengan hanya menyisakan strip dasar tipis di tepi lantai, dan (2) empat celah antara dinding dan lantai ditutup. Dinding krem kiri, jendela, dan pintu tetap utuh. Perubahan hanya bersifat rendering: logika game dan grid tidak berubah. Aset baru atau yang dimodifikasi (misalnya sprite strip dasar) diperbolehkan. Verifikasi dilakukan secara visual di `play.html`.

## Glossary

- **Room_Renderer**: Kode rendering ruangan di `js/play.js` (fungsi `drawFloor`, `wallPiece`, `vtx`, `leftRun`, `backRun`, `drawDoor`, `drawRoom`).
- **Brick_Wall**: Dinding bata, yaitu `WALLS.back` segmen `{s:4, n:3, spr:'wall_brick'}` (dinding belakang dapur) dan `WALLS.part` `{s:0, n:3, spr:'wall_brick'}` pada c=4 (sekat dapur/ruang makan).
- **Base_Strip**: Strip tipis setinggi dasar dinding yang digambar sepanjang tepi lantai di lokasi Brick_Wall, sehingga dinding tetap terbaca ada.
- **Cream_Wall**: Dinding krem kiri `WALLS.left` sepanjang c=0.
- **Window_Wall**: Dua segmen `wall_window` pada `WALLS.back` (`s:0` dan `s:2`).
- **Door**: Sprite `door_closed` yang digambar oleh `drawDoor`.
- **Floor**: Petak lantai yang digambar oleh `drawFloor`.
- **Gap**: Celah visual (piksel latar terlihat) antara dinding dan lantai.
- **Geometry_G**: Konstanta geometri TW=76, TH=38, WALL_H=128, SLAB=10, OX=202, OY=336.
- **Corner_Gaps**: Empat Gap berikut: (a) sudut paling kiri dekat dinding pintu, (b) pertemuan Cream_Wall dan dinding bata di sudut atas, (c) sudut atas dekat kompor, (d) ujung kanan Brick_Wall.

## Requirements

### Requirement 1: Dinding bata tembus pandang

**User Story:** As a pemain, I want dinding bata dapur menjadi tembus pandang, so that saya bisa melihat isi dapur tanpa terhalang dinding.

#### Acceptance Criteria

1. THE Room_Renderer SHALL menggambar Brick_Wall tanpa badan dinding.
2. THE Room_Renderer SHALL menggambar Base_Strip sepanjang tepi lantai di bawah setiap segmen Brick_Wall.
3. THE Room_Renderer SHALL menggambar Base_Strip dengan panjang yang sama dengan panjang segmen Brick_Wall (n=3 petak).
4. WHEN Room_Renderer menggambar sekat pada c=4, THE Room_Renderer SHALL menggambar objek dan chef dapur yang berada di belakang sekat tetap terlihat penuh.
5. THE Room_Renderer SHALL menjaga urutan penggambaran (z-order) Base_Strip sama dengan urutan penggambaran Brick_Wall sebelumnya.

### Requirement 2: Dinding krem, jendela, dan pintu tidak berubah

**User Story:** As a pemain, I want dinding krem, jendela, dan pintu tetap tampil seperti sekarang, so that tampilan sisi depan restoran tidak berubah.

#### Acceptance Criteria

1. THE Room_Renderer SHALL menggambar Cream_Wall dengan tinggi WALL_H penuh dan sprite `wall_cream` tanpa perubahan.
2. THE Room_Renderer SHALL menggambar Window_Wall dengan tinggi WALL_H penuh dan sprite `wall_window` tanpa perubahan.
3. THE Room_Renderer SHALL menggambar Door pada posisi layar yang sama dengan posisi sebelum perubahan.

### Requirement 3: Penutupan celah dinding dan lantai

**User Story:** As a pemain, I want tidak ada celah antara dinding dan lantai, so that ruangan terlihat menyatu.

#### Acceptance Criteria

1. THE Room_Renderer SHALL menutup Corner_Gaps (a) sampai (d) sehingga tidak ada piksel latar yang terlihat di antara dinding dan Floor.
2. THE Room_Renderer SHALL menutup Gap pada pertemuan Cream_Wall dengan dinding belakang di sudut atas tanpa menggandakan garis tepi sprite.
3. THE Room_Renderer SHALL menutup Gap di ujung kanan Brick_Wall, termasuk ujung kanan Base_Strip, hingga rata dengan tepi Floor.
4. THE Room_Renderer SHALL menggunakan Geometry_G tanpa mengubah nilai konstanta tersebut.
5. WHERE perbaikan Gap memerlukan penyesuaian perhitungan `vtx`, penanganan cap pada `wallPiece`, atau lebar petak pada `drawFloor`, THE Room_Renderer SHALL menerapkan penyesuaian tersebut tanpa memunculkan Gap baru pada sambungan antar segmen dinding.

### Requirement 4: Perubahan terbatas pada rendering

**User Story:** As a pengembang, I want perubahan terbatas pada rendering, so that perilaku game tidak berubah.

#### Acceptance Criteria

1. THE Room_Renderer SHALL membatasi perubahan kode pada `js/play.js` dan aset gambar.
2. THE Room_Renderer SHALL mempertahankan nilai `WALLS`, ukuran grid, dan aturan penempatan/jalur gerak yang ada.
3. WHERE Base_Strip memakai sprite baru, THE Room_Renderer SHALL memuat sprite tersebut melalui mekanisme pemuatan aset yang sudah ada.
4. IF sprite Base_Strip gagal dimuat, THEN THE Room_Renderer SHALL menggambar Base_Strip dengan bentuk vektor sebagai pengganti.

### Requirement 5: Verifikasi visual

**User Story:** As a pengembang, I want kriteria verifikasi visual yang jelas, so that perbaikan bisa dicek di `play.html`.

#### Acceptance Criteria

1. WHEN `play.html` dibuka, THE Room_Renderer SHALL menampilkan ruangan tanpa Corner_Gaps pada keempat lokasi yang disebut.
2. WHEN `play.html` dibuka, THE Room_Renderer SHALL menampilkan Brick_Wall sebagai Base_Strip saja pada kedua lokasi (dinding belakang dapur dan sekat c=4).
3. WHEN `play.html` dibuka, THE Room_Renderer SHALL menampilkan Cream_Wall, Window_Wall, dan Door identik dengan tampilan sebelum perubahan.
