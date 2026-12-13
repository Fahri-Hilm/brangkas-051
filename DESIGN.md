---
name: "BRANGKAS 051 — Sex Money Murder"
description: "Dark, gritty, industrial-grade gang treasury design system with near-black charcoal surfaces, blood-red accents, condensed uppercase headings, and tabular monospace telemetry."
---

## Overview

**BRANGKAS 051 — Sex Money Murder** adalah sistem desain untuk aplikasi web bendahara sindikat (*roleplay gang treasury*) dengan karakter **High-Contrast Industrial Brutalism**. Antarmuka dirancang untuk operator keuangan lapangan yang membutuhkan pembacaan cepat atas arus kas `$ IC`, kepatuhan setoran mingguan 39 anggota, serta pengawasan stok logistik dan kanabis.

Estetika utama bertumpu pada permukaan arang gelap (*near-black charcoal*) dengan tekstur *metal/pinstripe* halus, aksen merah darah (*blood red*) yang tegas untuk aksi utama dan peringatan kritis, serta sudut kartu tajam (`8px`). Tidak ada gradasi ungu/biru atau gaya SaaS generik; setiap elemen terasa seperti brankas baja dan buku kas taktis.

## Colors

Palet warna menggunakan dasar arang gelap (`#0D0D0D` dan `#191919`) untuk memaksimalkan kontras angka monospasi dan lencana status di ruangan redup, dipadukan dengan merah darah (`#A71924` / `#E32935`) sebagai warna komando utama.

- **Surface & Panels:** `#0D0D0D` sebagai kanvas utama, `#191919` untuk panel kartu, dan `#222222` untuk elevasi tertinggi atau baris hover.
- **Blood Red Accent:** `#A71924` untuk tombol utama dan penanda aktif, `#E32935` untuk sorotan kritis, batas bahaya, dan indikator tenggat waktu.
- **Semantic Status:** Hijau (`#22C55E`) khusus untuk status *COMPLETE*, kuning amber (`#F59E0B`) untuk *REVIEW*, oranye (`#F97316`) untuk *LATE*, dan abu-abu netral (`#9E9A97`) untuk *PENDING*.

```yaml
colors:
  surface: "#0D0D0D"
  on-surface: "#F2EFE9"
  surface-container-low: "#141414"
  on-surface-container-low: "#F2EFE9"
  surface-container: "#191919"
  on-surface-container: "#F2EFE9"
  surface-container-high: "#222222"
  on-surface-container-high: "#F2EFE9"
  on-surface-variant: "#9E9A97"
  primary: "#A71924"
  on-primary: "#F5F2F0"
  primary-container: "#410005"
  on-primary-container: "#FFDAD7"
  blood-bright: "#E32935"
  on-blood-bright: "#040404"
  blood-text: "#FF6B73"
  on-blood-text: "#0D0D0D"
  outline: "#524E4C"
  outline-variant: "#2E2C2B"
  status-complete: "#22C55E"
  on-status-complete: "#052E16"
  status-complete-container: "#0F291A"
  on-status-complete-container: "#86EFAC"
  status-review: "#F59E0B"
  on-status-review: "#1F1200"
  status-review-container: "#2B1D08"
  on-status-review-container: "#FDE68A"
  status-late: "#F97316"
  on-status-late: "#260D00"
  status-late-container: "#2D1608"
  on-status-late-container: "#FDBA74"
  status-pending: "#9E9A97"
  on-status-pending: "#0D0D0D"
  status-pending-container: "#242322"
  on-status-pending-container: "#D6D3D1"
```

## Typography

Sistem tipografi memadukan **Barlow Condensed** (huruf kapital padat) untuk tajuk komando dan judul bagian, **Commissioner** untuk keterbacaan label dan antarmuka berbahasa Indonesia, serta **Fira Code** untuk seluruh angka `$ IC`, berat gram/pcs, hitung mundur waktu WIB, dan ID transaksi dengan `tabular-nums`.

```yaml
typography:
  display-lg:
    fontFamily: "Barlow Condensed"
    fontSize: 36px
    fontWeight: 700
    lineHeight: 40px
    letterSpacing: 0.04em
  display-lg-mobile:
    fontFamily: "Barlow Condensed"
    fontSize: 28px
    fontWeight: 700
    lineHeight: 32px
    letterSpacing: 0.04em
  headline-lg:
    fontFamily: "Barlow Condensed"
    fontSize: 28px
    fontWeight: 700
    lineHeight: 32px
    letterSpacing: 0.04em
  headline-md:
    fontFamily: "Barlow Condensed"
    fontSize: 22px
    fontWeight: 700
    lineHeight: 26px
    letterSpacing: 0.04em
  headline-sm:
    fontFamily: "Barlow Condensed"
    fontSize: 18px
    fontWeight: 700
    lineHeight: 22px
    letterSpacing: 0.03em
  title-md:
    fontFamily: "Commissioner"
    fontSize: 15px
    fontWeight: 600
    lineHeight: 22px
    letterSpacing: 0em
  body-md:
    fontFamily: "Commissioner"
    fontSize: 14px
    fontWeight: 400
    lineHeight: 20px
    letterSpacing: 0em
  body-sm:
    fontFamily: "Commissioner"
    fontSize: 12px
    fontWeight: 400
    lineHeight: 18px
    letterSpacing: 0em
  label-lg:
    fontFamily: "Commissioner"
    fontSize: 13px
    fontWeight: 600
    lineHeight: 18px
    letterSpacing: 0.02em
  label-sm:
    fontFamily: "Commissioner"
    fontSize: 11px
    fontWeight: 600
    lineHeight: 14px
    letterSpacing: 0.05em
  mono-lg:
    fontFamily: "Fira Code"
    fontSize: 24px
    fontWeight: 700
    lineHeight: 28px
    letterSpacing: -0.02em
  mono-md:
    fontFamily: "Fira Code"
    fontSize: 14px
    fontWeight: 600
    lineHeight: 20px
    letterSpacing: 0em
  mono-sm:
    fontFamily: "Fira Code"
    fontSize: 12px
    fontWeight: 500
    lineHeight: 16px
    letterSpacing: 0em
```

