# BRANGKAS 051 Scanner (MoonLoader SA-MP)

Scan isi brangkas Averon Roleplay dari dialog in-game, kirim ke website
Brangkas 051. Dengan `auto_send=1`, scan lengkap terkirim otomatis.
Website menerapkan otomatis **hanya** bila kunci API diaktifkan
auto-apply di dashboard (default MATI, termasuk kunci lama) dan semua
pengaman lulus; selain itu scan masuk antrean review **PENDING**.

Script ini **baca-saja**: hanya membaca teks dialog yang sudah ditampilkan
server. Tidak ada perintah/keypress otomatis, tidak menggerakkan karakter.
Tetap cek rules Averon Roleplay soal script client sebelum memakai —
tanggung jawab pemakaian ada di pemain.

## Install

1. Pastikan MoonLoader terpasang di GTA SA kamu (folder `moonloader/`).
2. Salin `brangkas051-scanner.lua` ke folder `moonloader/`.
3. Buat kunci API di website: login bendahara/owner → **Dashboard →
   Scan Brangkas → Buat Kunci**. Kunci hanya ditampilkan sekali.
4. Buat file `moonloader/config/brangkas051.ini`:

   ```ini
   api_url=https://storage-051-fd7f036af047.herokuapp.com/api/scan/ingest
   api_key=b051_kunci_dari_dashboard
   scanner_name=Jack_North
   auto_send=1
   ```

   Contoh siap salin: `brangkas051.ini.example`. `auto_send=1` = kirim
   otomatis saat scan lengkap (jeda 8 detik tanpa dialog baru, supaya
   sempat membuka Logs); `auto_send=0` = manual `/scan051kirim`.

   Jangan bagikan file ini — siapa pun yang punya kunci bisa mengirim scan.
   Kunci bisa dicabut dari dashboard kapan saja. Aktifkan auto-apply hanya
   untuk kunci bendahara tepercaya: dashboard → Scan Brangkas → tombol
   **AUTO-APPLY OFF/ON** per kunci. Ada juga saklar global (kill switch)
   untuk mematikan semua auto-apply sekaligus.
5. Opsional tapi disarankan untuk kirim langsung dari game: library
   **lua-requests** (`requests`) di `moonloader/lib/`. Tanpa library ini,
   script menyimpan JSON dan kamu import manual di dashboard.
   **mimgui** opsional untuk jendela ringkasan `/scan051`.

## Cara pakai (urutan scan)

Di dalam game, buka dialog-dialog ini satu per satu (script membaca
otomatis setiap dialog yang muncul, chat memberi konfirmasi):

1. **Lemari Badside** — buka Page 1, lalu `>> Selanjutnya` ke Page 2
   (dan seterusnya bila bertambah).
2. **Weapon Brankas / Holster Family**.
3. **Bos Desk → Saldo Finansial** (Badside Money Vault: uang bersih + kotor).
4. **Logs Brankas** — buka halaman-halaman yang mau diimpor
   (`>> Selanjutnya`); baris duplikat otomatis dibuang di website.

Lalu:

| Command | Fungsi |
|---|---|
| `/scan051` | Ringkasan hasil scan (jendela ImGui / chat) |
| `/scan051kirim` | Kirim ke website via HTTPS |
| `/scan051simpan` | Simpan JSON ke `moonloader/config/brangkas051-scan.json` |
| `/scan051reset` | Kosongkan hasil scan |

Setelah terkirim, chat game menampilkan hasil dari website: otomatis
diterapkan, atau masuk review manual beserta alasan auto-apply tertahan.
Scan yang tertahan di-review di **Dashboard → Scan Brangkas** lalu
**Terapkan** atau **Tolak** seperti biasa.

## Pengaman auto-apply

Scan hanya otomatis diterapkan bila SEMUA lulus:

- Scan lengkap: Lemari semua halaman + Weapon Brankas + Saldo Finansial.
- Tidak ada item baru/belum dikenal, tidak ada item website yang hilang.
- Tidak ada item turun >50% (selisih absolut ≥10), tidak ada yang naik
  ekstrem >3x (kenaikan ≥100).
- Kas bersih berubah dalam batas maks(50% saldo, $50.000).
- Kunci auto-apply ON dan saklar global tidak dimatikan.

Gagal satu saja → PENDING + alasan tertulis di dashboard dan chat game.
Scan duplikat tetap ditolak; item hilang tidak pernah otomatis dinolkan.
Semua auto-apply tercatat audit `VAULT_SCAN_AUTO_APPLIED` + label kunci.

## Yang terjadi saat scan diterapkan

- Item ter-scan diset ke jumlah hasil scan (snapshot), selisihnya tercatat
  sebagai mutasi inventory `ADJUSTMENT` dengan referensi scan.
- Item yang tidak ikut ter-scan **tidak berubah** (scan sebagian aman).
- Item baru dibuat otomatis dengan kategori tebakan: Daun Ganja/Marijuana →
  DAUN_KANABIS, Material/Olahan Metal/Batu/Plastik → MATERIAL, Kevlar →
  KEVLAR, senjata → AMMO (tidak tampil ke publik), sisanya OTHER_EQUIPMENT.
  Slot senjata dobel (mis. 2× Baseball Bat) dijumlahkan.
- Uang bersih menyesuaikan saldo kas website (transaksi ADJUSTMENT
  terverifikasi); uang kotor dicatat sebagai item `Dirty Money`.
- Log brangkas diimpor dengan dedupe — scan ulang halaman yang sama tidak
  menggandakan log.
- Semua tercatat di audit log (`VAULT_SCAN_APPLIED` manual,
  `VAULT_SCAN_AUTO_APPLIED` otomatis).

## Fallback tanpa library requests

`/scan051simpan` (atau kirim gagal) menyimpan
`moonloader/config/brangkas051-scan.json`. Di website:
**Dashboard → Scan Brangkas → Import JSON**, pilih file itu, lalu review
dan terapkan seperti biasa. Contoh format: `sample-scan.json` di folder ini
(data dari screenshot 2026-12-15).

## Troubleshooting

- **Tidak ada konfirmasi chat saat dialog dibuka** — script belum termuat;
  cek `moonloader/moonloader.log`, pastikan file `.lua` di folder yang benar.
- **Kirim gagal 401** — `api_key` salah/sudah dicabut; buat kunci baru di
  dashboard dan update `.ini`, lalu restart game (config dibaca saat script
  mulai).
- **Item tidak terbaca** — format dialog server berubah; kirim screenshot
  dialognya ke pengembang untuk update parser (Lua + `src/lib/vault-scan.ts`
  memakai pola yang sama).
