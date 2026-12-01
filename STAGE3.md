# Tahap 3: perapian ruang, UI dari sheet, area luar, fitur Dekor

Jalankan seperti sebelumnya: `python -m http.server 8000`, buka `http://localhost:8000/play.html`.
Setelah mengekstrak zip, jalankan sekali `python tools/extract_props.py` dan `python tools/extract_ui.py` jika kamu mengganti sheet. Hasilnya sudah ada di `assets/processed`.

## Perubahan tampilan
- Lantai kini hanya permukaan atas ubin (diamond 2:1), jadi semua ubin rata dan tidak ada celah atau bayangan antar jenis lantai. Ketebalan lantai digambar sekali di tepi depan ruangan.
- Dinding diratakan menjadi strip lurus lalu dipasang dengan transformasi miring. Ujung tiap potongan dipangkas supaya potongan berikutnya menyambung tanpa celah. Hanya ujung awal dan akhir yang menyimpan tutup dinding.
- UI memakai sheet UI: bar EXP dan bintang level, kantong koin dan gem, tombol Dekor/Resep/Mesin/Kostum (tombol Shop, Restaurant, Stats, Cook), bar masak, bar energi staf, tombol gear (ganti bahasa), panel Menu untuk katalog, tombol centang. Angka dan label bawaan sheet dihapus lalu ditulis ulang oleh game.
- Area luar: jalan besar dengan marka dan zebra cross di sisi pintu masuk (kiri atas), trotoar, rumput, pohon dan semak. Pohon dan semak digambar lewat kode karena belum ada sprite pohon.

## Fitur Dekor
1. Ketuk tombol Dekor: katalog terbuka (8 barang: meja, kursi, tanaman kecil, monstera, tanaman hias, papan menu, bak tanaman, etalase). Ketuk kartu untuk membeli. Koin awal 500.
2. Barang baru muncul di petak kosong terdekat dan langsung terpilih.
3. Ketuk barang lalu ketuk petak hijau untuk memindahkan. Tombol Putar membalik arah, Jual mengembalikan setengah harga, Katalog membuka lagi, Selesai keluar dari mode dekor.
4. Petak yang tidak boleh dipakai: area dapur, petak tempat koki berdiri di kompor dan kasir, petak yang akan memutus jalan koki ke kompor atau kasir.
5. Kompor, kulkas, dan kasir terkunci.
6. Tata letak, koin, EXP, dan level tersimpan di localStorage (kunci `pr_save_v1`).

## Berkas
- `js/play.js`: tata letak (`FIXED`, `START_ITEMS`, `WALLS`, `KIT`), katalog (`CATALOG`), angka gameplay (`G`).
- `tools/extract_props.py`: ubin lantai rata, strip dinding, perabot, dekor. `tools/extract_ui.py`: potongan UI, penghapus teks, bar dinamis.
- Sheet UI asli ada di `assets/ui/`. Sheet kompor dan kasir di `assets/env/`.

## Batasan
- Sprite pohon belum ada. Yang tampil digambar lewat kode.
- Jalan hanya dekorasi. Belum ada tamu yang datang dari jalan.
- Gem selalu 0. Tombol Resep, Mesin, Kostum masih "Segera hadir".
- Barang dekor hanya bisa diletakkan di area makan, satu barang per petak, dan bak tanaman serta etalase memakai satu petak.
- Sprite kursi masih punya satu goresan kecil di pojok kiri atas.

## Pembaruan (dinding bata, pintu, ubin baru)
- Dinding bata dapur memakai gambar `assets/env/dinding-bata.png` (susunan bata sudah sejajar). Dinding krem sisi kiri kini satu potongan utuh tanpa sambungan.
- Pintu masuk memakai pintu tertutup nomor 1 dari `assets/env/pintu.png`. Pintu dipasang di atas garis dasar dinding, tepat di atas ubin, di tengah batas baris 3 dan 4 (lihat `drawDoor` dan `G.DOOR_H` di `js/play.js`).
- Ubin dari `assets/env/ubin.png`: area makan memakai ubin catur hitam-krem, dapur memakai ubin krem. Untuk menukar jenis ubin, ubah kotak potong di `tools/extract_props.py` (`FLOORS`), lalu jalankan ulang skripnya.
