# Tahap 2: restoran sungguhan (play.html)

`game.html` tetap halaman testing. Game sungguhan ada di `play.html`.

## Cara menjalankan
Di folder repo jalankan `python -m http.server 8000`, lalu buka `http://localhost:8000/play.html`. Jangan buka dengan klik ganda.

## Isi awal restoran (sama untuk setiap pemain)
- 2 meja makan, 2 kursi makan, 1 meja kasir, 1 kompor, 1 kulkas.
- Ruang 7 kolom x 5 baris. Area makan berlantai catur di kiri dan depan. Dapur 3x3 berlantai keramik di pojok kanan belakang, dipisah dinding bata dari area makan.
- Lantai dan dinding dari "asset model - wall and floor". Furnitur dari "asset model". Kompor dan kasir dari kompor.webp dan meja-kasir.webp.

## Alur yang sudah jalan
1. Pilih koki Cowok atau Cewek, tekan Mulai. Pilihan tersimpan.
2. Ketuk kompor: koki berjalan ke belakang kompor, memasak 4 detik (kompor berganti ke sprite panci), lalu membawa pesanan ke kasir sendiri.
3. Tiba di kasir: koin +10, EXP +8. Level naik tiap level x 50 EXP.
4. Ketuk lantai untuk berjalan. Dinding pemisah dapur tidak bisa ditembus.
5. Tombol Dekor, Resep, Mesin, Kostum baru menampilkan pesan "Segera hadir". Kartu Staf menampilkan koki pemain.

## Berkas
- `play.html`, `js/play.js` (adegan, tata letak, aturan), `js/logic.js` (pencarian jalur, kini mendukung grid tidak persegi dan dinding antar sel).
- Tata letak ada di bagian atas `js/play.js`: `OBJECTS` (posisi perabot), `WALLS` (potongan dinding), `KIT` (area dapur). Angka gameplay ada di `G`.
- `tools/extract_props.py` memotong sprite dari sheet mentah menjadi `assets/processed/props/*.png` dan `props.json`. Jalankan ulang jika sheet diganti. Perlu pillow, numpy, scipy.
- `tools/test_logic.js` menguji logika: `node tools/test_logic.js`.

## Catatan dan batasan
- Potongan dinding dipasang dengan transformasi miring supaya garis bawahnya mengikuti sisi grid. Dinding krem dan bata mencakup 3 sel, jendela dan pintu 2 sel. Jika ukuran ruang diubah, atur ulang `WALLS`.
- Kulkas memakai sprite yang bagian kanan bawahnya saya lukis ulang karena tertutup wastafel di sheet asli. Periksa tampilannya.
- Kursi masih punya satu goresan kecil di pojok kiri atas (sisa kaki kursi lain di sheet).
- Dinding pemisah menutupi benda di belakangnya (sisi area makan), sama seperti mockup.
- Carry hanya punya satu arah sprite, dipakai untuk semua arah jalan.

## Belum ada
Tamu NPC dan pesanan, staf tambahan, dekorasi yang bisa dipindah, kulkas interaktif, resep dan mesin, Supabase, login, duel, gym.