## Layout & Spacing

Tata letak desktop menggunakan *persistent sidebar* (`240px`) di kiri dan area konten utama berbasis CSS Grid 12-kolom dengan jarak `16px` (`gutter-md`) hingga `24px` (`gutter-lg`). Pada perangkat *mobile* (`390px`), sidebar disembunyikan di balik tombol menu atas dan grid menyusut menjadi 1 atau 2 kolom ringkas agar data kas dan peringatan tenggat tetap terbaca tanpa *overflow* horizontal.

```yaml
spacing:
  gutter-xs: 4px
  gutter-sm: 8px
  gutter-md: 16px
  gutter-lg: 24px
  gutter-xl: 32px
  section: 40px
  page-margin: 24px
```

## Elevation & Depth

Hierarki kedalaman tidak mengandalkan bayangan kabur (*drop shadow*) atau *glassmorphism*. Kedalaman dibentuk melalui lapisan tonal permukaan (`#0D0D0D` → `#141414` → `#191919` → `#222222`), garis batas tegas `1px` (`#2E2C2B`), serta tekstur *pinstripe* metalik tipis (garis diagonal 45° beropasitas rendah) pada latar kanvas dan bilah tajuk brankas.

## Shapes

Seluruh kartu utama, panel form, dan kontainer tabel menggunakan sudut tajam `8px` (`DEFAULT: 8px`) sesuai karakter brankas baja. Lencana status (*chip*) dan tombol menggunakan radius `4px` (`sm`) hingga `6px`, tanpa sudut membulat penuh (*pill*) kecuali indikator titik status kecil.

```yaml
rounded:
  sm: 4px
  DEFAULT: 8px
  md: 8px
  lg: 12px
  full: 9999px
```

## Motion & Micro-interaction

Transisi bersifat mekanis, cepat, dan terkendali—seperti kunci brankas yang mengunci pada posisinya. Perubahan status tombol dan baris tabel berlangsung dalam `120ms` dengan kurva `ease-out`, tanpa animasi berulang atau efek memantul.

```yaml
motion:
  state-change:
    duration: 120ms
    delay: 0ms
    timingFunction: ease-out
  surface-enter:
    duration: 200ms
    delay: 0ms
    timingFunction: cubic-bezier(0.2, 0, 0, 1)
  surface-exit:
    duration: 150ms
    delay: 0ms
    timingFunction: cubic-bezier(0.3, 0, 1, 1)
```

## Voice & Content Strategy

Bahasa antarmuka menggunakan **Bahasa Indonesia** yang tegas, ringkas, dan operasional (*tactical ledger*).
- **Judul & Navigasi:** Kapital semua (*uppercase*) untuk tajuk bagian dan nama modul (`COMMAND OVERVIEW`, `SETORAN MINGGUAN`, `ANTREAN REVIEW`).
- **Aksi:** Gunakan kata kerja langsung (`Catat Setoran`, `Setujui`, `Tolak`, `Lihat Bukti`, `Kirim Pengingat`).
- **Format Angka & Waktu:** Mata uang selalu ditulis `$ IC` dengan pemisah koma (contoh: `$ 48,750 IC`), kuantitas ditulis dengan satuan `pcs` atau `gram` (contoh: `1,250 gram`, `84 pcs`), dan periode mingguan mengacu pada zona waktu `WIB` (`Jumat–Kamis WIB`).

## Components

Component implementations live as individual HTML sticker sheet files in
`components/`. Each file contains the canonical, styled HTML components with
`<!-- COMPONENT: name -->` comment markers. Read each file before use.

- **Button** → `@components/button.html` — `button-primary`, `button-icon`, `button-with-icon`
- **Card** → `@components/card.html` — `card-elevated`, `card-action`, `card-interactive`, `card-interactive-2`
- **Chip** → `@components/chip.html` — `chip-action`, `chip-input`, `chip-with-icon`
- **Input Field** → `@components/input-field.html` — `input-field-text`, `input-field-icon`
- **Table** → `@components/table.html` — `table-standard`, `table-interactive`, `table-selectable`
