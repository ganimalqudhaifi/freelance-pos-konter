# POS (Point of Sale) ADA CELL

Point of Sale untuk konter HP & pulsa. Satu toko, dua peran: **Owner** dan **Karyawan**.

Stack: Next.js 16 (App Router, Server Actions) + Tailwind CSS v4 + Neon Postgres (`@neondatabase/serverless`).

## Jalankan

```bash
npm install
npm run dev
```

Buka http://localhost:3000. Koneksi database ada di `.env.local` (`DATABASE_URL`, project Neon `pos-konter`).

## Akun demo

| Peran | Email | Password |
|---|---|---|
| Owner | `owner@konter.test` | `owner123` |
| Karyawan | `karyawan@konter.test` | `karyawan123` |

Di halaman login ada tombol **Isi otomatis** untuk kedua akun.

## Fitur

- **Kasir** - catat penjualan satu baris (pilih barang, qty, harga jual bisa diubah, catatan). Stok berkurang otomatis dan tidak bisa minus. Input jumlah boleh dikosongkan atau 0 saat mengetik; tombol simpan baru aktif setelah jumlah minimal 1 dan harga valid.
- **Stok Barang** - semua peran bisa tambah stok masuk, kurangi stok, dan return. Owner bisa tambah/edit barang, atur harga modal, harga jual, batas stok menipis, menonaktifkan, dan menghapus barang (riwayat penjualan & perubahan stok tetap tersimpan). Kartu ringkasan (Total barang, Aktif dijual, Stok menipis, Nonaktif) berfungsi sebagai filter; klik lagi untuk kembali ke semua barang.
- **Harga modal owner-only** - karyawan tidak pernah menerima harga modal di halaman maupun data yang dikirim ke browser.
- **Izin edit transaksi karyawan** - toggle di menu Pengaturan, default **nonaktif**. Saat aktif, karyawan bisa edit qty/harga/catatan; hapus transaksi tetap hanya owner. Setiap edit tercatat nama editor dan waktunya.
- **Laba** - dashboard owner menampilkan laba kotor, laba bersih (jual - modal), nilai stok, potensi omzet, grafik 7 hari, dan stok menipis.
- **Laporan** - filter rentang tanggal, laba per barang, per hari, per petugas, plus halaman cetak/PDF.
- **Riwayat** - perubahan stok (sebelum -> sesudah, siapa, kapan) dan log aktivitas.
- **Responsif** - sidebar jadi drawer di HP, target sentuh 44px.

## Skrip

```bash
npm run build     # build produksi
npm run seed      # isi ulang akun demo + 127 barang dari 19 NOVEMBER 2026.xlsx (hanya jika tabel products kosong)
```

Data awal 127 barang berasal dari `../19 NOVEMBER 2026.xlsx` (nama, kategori, modal, harga jual).
