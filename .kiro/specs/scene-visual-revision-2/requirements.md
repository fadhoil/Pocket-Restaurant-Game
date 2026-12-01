# Requirements Document

## Introduction

Revisi visual kedua untuk scene restoran isometrik di `js/play.js`. Cakupan: menutup dua celah antara dinding dan lantai, mengembalikan dinding bata dapur belakang ke tinggi penuh, mengganti pemandangan luar ruangan vektor dengan sprite, menambah rotasi 4 arah untuk meja dan kursi, serta memindahkan pintu ke tengah dinding krem kiri.

Perubahan ini hanya menyentuh rendering. Logika game dan format data simpanan tetap kompatibel. Spec sebelumnya `wall-floor-visual-fix` tidak diubah.

Asumsi yang dicatat: partisi `WALLS.part` pada c=4 tetap berupa strip dasar rendah agar Chef tetap terlihat.

## Glossary

- **Scene_Renderer**: Kode rendering pada `js/play.js` yang menggambar lantai, dinding, pintu, pemandangan luar, perabot, dan Chef ke canvas.
- **Wall_Floor_Gap**: Celah piksel transparan yang memperlihatkan latar belakang di antara tepi bawah dinding dan tepi lantai.
- **Left_Corner_Gap**: Wall_Floor_Gap di sudut paling kiri dekat pintu.
- **Top_Corner_Gap**: Wall_Floor_Gap di sudut atas tempat dinding krem bertemu dinding belakang di dekat jendela.
- **Back_Brick_Wall**: Entri `WALLS.back` dengan `{s:4, n:3, spr:'wall_brick'}`, yaitu dinding bata dapur di belakang.
- **Partition_Wall**: Entri `WALLS.part` pada c=4 yang memisahkan area makan dan dapur.
- **Base_Strip**: Strip rendah setinggi `BASE_H` (24) yang digambar oleh `drawBaseStrip` sebagai pengganti badan dinding bata.
- **Full_Wall_Height**: Tinggi dinding `WALL_H` (128).
- **Outdoor_Scene**: Area di luar ruangan yang berisi rumput, jalan, trotoar, pohon, lampu jalan, bangku taman, dan tempat sampah, yang digambar oleh `tree()` dan `drawRoad()`.
- **Outdoor_Sprite**: Gambar PNG berlatar transparan hasil pemotongan dari `raw assets\env\outdoor.webp`, `grass.webp`, atau `plants.webp` dengan Python PIL.
- **Furniture_Direction**: Indeks bilangan bulat 0 sampai 3 yang menyatakan arah hadap meja atau kursi.
- **Direction_Mapping**: Pemetaan indeks arah ke sprite: 0 = kanan-bawah (+c), 1 = kiri-bawah (+r), 2 = kiri-atas (-c), 3 = kanan-atas (-r).
- **Chair_Sprite**: Salah satu dari 4 sprite kursi hasil pemotongan `raw assets\env\kursi-makan1.webp`, berurutan dari kiri ke kanan sesuai Direction_Mapping.
- **Table_Sprite**: Salah satu dari 4 gambar meja hasil pemotongan `raw assets\env\meja-makan1.webp`, satu per arah.
- **Rotate_Button**: Tombol "Putar" pada bilah dekorasi yang memutar perabot terpilih.
- **Save_Data**: Data JSON yang disimpan oleh `saveGame` dan dibaca oleh `loadGame`.
- **Legacy_Flip**: Field boolean `flip` pada item lama di Save_Data dan `START_ITEMS`.
- **Door**: Sprite `door_closed` yang digambar oleh `drawDoor` pada dinding krem kiri.
- **Left_Wall**: Dinding krem sepanjang c=0 (`WALLS.left`).
- **Game_Logic**: Perilaku non-visual: ekonomi, penempatan, pencarian jalur, memasak, level, dan validasi sel.

## Requirements

### Requirement 1: Menutup celah dinding dan lantai

**User Story:** Sebagai pemain, saya ingin dinding menyatu dengan lantai di semua sudut, agar ruangan tampak utuh tanpa celah.

