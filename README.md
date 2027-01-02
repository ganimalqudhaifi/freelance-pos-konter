# POS (Point of Sale) ADA CELL

Point of Sale untuk HP & pulsa. Dua peran: **Owner** dan **Karyawan**.

Stack: Next.js 16 (App Router, Server Actions) + Tailwind CSS v4 + Neon Postgres (`@neondatabase/serverless`).

## Jalankan

```bash
npm install
npm run dev
```

Buka http://localhost:3000. Salin `.env.example` ke `.env.local` lalu isi `DATABASE_URL` dengan connection string Neon Postgres. Untuk database baru, jalankan `scripts/schema.sql` sekali (mis. lewat SQL Editor Neon), lalu `npm run seed` untuk akun demo dan data awal. Database lama (sebelum fitur Minta koreksi) perlu menambah kolom: `ALTER TABLE sales ADD COLUMN IF NOT EXISTS correction_note text, ADD COLUMN IF NOT EXISTS correction_qty integer, ADD COLUMN IF NOT EXISTS correction_unit_price bigint, ADD COLUMN IF NOT EXISTS correction_sale_date date, ADD COLUMN IF NOT EXISTS correction_new_note text, ADD COLUMN IF NOT EXISTS correction_requested_by_name text, ADD COLUMN IF NOT EXISTS correction_requested_at timestamptz;` Database lama (sebelum fitur koreksi pulsa & edit barang karyawan) perlu menambah: `ALTER TABLE pulsa_settings ADD COLUMN IF NOT EXISTS correction_saldo bigint, ADD COLUMN IF NOT EXISTS correction_laba_percent numeric(5,2), ADD COLUMN IF NOT EXISTS correction_note text, ADD COLUMN IF NOT EXISTS correction_base_updated_at timestamptz, ADD COLUMN IF NOT EXISTS correction_requested_by_name text, ADD COLUMN IF NOT EXISTS correction_requested_at timestamptz;` Database lama (sebelum fitur pulsa) perlu menambah: `ALTER TABLE sales ADD COLUMN IF NOT EXISTS is_pulsa boolean NOT NULL DEFAULT false; CREATE TABLE IF NOT EXISTS pulsa_settings (id integer PRIMARY KEY CHECK (id = 1), saldo bigint NOT NULL DEFAULT 0 CHECK (saldo >= 0), laba_percent numeric(5,2) NOT NULL DEFAULT 0 CHECK (laba_percent >= 0 AND laba_percent <= 100), updated_at timestamptz NOT NULL DEFAULT now()); INSERT INTO pulsa_settings (id, saldo, laba_percent) VALUES (1, 0, 0) ON CONFLICT (id) DO NOTHING;` Database lama (sebelum fitur Urungkan hapus transaksi) perlu memperbarui batasan jenis pergerakan stok: `ALTER TABLE stock_movements DROP CONSTRAINT IF EXISTS stock_movements_kind_check; ALTER TABLE stock_movements ADD CONSTRAINT stock_movements_kind_check CHECK (kind IN ('in', 'out', 'return', 'sale', 'sale_edit', 'sale_void', 'sale_restore', 'create', 'adjust'));` Database lama (sebelum fitur harga modal pulsa) perlu menambah kolom: `ALTER TABLE sales ADD COLUMN IF NOT EXISTS pulsa_saldo_used bigint CHECK (pulsa_saldo_used >= 0);`

`npm test` menjalankan pemeriksaan aturan filter, input jumlah/harga, sorting, dan perhitungan pulsa (`verify/pos-rules-check.mjs`, `verify/filter-qty-check.mjs`, `verify/sort-check.mjs`, `verify/pulsa-check.mjs`).

## Akun demo

| Peran | Email | Password |
|---|---|---|
| Owner | `owner@konter.test` | `owner123` |
| Karyawan | `karyawan@konter.test` | `karyawan123` |

Di halaman login ada tombol **Isi otomatis** untuk kedua akun. Akun dibuat lewat `npm run seed`. Untuk mengganti password akun, update kolom `password_hash` dengan hash bcrypt baru.

## Fitur

