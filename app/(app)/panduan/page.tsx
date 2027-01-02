import { redirect } from 'next/navigation';
import { currentUser } from '@/lib/db';
import { PageHeader, Card, Badge } from '@/components/ui';
import { Info, ShieldCheck, UserRound } from 'lucide-react';

export const dynamic = 'force-dynamic';

const listCls = 'list-disc pl-5 space-y-1.5 text-sm text-slate-700 leading-relaxed';
const stepCls = 'list-decimal pl-5 space-y-1.5 text-sm text-slate-700 leading-relaxed';
const pCls = 'text-sm text-slate-700 leading-relaxed';

export default async function PanduanPage() {
  const user = await currentUser();
  if (!user) redirect('/login');
  const isOwner = user.role === 'owner';

  const groups: { label: string; items: { id: string; label: string }[] }[] = [
    {
      label: 'Transaksi & stok',
      items: [
        { id: 'login', label: 'Login & navigasi' },
        { id: 'kasir', label: 'Kasir / Transaksi' },
        { id: 'koreksi-transaksi', label: 'Minta koreksi transaksi' },
        { id: 'stok', label: 'Stok Barang' },
        { id: 'pulsa', label: isOwner ? 'Pulsa / Kuota' : 'Koreksi pulsa' },
      ],
    },
    ...(isOwner
      ? [{
          label: 'Owner & laporan',
          items: [
            { id: 'persetujuan', label: 'Setujui / tolak koreksi' },
            { id: 'pengaturan', label: 'Pengaturan & akun' },
            { id: 'laporan', label: 'Laporan' },
            { id: 'riwayat', label: 'Riwayat & audit' },
          ],
        }]
      : []),
    { label: 'Lainnya', items: [{ id: 'faq', label: 'Hal penting & FAQ' }] },
  ];

  return (
    <>
      <PageHeader
        title="Panduan"
        subtitle={`Panduan penggunaan POS ADA CELL untuk ${isOwner ? 'owner' : 'karyawan'}. Ikuti langkahnya sesuai kebutuhan.`}
      />

      <div className="mb-4 rounded-xl bg-white border border-slate-200 p-4 sm:p-5">
        <div className="flex items-start gap-3">
          {isOwner ? <ShieldCheck className="w-5 h-5 shrink-0 mt-0.5 text-red-600" aria-hidden /> : <UserRound className="w-5 h-5 shrink-0 mt-0.5 text-red-600" aria-hidden />}
          <div className="min-w-0">
            <p className="text-sm font-medium text-slate-900">
              Halo, {user.name} <Badge tone={isOwner ? 'amber' : 'sky'}>{isOwner ? 'Owner' : 'Karyawan'}</Badge>
            </p>
            <p className="mt-1 text-sm text-slate-600 leading-relaxed">
              {isOwner
                ? 'Sebagai owner, kamu bisa mencatat penjualan, menyetujui koreksi dari karyawan, mengatur harga modal, pulsa, laporan, riwayat, dan akun pengguna.'
                : 'Sebagai karyawan, kamu bisa mencatat penjualan, mengelola barang stok, dan mengajukan koreksi transaksi atau pulsa untuk disetujui owner.'}
            </p>
          </div>
        </div>
        <nav aria-label="Daftar isi panduan" className="mt-4 pt-4 border-t border-slate-100 space-y-3">
          {groups.map((g) => (
            <div key={g.label}>
              <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500 mb-1.5">{g.label}</p>
              <div className="flex flex-wrap gap-2">
                {g.items.map((s) => (
                  <a
                    key={s.id} href={`#${s.id}`}
                    className="inline-flex items-center h-11 px-3 rounded-lg border border-slate-200 bg-slate-50 text-xs font-medium text-slate-700 hover:bg-slate-100 transition-colors"
                  >
                    {s.label}
                  </a>
                ))}
              </div>
            </div>
          ))}
        </nav>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-2 gap-4 items-start">
        <Card title="Login, keluar, dan navigasi" subtitle="Akses aplikasi lewat browser">
          <div id="login" className="scroll-mt-20 p-4 sm:p-5 space-y-3">
            <ol className={stepCls}>
              <li>Buka alamat aplikasi, lalu masuk dengan <b>email</b> dan <b>password</b> akunmu.</li>
              <li>Gunakan menu di sisi kiri untuk berpindah halaman. Di HP, menu dibuka lewat tombol garis tiga di pojok kiri atas.</li>
              <li>Klik <b>Keluar</b> di bagian bawah menu jika selesai, terutama di komputer bersama.</li>
            </ol>
            <p className={pCls}>
              Menu yang terlihat berbeda sesuai peran: karyawan melihat Ringkasan, Kasir / Transaksi, Stok Barang, dan Panduan (di bagian bawah menu); owner melihat semuanya termasuk Laporan, Riwayat, dan Pengaturan.
            </p>
            <p className="flex items-start gap-2 text-xs text-slate-600">
              <Info className="w-4 h-4 shrink-0 mt-0.5 text-slate-400" aria-hidden />
              Lupa password? Karyawan meminta owner untuk mereset password lewat menu Pengaturan. Sesi login lama otomatis keluar setelah password direset.
            </p>
          </div>
        </Card>

        <Card title="Mencatat penjualan di Kasir" subtitle="Penjualan barang dan pulsa / kuota">
          <div id="kasir" className="scroll-mt-20 p-4 sm:p-5 space-y-3">
            <p className="text-sm font-semibold text-slate-900">Barang</p>
            <ol className={stepCls}>
              <li>Pilih tanggal transaksi (default hari ini). Tanggal lampau boleh untuk mencatat transaksi yang terlewat; tanggal masa depan ditolak.</li>
              <li>Ketik nama barang di kolom pencarian, lalu klik barangnya (atau tekan panah atas/bawah lalu Enter untuk memilih). Harga jual terisi otomatis dari harga normal dan masih bisa diubah.</li>
              <li>Di HP, daftar barang menutup setelah barang dipilih; tekan <b>Ganti barang</b> untuk memilih ulang.</li>
              <li>Isi jumlah dan catatan bila perlu.</li>
              <li>Klik <b>Simpan transaksi</b>. Stok barang berkurang otomatis dan tidak bisa melebihi stok yang ada.</li>
            </ol>
            <p className="text-sm font-semibold text-slate-900 pt-1">Pulsa / Kuota</p>
            <ol className={stepCls}>
              <li>Klik tombol <b>Pulsa / Kuota</b> di bagian atas form.</li>
              <li>Masukkan harga jual dan harga modal pulsa, lalu klik <b>Simpan transaksi</b>.</li>
              <li>Saldo pulsa berkurang sebesar harga modal; laba = harga jual - harga modal. Harga modal terisi otomatis dari persen laba (khusus owner) dan bisa diubah manual. Harga jual tidak boleh lebih kecil dari modal.</li>
            </ol>
            <p className={pCls}>
              Ketik angkanya saja, titik ribuan muncul otomatis (misal <b>10000</b> menjadi <b>10.000</b>). Daftar transaksi di bawah form punya tab <b>Hari ini</b>, <b>Kemarin</b>, dan <b>7 Hari Terakhir</b>.
            </p>
          </div>
        </Card>

        <Card title="Minta koreksi transaksi" subtitle="Usulkan perubahan, owner tinggal menyetujui">
          <div id="koreksi-transaksi" className="scroll-mt-20 p-4 sm:p-5 space-y-3">
            <p className={pCls}>
              Tombol <b>Minta koreksi</b> muncul pada transaksi barang saat izin edit karyawan sedang <b>nonaktif</b>. Transaksi pulsa tidak bisa dikoreksi lewat form ini.
            </p>
            <ol className={stepCls}>
              <li>Klik tombol <b>Minta koreksi</b> pada transaksi yang salah.</li>
              <li>Isi usulan perubahan: jumlah, harga jual, tanggal transaksi, dan catatan transaksi.</li>
              <li>Isi alasan koreksi bila perlu, lalu klik <b>Kirim permintaan</b>.</li>
              <li>Status transaksi berubah menjadi <b>Menunggu</b> sampai owner menyetujui atau menolak. Transaksi belum berubah sebelum disetujui.</li>
            </ol>
            <p className={pCls}>
              Bila owner mengaktifkan <b>Izin Edit Transaksi Karyawan</b> di Pengaturan, karyawan bisa langsung mengedit jumlah, harga, tanggal, dan catatan lewat tombol <b>Edit</b>. Menghapus transaksi tetap hanya bisa dilakukan owner.
            </p>
          </div>
        </Card>

        <Card title="Mengelola stok barang" subtitle="Tambah, edit, dan hapus barang">
          <div id="stok" className="scroll-mt-20 p-4 sm:p-5 space-y-3">
            <ol className={stepCls}>
              <li>Buka menu <b>Stok Barang</b>.</li>
              <li>Klik kartu ringkasan (Total barang, Aktif dijual, Stok menipis, Stok habis) untuk memfilter daftar. Klik kartu yang sama lagi untuk kembali ke semua barang.</li>
              <li>Klik <b>Tambah barang</b> untuk menambah barang baru, atau tombol <b>Edit</b> / <b>Hapus</b> pada baris barang.</li>
              <li>Isi nama, kategori (bisa buat kategori baru lewat <b>+ Tambah kategori baru...</b>), harga jual, stok, dan batas stok menipis.</li>
            </ol>
            <ul className={listCls}>
              <li>Stok menipis jika stok di bawah atau sama dengan batas; habis jika stok 0.</li>
              <li>Klik judul kolom tabel untuk mengurutkan; di HP gunakan pilihan <b>Urutkan</b> dan tombol arah.</li>
              <li>Setiap perubahan stok tercatat di Riwayat (khusus owner) beserta nama pelakunya.</li>
              <li>
                <b>Harga modal hanya terlihat dan diatur owner.</b> Saat karyawan menambah barang baru, harga modal dianggap 0 sampai owner mengisinya lewat edit barang.
              </li>
            </ul>
          </div>
        </Card>

        {isOwner ? (
          <Card title="Pulsa / Kuota" subtitle="Saldo dan persen laba diatur owner">
            <div id="pulsa" className="scroll-mt-20 p-4 sm:p-5 space-y-3">
              <ol className={stepCls}>
                <li>Di menu <b>Stok Barang</b>, klik tombol <b>Atur</b> pada baris <b>Pulsa / Kuota</b>.</li>
                <li>Isi saldo pulsa dan persen laba (0 sampai 100 persen, maksimal 2 desimal), lalu klik <b>Simpan pulsa</b>.</li>
                <li>Saat menjual pulsa di Kasir: saldo berkurang sebesar harga modal, laba = harga jual - harga modal. Persen laba hanya mengisi otomatis harga modal dan tetap bisa diubah.</li>
              </ol>
              <p className={pCls}>
                Transaksi pulsa tidak bisa diedit. Untuk membatalkan transaksi pulsa, hapus transaksinya; saldo pulsa dikembalikan sebesar harga modal yang tercatat. Jika ada permintaan koreksi pulsa dari karyawan, kotak kuning usulan saldo dan laba muncul di baris Pulsa / Kuota dengan tombol <b>Setujui</b> dan <b>Tolak</b>.
              </p>
              <p className="text-xs text-slate-600">
                Contoh: saldo Rp 1.000.000, isi pulsa Rp 500.000 dijual Rp 505.000 &rarr; laba Rp 5.000, saldo menjadi Rp 500.000.
              </p>
            </div>
          </Card>
        ) : (
          <Card title="Minta koreksi pulsa / kuota" subtitle="Saldo dan laba diatur owner">
            <div id="pulsa" className="scroll-mt-20 p-4 sm:p-5 space-y-3">
              <p className={pCls}>
                Karyawan tidak bisa melihat atau langsung mengubah saldo dan laba pulsa. Saldo dan persen laba hanya terlihat oleh owner.
              </p>
              <ol className={stepCls}>
                <li>Di menu <b>Stok Barang</b>, klik tombol <b>Minta koreksi</b> pada baris <b>Pulsa / Kuota</b>.</li>
                <li>Isi usulan saldo pulsa, usulan laba (%), dan alasan bila perlu.</li>
                <li>Klik <b>Kirim permintaan</b>, lalu tunggu owner menyetujui atau menolak. Status berubah menjadi <b>Menunggu</b>.</li>
              </ol>
              <p className={pCls}>
                Jika ada penjualan pulsa atau perubahan saldo sebelum owner menyetujui, permintaan bisa ditolak owner dan kamu perlu mengirim ulang usulan terbaru.
              </p>
            </div>
          </Card>
        )}

        {isOwner && (
          <>
            <Card title="Setujui atau tolak koreksi" subtitle="Notifikasi permintaan karyawan">
              <div id="persetujuan" className="scroll-mt-20 p-4 sm:p-5 space-y-3">
                <ul className={listCls}>
                  <li>Badge angka kuning di menu <b>Kasir / Transaksi</b> menunjukkan jumlah permintaan koreksi transaksi yang menunggu dan membuka tab <b>Perlu koreksi</b> di Kasir.</li>
                  <li>Tab <b>Perlu koreksi</b> menampilkan semua permintaan koreksi transaksi dari semua tanggal, termasuk transaksi lama di luar 7 hari.</li>
                  <li>Badge angka kuning di menu <b>Stok Barang</b> menunjukkan jumlah permintaan koreksi pulsa yang menunggu.</li>
                  <li>Ringkasan owner juga menampilkan kartu peringatan kuning yang bisa diklik menuju halaman terkait.</li>
                  <li>Jumlah pending diperbarui otomatis tiap 30 detik tanpa perlu reload halaman.</li>
                </ul>
                <p className={pCls}>
                  Buka tab <b>Perlu koreksi</b> di Kasir atau baris Pulsa / Kuota, lihat usulan perubahan (nilai lama &rarr; nilai baru) dan alasan dari karyawan, lalu pilih <b>Setujui</b> atau <b>Tolak</b>. Menyetujui akan langsung menerapkan perubahan dan menyesuaikan stok (atau saldo pulsa).</p>
                <p className={pCls}>
                  Persetujuan koreksi pulsa ditolak jika saldo sudah berubah sejak permintaan dibuat. Tolak permintaan lalu minta karyawan mengirim ulang.
                </p>
                <p className={pCls}>
                  Semua permintaan dan keputusan tercatat di menu <b>Riwayat</b>.
                </p>
              </div>
            </Card>

            <Card title="Pengaturan dan akun karyawan" subtitle="Izin edit transaksi dan kelola akun">
              <div id="pengaturan" className="scroll-mt-20 p-4 sm:p-5 space-y-3">
                <p className="text-sm font-semibold text-slate-900">Izin edit transaksi karyawan</p>
                <p className={pCls}>
                  Saklar di menu <b>Pengaturan</b> default-nya <b>nonaktif</b>. Saat aktif, karyawan bisa langsung mengedit jumlah, harga, tanggal, dan catatan transaksi. Menghapus transaksi tetap hanya owner. Saat nonaktif, karyawan memakai <b>Minta koreksi</b>.
                </p>
                <p className="text-sm font-semibold text-slate-900 pt-1">Kelola akun</p>
                <ul className={listCls}>
                  <li><b>Tambah akun</b> untuk membuat akun karyawan baru (nama, email, password minimal 8 karakter, dengan konfirmasi password). Role akun baru otomatis karyawan.</li>
                  <li>Tombol <b>Reset password</b> untuk reset password akun. Isi password baru dan konfirmasinya; sesi login akun tersebut otomatis dikeluarkan.</li>
                  <li>Tombol <b>Nonaktifkan</b> atau <b>Aktifkan</b> untuk mengubah status akun. Menonaktifkan meminta konfirmasi dulu karena langsung mengeluarkan sesi login karyawan tersebut. Akun sendiri tidak bisa dinonaktifkan.</li>
                  <li>Owner bisa membatalkan penghapusan transaksi atau barang lewat tombol <b>Urungkan hapus</b> pada pesan yang muncul setelah menghapus (berlaku 60 detik).</li>
                </ul>
              </div>
            </Card>

            <Card title="Laporan penjualan" subtitle="Omzet, modal, laba, dan cetak PDF">
              <div id="laporan" className="scroll-mt-20 p-4 sm:p-5 space-y-3">
                <ol className={stepCls}>
                  <li>Buka menu <b>Laporan</b> (khusus owner).</li>
                  <li>Pilih rentang tanggal <b>Dari</b> dan <b>Sampai</b>, atau pakai pintasan <b>Hari ini</b>, <b>7 hari</b>, dan <b>Bulan ini</b>, lalu klik <b>Tampilkan</b>.</li>
                  <li>Lihat ringkasan total omzet, total modal, laba bersih, jumlah transaksi, lalu rincian <b>Laba per Barang</b>, <b>Penjualan per Hari</b> (bisa diklik untuk melihat hari itu), dan <b>Per Petugas</b>.</li>
                  <li>Klik <b>Cetak / PDF</b> untuk membuka halaman cetak laporan.</li>
                </ol>
                <p className={pCls}>
                  Tanggal laporan mengikuti tanggal transaksi (zona waktu Jakarta). Menghapus transaksi juga menghapusnya dari laporan; mengedit transaksi memakai nilai terbaru.
                </p>
              </div>
            </Card>

            <Card title="Riwayat dan audit" subtitle="Perubahan stok dan aktivitas pengguna">
              <div id="riwayat" className="scroll-mt-20 p-4 sm:p-5 space-y-3">
                <ul className={listCls}>
                  <li>Tab <b>Perubahan Stok</b> mencatat barang, jenis perubahan, jumlah, stok sebelum &rarr; sesudah, pelaku, catatan, dan waktu.</li>
                  <li>Tab <b>Log Aktivitas</b> mencatat aksi penting seperti catat penjualan, edit/hapus transaksi, permintaan dan keputusan koreksi, perubahan barang, pengaturan, dan akun.</li>
                  <li>Gunakan filter <b>Dari / Sampai tanggal</b>, <b>Aktor</b>, <b>Cari</b> kata kunci, serta <b>Kelompok aksi</b> (Log Aktivitas) atau <b>Jenis perubahan</b> (Perubahan Stok). Klik <b>Reset</b> untuk menghapus filter. Di HP filter dibuka-tutup lewat tombol <b>Filter</b>.</li>
                  <li>Ditampilkan 50 baris per halaman dengan tombol <b>Sebelumnya</b> dan <b>Berikutnya</b>. Angka pada tab adalah total seluruh data.</li>
                </ul>
              </div>
            </Card>
          </>
        )}

        <Card title="Hal penting & FAQ" subtitle="Catatan yang sering ditanyakan" className={isOwner ? '' : 'xl:col-span-2'}>
          <div id="faq" className="scroll-mt-20 p-4 sm:p-5 space-y-3">
            <div>
              <p className="text-sm font-medium text-slate-900">Apakah karyawan bisa melihat harga modal?</p>
              <p className={pCls}>Harga modal barang tidak pernah dikirim ke tampilan karyawan, begitu juga saldo pulsa dan persen laba pulsa. Di Kasir, karyawan mengisi sendiri harga modal pulsa (potongan saldo) dan harga jualnya.</p>
            </div>
            <div>
              <p className="text-sm font-medium text-slate-900">Kenapa transaksi pulsa tidak bisa diedit?</p>
              <p className={pCls}>Karena penjualan pulsa mengurangi saldo. Untuk membatalkan, owner menghapus transaksi pulsa tersebut dan saldo dikembalikan sebesar modal yang tercatat, lalu catat ulang bila perlu.</p>
            </div>
            <div>
              <p className="text-sm font-medium text-slate-900">Kenapa tombol simpan transaksi tidak aktif?</p>
              <p className={pCls}>Pastikan barang sudah dipilih, jumlah minimal 1 dan tidak melebihi stok, harga berisi angka bulat (titik ribuan terisi otomatis), dan tanggal bukan tanggal masa depan.</p>
            </div>
            <div>
              <p className="text-sm font-medium text-slate-900">Jam yang dipakai aplikasi?</p>
              <p className={pCls}>Semua tanggal dan laporan mengikuti zona waktu Jakarta (WIB).</p>
            </div>
            <div>
              <p className="text-sm font-medium text-slate-900">Apakah semua perubahan tercatat?</p>
              <p className={pCls}>Ya. Penjualan, edit/hapus transaksi, koreksi, perubahan stok/barang, pengaturan, dan akun tercatat di Riwayat (hanya bisa dilihat owner).</p>
            </div>
          </div>
        </Card>
      </div>
    </>
  );
}