#### Acceptance Criteria

1. THE Scene_Renderer SHALL menggambar sudut paling kiri dekat Door tanpa Left_Corner_Gap.
2. THE Scene_Renderer SHALL menggambar sudut atas tempat dinding krem bertemu dinding belakang di dekat jendela tanpa Top_Corner_Gap.
3. WHEN scene digambar pada resolusi kanvas bawaan, THE Scene_Renderer SHALL menghasilkan nol piksel latar belakang yang terlihat di dalam area 4 piksel di sekitar setiap sudut yang disebut pada kriteria 1 dan 2.
4. THE Scene_Renderer SHALL mempertahankan posisi dan ukuran lantai serta dinding lain agar tidak bergeser lebih dari 1 piksel dari posisi sebelum perubahan.

### Requirement 2: Dinding bata dapur setinggi penuh

**User Story:** Sebagai pemain, saya ingin dinding bata dapur belakang tampil setinggi penuh, agar dapur terlihat tertutup dan konsisten dengan dinding lain.

#### Acceptance Criteria

1. THE Scene_Renderer SHALL menggambar Back_Brick_Wall dengan Full_Wall_Height menggunakan `wallPiece`.
2. THE Scene_Renderer SHALL menggambar Back_Brick_Wall tanpa memanggil `drawBaseStrip`.
3. THE Scene_Renderer SHALL menggambar Partition_Wall sebagai Base_Strip melalui `drawBaseStrip`.
4. WHILE Chef berada di area dapur atau di sisi mana pun Partition_Wall, THE Scene_Renderer SHALL menampilkan Chef tanpa terhalang Partition_Wall.
5. WHEN Back_Brick_Wall digambar pada tinggi penuh, THE Scene_Renderer SHALL menyelaraskan tepi bawahnya dengan garis dasar dinding yang sama dengan potongan dinding lain pada baris r=0.

### Requirement 3: Pemandangan luar berbasis sprite

**User Story:** Sebagai pemain, saya ingin pemandangan luar berupa sprite bergaya gambar tangan, agar tampilan luar ruangan lebih kaya daripada bentuk vektor.

#### Acceptance Criteria

1. THE Outdoor_Sprite pipeline SHALL menghasilkan file PNG berlatar transparan dengan Python PIL dari `raw assets\env\outdoor.webp`, `raw assets\env\grass.webp`, dan `raw assets\env\plants.webp`.
2. THE Outdoor_Sprite pipeline SHALL menghasilkan sprite ubin jalan, lampu jalan, bangku taman, tempat sampah, dan ubin trotoar dari `outdoor.webp`.
3. THE Outdoor_Sprite pipeline SHALL menghasilkan sprite dasar rumput dari `grass.webp`.
4. THE Outdoor_Sprite pipeline SHALL menghasilkan sprite pohon dari `plants.webp`.
5. THE Outdoor_Sprite pipeline SHALL menyimpan hasil pemotongan di bawah `assets\processed` bersama metadata JSON yang memuat nama, lebar, tinggi, dan titik kaki setiap sprite.
6. THE Scene_Renderer SHALL menggambar rumput, jalan, trotoar, pohon, lampu jalan, bangku taman, dan tempat sampah dari Outdoor_Sprite.
7. THE Scene_Renderer SHALL menghapus pemakaian vektor `tree()` dan `drawRoad()` dari jalur render Outdoor_Scene.
8. IF sebuah Outdoor_Sprite gagal dimuat, THEN THE Scene_Renderer SHALL melewati penggambaran sprite tersebut dan melanjutkan render frame tanpa melempar galat.
9. THE Scene_Renderer SHALL menggambar Outdoor_Scene di belakang lantai, dinding, dan perabot.

### Requirement 4: Rotasi 4 arah untuk meja dan kursi

**User Story:** Sebagai pemain, saya ingin memutar meja dan kursi ke 4 arah, agar saya bisa menata ruang makan dengan lebih bebas.

#### Acceptance Criteria