- **Kasir** - catat penjualan satu baris (pilih barang, qty, harga jual bisa diubah, catatan, dan tanggal transaksi). Tanggal boleh diisi tanggal lampau untuk transaksi yang lupa dicatat; tanggal masa depan ditolak. Stok dan saldo pulsa selalu berkurang saat transaksi dicatat, sedangkan laporan dan dashboard mengikuti tanggal transaksi. Stok berkurang otomatis dan tidak bisa minus. Input jumlah boleh dikosongkan atau 0 saat mengetik; tombol simpan baru aktif setelah jumlah minimal 1 dan harga valid. Di paling atas ada pilihan **Barang** dan **Pulsa / Kuota**. Daftar penjualan punya tab **Hari ini**, **Kemarin**, dan **7 Hari Terakhir** (zona waktu Jakarta) yang ikut mengubah total unit, omzet, dan laba.
- **Pulsa / Kuota** - di Stok Barang ada baris khusus **Pulsa / Kuota** berisi saldo dan persen laba yang hanya bisa dilihat dan diubah owner. Saat menjual pulsa di Kasir, masukkan harga jual dan harga modal (potongan saldo); persen laba hanya mengisi otomatis modal untuk owner dan tetap bisa diubah. Laba = harga jual - modal, dan saldo pulsa berkurang sebesar modal. Contoh: saldo Rp 1.000.000, modal Rp 500.000, harga jual Rp 505.000 -> laba Rp 5.000, saldo jadi Rp 500.000. Saldo tidak bisa minus dan harga jual tidak boleh lebih kecil dari modal. Transaksi pulsa tidak bisa diedit; owner menghapusnya untuk membatalkan dan saldo dikembalikan sebesar modal yang tercatat.
- **Stok Barang** - kartu ringkasan (Total barang, Aktif dijual, Stok menipis, Stok habis) berfungsi sebagai filter; klik lagi untuk kembali ke semua barang. Aktif dijual = stok di atas batas menipis, menipis = stok 1 sampai batas, habis = stok 0. Owner dan karyawan bisa tambah/edit/hapus barang, mengatur harga modal (khusus owner), harga jual, stok, serta batas stok menipis lewat aksi Edit dan Hapus; harga modal tidak pernah dikirim ke karyawan. Khusus Pulsa / Kuota, karyawan mengajukan **Minta koreksi** saldo & laba yang tinggal disetujui owner (acc ditolak jika saldo sudah berubah sejak permintaan dibuat). Kategori dipilih dari daftar yang ada atau ditambah kategori baru lewat pilihan **+ Tambah kategori baru...**. Tabel bisa diurutkan dengan klik judul kolom (Barang, Kategori, Harga modal, Harga jual, Laba, Stok, Status); di HP pakai pilihan **Urutkan** dan tombol arah. Daftar penjualan di Kasir juga bisa diurutkan.
- **Harga modal owner-only** - karyawan tidak pernah menerima harga modal, saldo pulsa, atau persen laba pulsa di halaman maupun data yang dikirim ke browser.
- **Izin edit transaksi karyawan** - toggle di menu Pengaturan, default **nonaktif**. Saat aktif, karyawan bisa edit qty/harga/tanggal/catatan; hapus transaksi tetap hanya owner. Setiap edit tercatat nama editor dan waktunya. Saat nonaktif, karyawan bisa mengajukan **Minta koreksi** berisi usulan perubahan qty/harga/tanggal/catatan (sama seperti form edit) plus alasan opsional; owner melihat usulan di daftar transaksi lalu tinggal **Setujui** (perubahan langsung diterapkan, stok menyesuaikan) atau **Tolak**. Owner mendapat badge jumlah permintaan pending di menu Kasir/Transaksi (diperbarui otomatis tiap 30 detik) dan kartu peringatan di Dashboard. Semua permintaan dan koreksi tercatat di Log Aktivitas.
- **Pengaturan** - owner bisa mengatur izin edit transaksi karyawan, menambah akun karyawan, mereset password, dan mengaktifkan/menonaktifkan akun (akun sendiri tidak bisa dinonaktifkan; reset password mengeluarkan sesi login akun tersebut).
- **Laba** - dashboard owner menampilkan 4 kartu: penjualan hari ini, laba bersih hari ini, stok menipis, dan stok habis, ditambah nilai stok, potensi omzet, grafik 7 hari, dan daftar stok perlu perhatian.
- **Laporan** - filter rentang tanggal, laba per barang, per hari, per petugas, plus halaman cetak/PDF.
- **Riwayat** - perubahan stok (sebelum -> sesudah, siapa, kapan) dan log aktivitas, dengan filter tanggal, aktor, kata kunci, kelompok aksi, dan jenis perubahan.
- **Panduan** - halaman bantuan untuk owner dan karyawan berisi cara memakai tiap fitur, notifikasi koreksi, dan FAQ singkat; isi menyesuaikan peran.
- **Responsif** - sidebar jadi drawer di HP, target sentuh 44px; di layar HP dan tablet (< 1280px) tabel stok dan penjualan tampil sebagai kartu terpisah tanpa scroll ke samping, dengan aksi edit/hapus berupa ikon 44px.

## Skrip

```bash
npm run build     # build produksi
npm run seed      # isi akun demo + 127 barang dari scripts/items.json (hanya jika tabel products kosong)
```

Data awal 127 barang ada di `scripts/items.json` (nama, kategori, modal, harga jual).
