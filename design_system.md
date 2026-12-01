# 02 DESIGN-SYSTEM.md

## 1. Arah Visual & Estetika
* **Gaya Seni:** Ilustrasi 2D isometrik *chibi* yang hangat dan ramah dengan *outline* gelap/cokelat tua yang tegas, proporsi karakter *chibi* berkepala besar, bayangan lembut di bawah karakter dan perabotan, serta orientasi layar **portrait** (*mobile-first*).
* **Keterbacaan Area Bermain:** Membedakan zona dapur dan ruang makan (lantai *checkered* pada area makan) dengan jalur penghubung terbuka serta penempatan tombol sampingan (**DUEL** & **GYM** di pojok kanan bawah) agar tidak menutupi aksi utama.

## 2. Palet Warna
| Token / Peran | Nilai Hex | Penggunaan |
| :--- | :--- | :--- |
| `--outline-ink` | `#2B1D14` | *Outline* tegas pada *badge*, tombol *glossy*, panel, dan kartu |
| `--bg-outer` | `#0D121A` | Latar luar bingkai *portrait* di layar *desktop* |
| `--paper-warm` | `#FFF9EF` | Permukaan *sheet* / modal / kartu informasi |
| `--dining-cream` | `#F8F4EC` | Ubin terang lantai *checkered* ruang makan |
| `--dining-dark` | `#2C3545` | Ubin gelap lantai *checkered* ruang makan |
| `--kitchen-warm` | `#EFE1C9` | Lantai hangat area dapur |
| `--accent-red` | `#E0432B` | Tombol aksi kompetitif / peringatan / *DUEL* |
| `--accent-mint` | `#209E6B` | Status aktif, konfirmasi, *GYM* / progres positif |
| `--accent-gold` | `#F0B429` | Mata uang koin, *highlight* *milestone* & *tip* |
| `--accent-blue` | `#2F77E8` | Aksi sosial, *chat bubble*, *request* & *EXP* |

## 3. Tipografi
* **Font Utama:** *Sans-serif* membulat/ramah *mobile* (`Trebuchet MS`, `Segoe UI`, `system-ui`, *sans-serif*) dengan bobot tebal (`700`–`900`) untuk angka nominal, level, label tombol, dan *chat bubble*.
* **Aturan Teks:**
  * Judul game selalu **Pocket Restaurant**.
  * *Chat bubble* di atas kepala karakter dibatasi singkat agar tidak menutupi *scene* dan memudar (*fade out*) otomatis setelah beberapa detik.
  * Seluruh label UI mendukung pergantian bahasa **ID** dan **EN** tanpa memecah tata letak tombol.

## 4. Komponen UI Utama
* **Top HUD:** *Badge* level + *bar* EXP di kiri atas, *pill* saldo koin & token di kanan atas, serta *switcher* bahasa (`ID`/`EN`).
* **Isometric Viewport:** Kanvas utama ruang makan & dapur isometrik, *floating chat bubble* / *emote*, serta tombol **DUEL** dan **GYM** di pojok kanan bawah.
* **Bottom Dock & Staff Strip:** Bar tombol aksi utama (**Dekor**, **Resep**, **Kulkas**, **Kostum**, dll.) di atas panel **Staff** horizontal dengan panah navigasi kiri/kanan dan *bar* stamina di tiap kartu karakter.
* **Sheet / Drawer Kontekstual:** Panel pop-up di atas *dock* bawah untuk membuka isi kulkas, daftar menu/resep, pengaturan dekorasi & *auto-lock*, manajemen staf/kontrak, serta interaksi kunjungan/chat/tip.