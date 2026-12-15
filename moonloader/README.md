# BRANGKAS 051 — MoonLoader Setoran v2

Fokus: catat setoran in-game, lempar langsung ke website.
Inventory/senjata/ammo tidak lagi fokus — cek SS brangkas OG di Discord.

## Cara pakai (simpel)

Habis setor di game, ketik salah satu:

```
/051 setor material 200
/051 setor marjun 100
/051 setor uang 25000
```

Nama cukup depan/belakang: `/051 setor deja material 250` (ambigu = ditolak, ulangi nama lengkap)

Setoran masuk antrean bendahara di website (dashboard > Setoran).
Bendahara approve = setoran tercatat, kelebihan item jadi kredit
auto-lunas minggu depan, uang IC masuk kas.

**Otomatis dari Logs:** buka dialog Logs Brankas — baris SIMPAN
Material/Marjun/Kas otomatis jadi calon setoran pending (dedupe,
tidak dobel). Bendahara tetap approve manual.

## Pasang

1. Copy `brangkas051-scanner.lua` ke folder `moonloader/`.
2. Pastikan library `samp.events` ada di `moonloader/lib/samp/`
   dan library `requests` terpasang.
3. Buat `moonloader/config/brangkas051.ini`:

```ini
api_url=https://storage-051-fd7f036af047.herokuapp.com/api/scan/ingest
api_key=<dari dashboard website > Scan Brangkas > buat kunci>
scanner_name=Nama_IC_Kamu
member_name=Nama_IC_Kamu
auto_send=1
```

Tiap bendahara pakai kunci + nama sendiri. Jangan bagikan file .ini terisi.

## Command lain

- `/051` ringkasan scan kas/log
- `/051 kirim` kirim scan kas (Money Vault + Logs) ke website
- `/051 reset` kosongkan scan
- `/051 debug` catat dialog ke `config/brangkas051-debug.log`

Script baca-saja: tidak mengirim perintah/keypress otomatis ke server.