1. THE Scene_Renderer SHALL menyimpan arah setiap meja dan kursi sebagai Furniture_Direction bernilai 0 sampai 3, menggantikan boolean flip.
2. THE Scene_Renderer SHALL menggambar Chair_Sprite sesuai Direction_Mapping untuk setiap kursi.
3. THE Scene_Renderer SHALL menggambar Table_Sprite sesuai Furniture_Direction untuk setiap meja, memakai 4 gambar apa adanya satu per arah.
4. THE Outdoor_Sprite pipeline SHALL menghasilkan 4 PNG kursi dan 4 PNG meja berlatar transparan dari `kursi-makan1.webp` dan `meja-makan1.webp`, dengan titik kaki pada koordinat y antara 540 dan 590 pada sheet sumber.
5. WHEN pemain menekan Rotate_Button dengan perabot terpilih, THE Scene_Renderer SHALL mengubah Furniture_Direction perabot tersebut menjadi (arah + 1) mod 4 lalu menyimpan game.
6. WHEN pemain menekan Rotate_Button, THE Scene_Renderer SHALL memutar semua jenis perabot dalam CATALOG, termasuk jenis yang hanya memiliki satu sprite.
7. WHEN item perabot dengan Furniture_Direction d digambar, THE Scene_Renderer SHALL menempatkan titik kaki sprite pada titik layar sel item yang sama untuk keempat nilai d.
8. THE Scene_Renderer SHALL menetapkan arah awal item pada `START_ITEMS` sehingga kursi (1,1) menghadap +c dan kursi (1,2) menghadap +r, setara dengan tampilan sebelum perubahan.
9. IF Furniture_Direction berada di luar rentang 0 sampai 3, THEN THE Scene_Renderer SHALL memakai nilai (d mod 4) yang dinormalkan ke rentang 0 sampai 3.

### Requirement 5: Pintu di tengah dinding kiri

**User Story:** Sebagai pemain, saya ingin pintu berada di tengah dinding krem kiri, agar fasad ruangan tampak seimbang.

#### Acceptance Criteria

1. THE Scene_Renderer SHALL menggambar Door berpusat pada batas antara baris r=2 dan r=3 di sepanjang Left_Wall.
2. THE Scene_Renderer SHALL menempatkan dasar Door pada garis dasar Left_Wall.
3. THE Scene_Renderer SHALL mempertahankan tinggi Door sebesar `DOOR_H` (104).
4. THE Scene_Renderer SHALL menggambar Door di atas Left_Wall dan di belakang perabot.

### Requirement 6: Kompatibilitas save dan logika game

**User Story:** Sebagai pemain, saya ingin save lama tetap berfungsi, agar progres saya tidak hilang setelah revisi visual.

#### Acceptance Criteria

1. WHEN `loadGame` membaca item dengan Legacy_Flip `false`, THE Scene_Renderer SHALL memetakan item tersebut ke Furniture_Direction yang menghasilkan orientasi tampilan setara dengan flip `false` sebelum perubahan.
2. WHEN `loadGame` membaca item dengan Legacy_Flip `true`, THE Scene_Renderer SHALL memetakan item tersebut ke Furniture_Direction yang menghasilkan orientasi tampilan setara dengan flip `true` sebelum perubahan.
3. WHEN `loadGame` membaca item yang sudah memiliki Furniture_Direction, THE Scene_Renderer SHALL memakai nilai tersebut tanpa perubahan.
4. WHEN `saveGame` dipanggil, THE Scene_Renderer SHALL menulis Furniture_Direction pada setiap item di Save_Data.
5. IF Save_Data memuat item tanpa Furniture_Direction dan tanpa Legacy_Flip, THEN THE Scene_Renderer SHALL memakai Furniture_Direction 0.
6. THE Scene_Renderer SHALL mempertahankan perilaku Game_Logic yang sama dengan sebelum perubahan, termasuk `validCell`, penempatan, penjualan, pencarian jalur Chef, dan ekonomi.
7. THE Scene_Renderer SHALL mempertahankan hook uji `window.PR_GAME.state` dengan field `items` yang memuat `type`, `c`, `r`, dan arah.
