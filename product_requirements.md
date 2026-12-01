# 01 PRODUCT-REQUIREMENTS.md

## 1. Ringkasan Produk
**Pocket Restaurant** adalah *game* manajemen restoran bergaya isometrik *chibi* *portrait* berbasis *web/mobile* yang memadukan manajemen AFK/harian restoran, interaksi kunjungan *real-time* antar pemain, serta mode sampingan kompetitif **Duel Masak 2–4 Pemain** dan **Latihan Fisik (*Gym / Treadmill* 30 Detik)**. Judul aplikasi tetap menggunakan nama **Pocket Restaurant**, dengan dukungan dwibahasa (**ID** dan **EN**) untuk teks antarmuka dan katalog.

## 2. Kebutuhan Pengguna & Tujuan Utama
* **Pemain Kasual / AFK:** Dapat mengelola restoran secara santai, mengumpulkan koin & EXP, menata dekorasi, melihat komposisi di kulkas, serta menerima kunjungan tamu secara *real-time*.
* **Pemain Sosial & Komunitas:** Dapat mengunjungi restoran pemain lain, mengirim *quick emote* dan *chat bubble* yang memudar otomatis, membayar pesanan + memberi *tip*, saling bantu *request* komposisi (dengan *reward* 10% harga Market ke pemberi bantuan), serta merekrut/di-*hire* sebagai staf (via jalur pertemanan atau publik).
* **Pemain Kompetitif:** Dapat bermain **Duel Masak 2–4 Pemain** melalui *room* undangan (teman maupun publik *online*), menjalani *random menu roulette* dan *countdown*, serta meningkatkan *stamina_max* dan *stats* melalui **Latihan *Treadmill* 30 Detik**.
* **Administrator:** Dapat mengelola pengaturan global permainan dan keamanan melalui **Panel Admin** terlindungi PIN 6 digit (PIN *default* awal: `110966`).

## 3. Fitur & Kebutuhan Fungsional

### A. Autentikasi & Profil
* *Login* menggunakan akun Google (Supabase Auth).
* Menyimpan profil pemain: level, EXP, koin kas, token, bahasa terpilih (`id` / `en`), *stats* aksi & gerak, `stamina_max`, jumlah sesi latihan fisik, waktu latihan terakhir, serta kostum.

### B. Tata Letak Restoran, Kulkas & Dekorasi
* **Tata Letak Awal:** Ruang makan (lantai kotak-kotak/*checkered*) dan dapur (kulkas, meja talenan, kompor) terhubung oleh jalur akses/pintu terbuka agar alur gerak tidak terkurung tembok penuh.
* **Kulkas Interaktif:** Mengklik kulkas menampilkan daftar komposisi yang sudah terbuka (*one-time unlock*—sekali dibuka tidak perlu dibuka ulang untuk resep yang sama), opsi beli di Market, atau *request* ke pemain lain (pemberi bantuan mendapat *reward* 10% dari harga Market).
* **Dekorasi & Auto-Lock:**
  * Memisahkan **dekorasi fungsional** (terbatas level/kapasitas) dan **dekorasi estetika** (tanaman, pajangan, jendela, dll. tanpa batasan jumlah).
  * Awal permainan memiliki **2 meja** dan **2 bangku** dengan *lock* otomatis **1 meja = 1 bangku** (di awal) dan **1 bangku = 1 NPC/tamu**.
  * *Milestone* level (misalnya tiap kelipatan 5 atau 6 level) membuka penambahan kapasitas/unit kompor, meja/bangku, serta meja/bangku multi-orang di tahap lanjut.

### C. Staf, Role & Persistensi Posisi
* **Aturan 1 Kompor = 1 Chef:** Setiap unit kompor hanya dapat diisi maksimal 1 chef aktif (bisa karakter sendiri atau karakter pemain lain).
* **Sistem Role & Jalur Hire:** Karakter dapat mengisi role di restoran (seperti *chef* di kompor atau *kasir*) melalui jalur **pertemanan** atau **publik**.
* **Stamina, Istirahat & Kunci Kontrak:** Stamina staf berkurang saat bekerja; saat habis (`0`), staf otomatis masuk mode istirahat untuk memulihkan stamina. Kontrak staf pemain lain memiliki durasi kunci minimal sebelum dapat dilepas/diganti.
* **Persistensi:** *Setup* staf, role, stamina, dan posisi di restoran tersimpan sehingga saat *logout* dan *login* ulang, posisi dan perannya kembali sesuai kondisi terakhir.

### D. Kunjungan Real-Time (Emote, Chat Bubble & Pembayaran + Tip)
* Tamu dapat berkunjung ke *room* restoran *real-time*, mengirim *quick emote*, dan mengirim **chat bubble** di atas kepala karakter yang otomatis memudar (*fade out*) setelah beberapa detik.
* Tamu dapat melakukan pembayaran pesanan ditambah **tip** yang masuk ke kas pemilik restoran.

### E. Mode Sampingan: Duel Masak (2–4 Pemain) & Latihan Gym (*Treadmill* 30 Detik)
* Akses menu **DUEL** dan **GYM** diposisikan rapi (di pojok kanan bawah layar) agar tampilan restoran utama tetap *clean*.
* **Duel Masak 2–4 Pemain:** *Room* undangan teman/publik *online*, *random menu roulette* setelah mulai, *countdown*, *tap-to-sprint*, *hold-to-cook* (menguras stamina; habis memicu jeda istirahat), penalti *idle* `2,5 detik` (reset *progress* langkah ke `0%` & lepas *lock* alat), serta antrean alat masak (pemain penalti masuk antrean paling belakang).
* **Latihan Gym (*Treadmill* 30 Detik):** Durasi 30 detik dengan pola ritme acak (5–10 detik per fase), *cooldown* antar sesi, dan kenaikan *milestone* `stamina_max` + *stats*.

### F. Panel Admin
* Dilindungi verifikasi PIN 6 digit (*default* awal: `110966`, di-*hash* di database, dilengkapi pembatasan percobaan gagal, dan dapat diganti).