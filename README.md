# BRANGKAS 051 — Sex Money Murder

Aplikasi kas dan stok mingguan BRANGKAS 051. Bendahara mencatat setoran
member, Owner/Bendahara memverifikasi, lalu sistem mencatat XP, streak,
stok, atau kas secara atomik dan dapat diaudit.

## Aturan setoran

Periode berjalan **Jumat 00:00 sampai Kamis 23:59:59 WIB**.

| Metode | Jumlah resmi | Tujuan ledger |
| --- | ---: | --- |
| Daun Kanabis | minimal 100 | Item inventory `Daun Ganja` |
| Material | minimal 500 | Item inventory `Material` |
| Uang IC | minimal 25.000 | Ledger finansial |

Tidak ada batas atas setoran. Kelebihan di atas kuota mingguan menjadi
kredit member per metode dan otomatis menutup kuota minggu berikutnya
(auto lunas bila cukup, sebagian bila kurang, sisa kredit lanjut ke
minggu-minggu setelahnya).

Nama item inventory tujuan dapat diganti melalui `SystemSetting`
`contribution_item_daun_kanabis` dan `contribution_item_material`.
Approval gagal tertutup bila item atau kategorinya tidak cocok.

XP setoran tepat waktu 100, terlambat 50. Streak member yang tidak memenuhi
syarat direset saat periode ditutup; perilaku setoran terlambat mengikuti
setting `late_preserves_streak`.

## Teknologi

- Next.js 16, React 19, TypeScript
- PostgreSQL + Prisma 7
- Tailwind CSS 4
- Deploy Heroku melalui `Procfile`

## Menjalankan lokal

Prasyarat: Node.js 22 dan PostgreSQL.

```bash
npm ci
cp .env.example .env
```

Isi `.env`:

```dotenv
DATABASE_URL="postgresql://user:password@localhost:5432/brangkas_051"
AUTH_SECRET="ganti-dengan-random-minimal-32-karakter"
TZ="Asia/Jakarta"
```

Buat schema dan jalankan aplikasi:

```bash
npx prisma migrate deploy
npm run dev
```

Buka <http://localhost:3000>.

### Seed

Seed bersifat manual dan tidak berjalan saat deploy.

```bash
SEED_OWNER_PASSWORD='password-unik-12-sampai-128-karakter' \
SEED_BENDAHARA_PASSWORD='password-unik-lainnya' \
npm run db:seed
```

Password seed hanya wajib bila akun `owner051` atau `bendahara051` belum ada.
Seed tidak mengubah password akun yang sudah ada. Jangan memakai password
production untuk database lokal atau staging.

## Perintah pengembangan

```bash
npm run lint
npm run typecheck
npm test
npm run build
```

CI GitHub Actions menjalankan lint, typecheck, test, validasi Prisma,
migrasi ke PostgreSQL kosong, dan pemeriksaan bahwa hasil migrasi sama
dengan schema Prisma.

## Database dan migrasi

Perubahan schema berikutnya dibuat sebagai migrasi:

```bash
npm run db:migrate:dev -- --name nama_perubahan
npm run db:migrate:status
```

Jangan mengubah migration yang sudah ter-deploy. Buat migration baru untuk
perbaikan berikutnya.

Database lama yang sebelumnya dikelola dengan `prisma db push` ditransisikan
sekali oleh `scripts/migrate-release.mjs`: schema disinkronkan, baseline
`20261213000000_baseline` ditandai applied tanpa memutar ulang SQL-nya di atas
tabel live, lalu release berikutnya memakai `prisma migrate deploy`.

## Deploy Heroku

Config vars minimum:

- `DATABASE_URL`
- `AUTH_SECRET` unik, random, minimal 32 karakter
- `TZ=Asia/Jakarta`

Release phase menjalankan:

```bash
node scripts/migrate-release.mjs
```

Setelah deploy, periksa:

```text
GET /api/health
```

Owner/Bendahara juga dapat memeriksa kesesuaian stok, kas, setoran Uang IC,
dan XP terhadap ledger:

```text
GET /api/reports/reconciliation
```

## Fase 4: operasional Bendahara

Semua fitur Fase 4 berjalan di dalam aplikasi (dashboard), tanpa layanan
notifikasi eksternal dan tanpa konfigurasi tambahan.

- **Pengingat setoran di dashboard:** daftar member yang belum setor
  (PENDING) dan yang menunggu verifikasi (REVIEW) untuk periode berjalan,
  lengkap dengan deadline Kamis 23:59 WIB. Tampilannya menguat saat masuk
  jendela H-24 dan H-6 jam menjelang deadline.
- **Rekap periode sebelumnya di dashboard:** compliance %, total
  terverifikasi per metode, jumlah belum setor/menunggu verifikasi, dan
  top streak periode terakhir yang sudah berganti.
- **Bukti setoran:** form catat setoran menerima upload gambar bukti
  (JPEG/PNG/WebP) yang disimpan di PostgreSQL Heroku yang sama, atau URL
  bukti `https` sebagai alternatif. Gambar dikompres di browser sebelum
  upload (maksimal 1600px, JPEG), server menolak file di atas 1 MB dan
  memeriksa magic bytes. Total bukti dibatasi 700 MB, bukti terhapus
  otomatis setelah 90 hari, dan hanya Owner/Bendahara yang bisa membukanya
  dari antrean REVIEW.
- **Stok menipis & target kas:** alert stok di dashboard dengan ambang dari
  `SystemSetting` `low_stock_thresholds` (JSON, kunci nama item atau
  kategori; default AMMO 100, KEVLAR 5, MATERIAL 200, DAUN_KANABIS 100).
  Target kas mingguan dari `weekly_cash_target_ic`; nilai `0`
  menyembunyikan target di dashboard.
- **Denda** setoran terlambat/kurang masih menunggu keputusan aturan Owner
  dan belum diterapkan.

## Operasional dan keamanan

- Backup, restore, dan staging: [`docs/OPERATIONS.md`](docs/OPERATIONS.md)
- Rotasi secret/password production:
  [`docs/SECURITY-ROTATION.md`](docs/SECURITY-ROTATION.md)

Jangan commit `.env`, password, token, atau dump database. Repository pernah
mengandung secret lama di Git history, jadi rotasi production tetap wajib
meskipun kode saat ini sudah tidak memuatnya.
