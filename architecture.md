# 03 ARCHITECTURE.md

## 1. Gambaran Arsitektur
**Pocket Restaurant** menggunakan arsitektur *client-server* berbasis **Supabase** untuk *web/mobile*:
* **Client Layer (Web / Mobile Portrait):** Merender *scene* isometrik *chibi*, menangani input sentuh/klik (klik kulkas, pasang dekorasi, *chat bubble* + *fade*, kontrol duel *tap-to-sprint* / *hold-to-cook*, dan sesi *treadmill* 30 detik), serta menampilkan UI dwibahasa (`ID`/`EN`).
* **Auth & Realtime Layer (Supabase Auth + Supabase Realtime):**
  * Menangani *login* Google (`OAuth`).
  * Menyediakan *channel* *real-time* per restoran (`restaurant:{id}`) untuk kunjungan tamu, *quick emote*, *chat bubble*, dan pembaruan status pesanan/pembayaran, serta *channel* *room* untuk lobi & ronde Duel Masak 2–4 pemain.
* **Database & RPC Layer (PostgreSQL + RLS + `SECURITY DEFINER` RPC):**
  * Menyimpan data *authoritative* dan menjalankan transaksi sensitif secara atomik di sisi *server* agar saldo koin, *unlock* komposisi, *reward* 10% bantuan *request*, *auto-lock* dekorasi, batas 1 kompor = 1 chef, kunci kontrak staf, hasil duel, hasil *gym*, serta verifikasi/penggantian PIN Admin tidak mudah dimanipulasi dari *client*.

## 2. Struktur Direktori Proyek (Rekomendasi)
```text
pocket-restaurant/
├── docs/
│   ├── 01 PRODUCT-REQUIREMENTS.md
│   ├── 02 DESIGN-SYSTEM.md
│   ├── 03 ARCHITECTURE.md
│   └── 04 AI-AGENTS.md
├── supabase/
│   └── migrations/
│       ├── 001_schema_and_seed.sql
│       ├── 002_rls_policies.sql
│       └── 003_rpcs_and_admin_pin.sql
└── src/
    ├── i18n/
    │   ├── id.json
    │   └── en.json
    ├── lib/
    │   └── supabaseClient.ts
    ├── game/
    │   ├── isoRenderer.ts
    │   ├── decorLock.ts
    │   ├── staffManager.ts
    │   ├── visitRealtime.ts
    │   ├── duelEngine.ts
    │   └── gymTreadmill.ts
    ├── components/
    │   ├── TopHud.tsx
    │   ├── BottomDock.tsx
    │   ├── FridgeSheet.tsx
    │   ├── DecorSheet.tsx
    │   ├── StaffSheet.tsx
    │   ├── VisitChatPanel.tsx
    │   └── AdminPinModal.tsx
    └── App.tsx
```

## 3. Alur Data & Keterhubungan Komponen
1. **Inisialisasi Sesi:** Pemain *login* Google → mengambil `profiles`, `restaurants`, `placed_decor`, `staff_contracts`, `unlocked_ingredients`, dan `game_settings` → memuat *layout* restoran (termasuk posisi staf/role tersimpan dan *auto-lock* meja–bangku).
2. **Interaksi Kulkas & Komposisi:** Klik kulkas → buka `FridgeSheet` → beli komposisi via saldo koin atau kirim *request* ke pemain lain → saat disetujui, RPC membuka komposisi secara permanen dan memberikan `10%` harga Market ke penolong.
3. **Kunjungan & Transaksi Restoran:** Tamu masuk ke *channel* restoran → kirim *emote* / *chat bubble* (otomatis *fade out* di *client*) → bayar pesanan + *tip* melalui RPC `pay_visit_order` yang memotong saldo tamu dan menambah koin + EXP pemilik restoran.
4. **Mode Duel & Gym:**
   * *Gym:* Menjalankan sesi 30 detik (pola ritme acak 5–10 detik) lalu memanggil RPC `complete_gym_treadmill`.
   * *Duel (2–4 Pemain):* Mengelola *room* undangan (teman & publik *online*), menjalankan *random menu roulette* + *countdown*, mengeksekusi aturan *sprint*/*hold*/istirahat/penalti *idle* `2,5s`/antrean alat, lalu menyimpan rekap akhir ke `duel_matches` dan `duel_participants`.
5. **Panel Admin:** Memanggil RPC `verify_admin_pin` (PIN *default* `110966`) dan `change_admin_pin`; tabel `admin_security` tidak boleh dibaca langsung oleh *role* publik/anonim.