# Design Document

## Overview

Perbaikan ini murni perubahan rendering di `js/play.js`. Dua dinding bata (`WALLS.back` segmen `s:4,n:3` dan `WALLS.part` segmen `s:0,n:3`) tidak lagi digambar sebagai badan dinding setinggi `WALL_H`, melainkan sebagai **base strip** tipis yang menempel di tepi lantai — sehingga area dapur di baliknya tetap terlihat. Selain itu, empat celah (`Corner_Gaps`) antara dinding dan lantai ditutup dengan penyesuaian kecil pada geometri penyambungan (`vtx`, cap pada `wallPiece`, atau lebar petak `drawFloor`). Tidak ada perubahan pada `WALLS`, grid, atau logika path/penempatan. `Cream_Wall`, `Window_Wall`, dan `Door` tidak disentuh.

## Architecture

Tidak ada komponen baru. Perubahan terjadi di dalam fungsi-fungsi yang sudah ada pada bagian "room" dari `js/play.js`:

```
drawRoom()
 ├─ drawFloor()                 // disesuaikan: lebar/tinggi petak agar rapat ke dinding (gap c/d)
 ├─ leftRun(0, WALLS.left)      // Cream_Wall — tidak berubah
 ├─ drawDoor()                  // tidak berubah
 ├─ backRun(WALLS.back)         // diubah: segmen 'wall_brick' -> drawBaseStrip, bukan wallPiece
 ├─ ... item/chef dining side ...
 ├─ leftRun(KIT.c0, WALLS.part) // diubah: segmen 'wall_brick' -> drawBaseStrip
 └─ ... item/chef kitchen side ...
```

Perubahan dipecah jadi dua mekanisme independen:

1. **Base strip untuk dinding bata** — fungsi baru `drawBaseStrip`, dipanggil dari `leftRun`/`backRun` sebagai pengganti `wallPiece` khusus untuk segmen bersprite `wall_brick`.
2. **Penutupan Corner_Gaps** — penyesuaian kecil pada `vtx`/`wallPiece`/`drawFloor` di titik sambungan, tidak mengubah geometri/asset dinding lain.

## Components and Interfaces

### 1. `drawBaseStrip(side, a, dx, dy)`

Fungsi baru di samping `wallPiece`. Menggambar strip dasar tipis sepanjang tepi lantai untuk segmen dinding bata, menggantikan body setinggi `WALL_H`.

```javascript
// strip dasar tipis pengganti badan dinding bata; menempel di tepi lantai, tinggi = BASE_H
function drawBaseStrip(side, a, dx, dy) {
  const name = 'wall_brick_base';
  const m = A.props[name + '_' + side], im = A.img[name + '_' + side];
  if (!m || !im) {                                   // 4.4 — fallback vektor jika sprite gagal dimuat
    const b = { x: a.x + dx, y: a.y + dy };
    quad(a, b, { x: b.x, y: b.y + G.BASE_H }, { x: a.x, y: a.y + G.BASE_H }, '#6B5544', K.ink);
    return;
  }
  const k = dx / m.w, d = G.BASE_H / m.h;
  ctx.save(); ctx.transform(k, dy / m.w, 0, d, a.x, a.y);
  ctx.drawImage(im, 0, 0, m.w, m.h, 0, 0, m.w, m.h); ctx.restore();
}
```

- `G.BASE_H` adalah konstanta tinggi strip dasar (baru, nilai kecil, mis. px setara dasar dinding bata saat ini — tidak mengubah `Geometry_G` yang sudah ada di Requirement 3.4, hanya menambah satu konstanta baru).
- `side`, `a`, `dx`, `dy` punya arti sama seperti parameter `wallPiece` (titik sudut acuan dan proyeksi arah sepanjang dinding), sehingga `leftRun`/`backRun` memanggilnya dengan argumen yang sama persis, hanya mengganti fungsi target untuk segmen `wall_brick`.
- Sprite `wall_brick_base_l` / `wall_brick_base_r` adalah aset baru (potongan dasar dinding bata saja). Dimuat lewat mekanisme pemuatan aset yang sudah ada: ditambahkan entrinya ke `assets/processed/props/props.json` lalu otomatis ikut termuat oleh loop `Object.entries(A.props)` di `load()` (`js/play.js` baris ~70-75). Tidak ada mekanisme pemuatan baru (Req 4.3).

### 2. `leftRun` / `backRun` — percabangan per segmen

