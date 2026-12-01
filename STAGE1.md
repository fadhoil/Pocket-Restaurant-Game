# Tahap 1: layar awal dan mekanik koki

## Cara menjalankan
Buka terminal di folder repo, jalankan `python -m http.server 8000`, lalu buka `http://localhost:8000/game.html` di browser. Jangan buka file dengan klik ganda, karena browser memblokir pemuatan JSON dari file lokal.

## Alur yang sudah jadi
1. Layar awal: judul, pilihan Cowok atau Cewek (koki beranimasi idle), tombol Mulai, dan tombol bahasa ID/EN.
2. Dapur: ketuk lantai untuk berjalan. Ketuk KOMPOR untuk memasak selama 4 detik. Setelah selesai, koki membawa pesanan ke KASIR otomatis dan koin bertambah 10.
3. Pilihan gender dan bahasa tersimpan di localStorage. Tombol Ganti koki kembali ke layar awal.

## Pengujian NPC koki
- Tombol +NPC dan -NPC muncul di kiri atas adegan dapur selama `DEBUG: true` di `js/config.js`. Ubah ke `false` untuk rilis. Batas NPC ada di `MAX_NPC`.
- Tambahkan `?npc=3` di URL untuk memunculkan 3 NPC saat mulai.
- Lewat konsol browser: `PR_TEST.spawnChef('male')` (atau `'female'`, atau kosong untuk acak), `PR_TEST.removeChef()`, `PR_TEST.clearNpcs()`, `PR_TEST.npcCount()`, `PR_TEST.state()`.
- Perilaku NPC: berhenti sebentar, lalu memilih acak antara diam, berjalan ke sel acak, atau memasak lalu mengantar ke kasir. Aturan 1 kompor = 1 chef berlaku: NPC tidak memasak jika kompor dipakai, dan kasir juga satu per satu. Jika kompor sedang dipakai NPC, pemain melihat pesan "Sedang dipakai koki lain".
- Pemilihan aksi ada di `Logic.pickAction` dan sudah dites di `tools/test_logic.js`.
- Batasan: koki belum saling menghalangi, jadi bisa berdiri di sel yang sama. NPC memberi koin 0, hanya pemain yang menambah koin.

## Berkas baru
- `game.html`, `js/config.js` (angka dan teks), `js/logic.js` (isometrik dan pencarian jalur), `js/game.js` (render dan alur).
- `tools/process_sprites.py` mengubah sheet mentah di `assets/character` menjadi sheet transparan seragam di `assets/processed`. Jalankan ulang jika sprite diganti. Perlu pillow, numpy, scipy.
- `tools/test_logic.js` menguji konversi grid ke layar dan pencarian jalur: `node tools/test_logic.js`.

## Temuan pada aset
- Berkas atlas JSON di `assets/character` tidak cocok dengan gambar aslinya: atlas menyebut sheet 1344x768 berformat png dengan frame 224x768, sedangkan gambarnya webp 1376x768 (cook cowok 2064x512, carry cewek 1679x937). Game memakai hasil proses, bukan atlas itu.
- Semua gambar punya latar putih tanpa alpha. Skrip menghapusnya.
- Sheet walk punya dua baris yang sama. Hanya baris pertama dipakai.
- Skala koki berbeda antar sheet (cook cowok paling besar). Skrip menyamakan lebar topi.
- Hanya ada arah front-right dan back-right. Arah kiri memakai cermin. Carry hanya punya satu arah, jadi dipakai untuk semua arah jalan.

## Belum ada (butuh aset tambahan)
- Sprite kompor dan kasir. Sekarang berupa kotak placeholder berlabel.
- Sprite dinding, meja, bangku, tamu, dan ikon pesanan.
- Pesanan yang dibawa memakai gambar nampan dari sheet carry. Belum ada gambar makanan terpisah.

## Belum dikerjakan (sesuai tahap berikutnya)
Supabase, login Google, tamu NPC, staf, kulkas, dekorasi, duel, gym, dan panel admin.
