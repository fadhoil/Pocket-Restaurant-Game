# 04 AI-AGENTS.md

## 1. Peran & Aturan Umum Agen AI
* **Identitas Proyek:** Seluruh fitur, dokumen, dan kode mengacu pada **Pocket Restaurant**.
* **Orientasi & Bahasa:** Utamakan tata letak *portrait* *mobile-first* dan pastikan teks antarmuka mendukung **ID** dan **EN** secara konsisten.
* **Kejujuran Teknis:** Jangan mengklaim aset 2D/3D ilustrasi akhir sudah ter-render penuh di dalam kode kanvas dasar; perlakukan aset visual *chibi* isometrik sebagai *sprite/asset* yang terpisah dari logika *game*.

## 2. Aturan Domain & Batasan Logika Wajib
Saat menulis atau memodifikasi kode maupun SQL, agen AI **wajib** mempertahankan aturan berikut:
1. **Dekorasi & Auto-Lock:**
   * Bedakan dekorasi fungsional (terbatas level/kapasitas) dan dekorasi estetika (tanpa batas jumlah).
   * Awal permainan: **2 meja** dan **2 bangku**, dengan *lock* otomatis **1 meja = 1 bangku** dan **1 bangku = 1 NPC/tamu**. Meja/bangku multi-orang hanya berlaku pada *milestone* lanjutan yang mendukung kapasitas tersebut.
2. **Kulkas & Komposisi:**
   * Klik kulkas membuka komposisi yang dimiliki pemain.
   * Pembukaan komposisi bersifat *one-time unlock*; bantuan *request* komposisi memberi *reward* **10%** dari harga Market kepada pemain yang membantu.
3. **Staf & 1 Kompor = 1 Chef:**
   * Maksimal **1 chef** per unit kompor (`uq_one_chef_per_stove`).
   * Penambahan kapasitas kompor mengikuti *milestone* kelipatan level (misalnya kelipatan 5 atau 6 level).
   * Mendukung karakter sendiri maupun pemain lain (jalur pertemanan atau publik), dengan stamina yang berkurang saat bekerja, otomatis istirahat saat stamina `0`, durasi kunci kontrak minimal sebelum dilepas/diganti, serta penyimpanan posisi & role saat *logout/login*.
4. **Kunjungan, Chat Bubble & Pembayaran + Tip:**
   * Mendukung *quick emote* dan *chat bubble* di atas kepala karakter yang memudar (*fade out*) otomatis setelah beberapa detik.
   * Mendukung pembayaran pesanan tamu + *tip* tambahan.
5. **Duel 2–4 Pemain & Gym 30 Detik:**
   * Tombol akses **DUEL** dan **GYM** ditempatkan rapi (di pojok kanan bawah) agar layar restoran tetap *clean*.
   * Duel 2–4 pemain mendukung undangan teman & publik *online*, *random menu roulette*, *countdown*, *tap-to-sprint*, *hold-to-cook* (stamina habis → istirahat), penalti *idle* `2,5 detik` (reset langkah ke `0%` & lepas *lock* alat), serta antrean alat (penalti masuk antrean paling belakang).
   * *Gym* menggunakan *treadmill* 30 detik dengan pola ritme acak 5–10 detik per fase.
6. **Keamanan PIN Admin:**
   * PIN *default* awal adalah `110966`, disimpan dalam bentuk *hash* (`crypt` / `pgcrypto`), diverifikasi/diganti lewat RPC `SECURITY DEFINER`, dan tidak pernah mengekspos *hash* PIN ke *client*.

## 3. Standar Kode & Perubahan
* **SQL & RPC:** Gunakan `CREATE OR REPLACE FUNCTION ... SECURITY DEFINER` dengan `SET search_path = public` dan validasi input (`auth.uid()`, saldo, status, kepemilikan) sebelum mengubah data.
* **TypeScript / UI:** Jaga *state* terpusat dan terprediksi, bersihkan *timer* (`setTimeout` / `setInterval`) dan *subscription* Supabase Realtime saat *unmount* untuk mencegah *memory leak*.
* **Perubahan Terarah:** Ubah hanya bagian yang diminta, sertakan migrasi SQL jika menambah tabel/kolom/RPC, dan hindari *placeholder* rahasia atau kredensial *hardcoded* di kode *client*.