```javascript
function leftRun(c, segs) {
  const o = segs.slice().sort((a, b) => b.s - a.s);
  o.forEach((sg, i) => {
    const a = vtx(c, sg.s + sg.n - 1, 'L'), dx = sg.n * G.TW / 2, dy = -sg.n * G.TH / 2;
    sg.spr === 'wall_brick' ? drawBaseStrip('l', a, dx, dy)
                             : wallPiece(sg.spr, 'l', i === 0, i === o.length - 1, a, dx, dy);
  });
}
function backRun(segs) {
  segs.forEach((sg, i) => {
    const a = vtx(sg.s, 0, 'T'), dx = sg.n * G.TW / 2, dy = sg.n * G.TH / 2;
    sg.spr === 'wall_brick' ? drawBaseStrip('r', a, dx, dy)
                             : wallPiece(sg.spr, 'r', i === 0, i === segs.length - 1, a, dx, dy);
  });
}
```

Logika pemilihan urutan (`sort`), titik sudut (`vtx`), dan posisi pemanggilan di dalam `drawRoom` tidak berubah — hanya menambah percabangan pada fungsi mana yang digambar per segmen. Ini menjaga z-order Requirement 1.5: base strip digambar persis di titik dalam urutan `drawRoom` tempat `wallPiece` untuk dinding bata sebelumnya digambar.

Karena body dinding bata tidak lagi digambar, objek/chef pada sisi dapur yang berada "di belakang" garis sekat `c=4` kini tidak tertutup apa pun di atasnya (Requirement 1.4) — ini konsekuensi langsung dari tidak adanya `wallPiece` setinggi `WALL_H` di posisi itu, bukan perubahan pada urutan item di `drawRoom`.

### 3. Penutupan `Corner_Gaps`

Empat celah yang diidentifikasi di `Glossary`:

| Gap | Lokasi | Penyebab saat ini | Perbaikan |
|---|---|---|---|
| (a) | ujung kiri bawah, dekat dinding pintu | `drawFloor` menggambar petak lantai sedikit di dalam outline (`w = G.TW*1.045+0.5`), sedangkan `leftRun` memulai dari `vtx(c, s+n-1, 'L')` tepat di tepi logis | perbesar faktor skala petak lantai paling kiri/terluar sedikit lagi, atau perpanjang `quad` slab (`drawFloor`, baris slab) agar menutup sampai ke garis dasar dinding kiri |
| (b) | pertemuan `Cream_Wall` dan dinding bata di sudut atas (c=0..?, r=0) | titik sambungan dua `wallPiece` run berbeda (`leftRun` vs `backRun`) bertemu di `vtx(0,0,...)` tanpa overlap | sesuaikan cap pertama (`first`) pada panggilan `backRun`/`leftRun` di sudut ini agar outline tidak dobel namun tidak ada celah 1px; jika perlu, geser titik awal `vtx` sebesar sub-pixel yang konsisten |
| (c) | sudut atas dekat kompor (pertemuan dua segmen `back`: window→brick di `s=4`) | segmen `wall_brick` sekarang berupa base strip pendek, sehingga sambungannya dengan segmen `wall_window` sebelahnya (yang masih full-height) perlu kombinasi cap lantai+strip baru | pastikan `drawBaseStrip` memulai tepat di titik akhir `cap` segmen window sebelumnya dengan `a` yang sama hasil `vtx`, tanpa offset tambahan |
| (d) | ujung kanan `Brick_Wall` (`back`, `s=4,n=3` berakhir di `c=6`) | `wallPiece`/`drawBaseStrip` terakhir memakai `last` flag yang memotong `cr` (cap kanan) tapi tepi lantai kanan (`drawFloor` kolom terakhir) tidak selalu match | perlebar/perpanjang strip dasar pada segmen terakhir (`last === true` → jangan potong cap kanan untuk strip dasar, karena strip tidak perlu cap join dengan segmen lain di situ) agar tepinya rata dengan tepi `Floor` |

Semua penyesuaian ini bersifat lokal: mengubah argumen yang dilempar ke `vtx`/`wallPiece`/`drawBaseStrip`/`drawFloor` di titik-titik sambungan tersebut, tanpa mengubah nilai konstanta `Geometry_G` (`TW`, `TH`, `WALL_H`, `SLAB`, `OX`, `OY` tetap, Req 3.4) dan tanpa mengubah `WALLS` (Req 4.2).

## Data Models

Satu entri baru di `assets/processed/props/props.json`, mengikuti pola `wall_brick_l`/`wall_brick_r` yang sudah ada:

```json
"wall_brick_base_l": { "file": "wall_brick_base_l.png", "w": <lebar>, "h": <BASE_H_px>, "cap": [<cl>, <cr>] },
"wall_brick_base_r": { "file": "wall_brick_base_r.png", "w": <lebar>, "h": <BASE_H_px>, "cap": [<cl>, <cr>] }
```

Konstanta baru di objek `G` (`js/play.js` baris 5):

```javascript
const G = { ..., BASE_H: 24 /* tinggi strip dasar dinding bata, px asset-space setara dasar wall_brick */ };
```

Tidak ada perubahan pada model data lain (`WALLS`, `FIXED`, `CATALOG`, save-game format).

## Error Handling

- **Sprite base strip gagal dimuat** (Req 4.4): `drawBaseStrip` memeriksa `A.props[name+'_'+side]` dan `A.img[name+'_'+side]`. Jika salah satu `undefined` (fetch/`loadImg` gagal atau entri belum ada di `props.json`), fallback menggambar jajaran genjang vektor sederhana (`quad`) setinggi `G.BASE_H` dengan warna solid, memakai titik sudut (`a`, `dx`, `dy`) yang sama — sehingga posisi tetap benar meski visual lebih sederhana.
- Tidak ada error handling baru untuk jalur lain; `wallPiece`, `vtx`, `drawFloor` tetap memakai asumsi data yang sama (semua `props.json` entries yang dirujuk ada) seperti sebelumnya.

## Correctness Properties

*A property is a characteristic or behavior that should hold true across all valid executions of a system—essentially, a formal statement about what the system should do. Properties serve as the bridge between human-readable specifications and machine-verifiable correctness guarantees.*

### Property 1: Sambungan antar segmen dinding tidak berubah setelah perbaikan gap

Untuk semua run dinding (`leftRun` atau `backRun`) dan untuk setiap dua segmen bersebelahan `sg[i]`, `sg[i+1]` dalam urutan penggambarannya, titik akhir geometris segmen `sg[i]` (dihitung dari `vtx` dan proyeksi `dx,dy`-nya) harus bertemu tepat dengan titik awal segmen `sg[i+1]`, baik sebelum maupun setelah penyesuaian penutupan `Corner_Gaps`.

**Validates: Requirements 3.5**

### Property 2: Kemampuan path dan penempatan grid tidak berubah

Untuk semua pasangan sel `(c1,r1)` dan `(c2,r2)` pada grid `G.C x G.R`, hasil `Logic.findPath` dan hasil `validCell`/`blockedSet` (dapat dilewati atau tidak) harus identik sebelum dan sesudah perubahan rendering dinding bata, karena `WALLS`, ukuran grid, dan himpunan `edges`/`FIXED` tidak diubah.

**Validates: Requirements 4.2**

## Testing Strategy

Proyek ini adalah kanvas 2D tanpa harness test otomatis yang ada; mayoritas acceptance criteria (tampilan visual, posisi piksel, kesamaan tampilan dinding krem/jendela/pintu) diverifikasi **manual di `play.html`** sesuai Requirement 5, bukan lewat automated test.

**Unit test (contoh konkret, cakupan kecil):**
- `drawBaseStrip` dipanggil (bukan `wallPiece` body-penuh) untuk setiap segmen `spr === 'wall_brick'` di `WALLS.back` dan `WALLS.part` — verifikasi lewat spy/mock pada fungsi gambar saat `drawRoom`/`backRun`/`leftRun` dieksekusi (Req 1.1–1.3).
- `drawBaseStrip` fallback ke `quad` vektor ketika `A.img['wall_brick_base_l']` bernilai `undefined` (Req 4.4).
- Posisi `drawDoor`, `leftRun(0, WALLS.left)` (Cream_Wall), dan segmen `wall_window` menghasilkan argumen `vtx`/transform yang sama sebelum-sesudah perubahan (Req 2.1–2.3) — bisa dibandingkan lewat snapshot nilai yang dilempar ke `ctx.drawImage`/`ctx.transform` (mock `ctx`).

**Property test (100+ iterasi, pada fungsi geometri murni, tanpa canvas):**
- **Property 1**: generate kombinasi acak segmen dinding (daftar `{s, n, spr}` valid tak tumpang-tindih) untuk `leftRun`/`backRun`, hitung titik sambungan tiap pasangan segmen bersebelahan via `vtx`+proyeksi, dan assert titik akhir segmen pertama sama (dalam toleransi sub-pixel) dengan titik awal segmen berikutnya.
- **Property 2**: generate pasangan sel acak dalam grid `7x5`, bandingkan hasil `Logic.findPath`/`validCell` terhadap snapshot hasil sebelum perubahan (atau terhadap implementasi referensi yang memakai `WALLS` yang sama) untuk memastikan tidak berubah.

Verifikasi visual (Req 5.1–5.3) tetap dilakukan manual dengan membuka `play.html` dan memeriksa keempat lokasi `Corner_Gaps` serta tampilan `Cream_Wall`/`Window_Wall`/`Door`.
