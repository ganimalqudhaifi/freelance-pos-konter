import { redirect } from 'next/navigation';
import { sql, currentUser } from '@/lib/db';
import { PageHeader, Card, Badge, EmptyState } from '@/components/ui';
import { History, Activity } from 'lucide-react';

export const dynamic = 'force-dynamic';

const KIND: Record<string, { label: string; tone: 'slate' | 'green' | 'amber' | 'red' | 'sky' }> = {
  in: { label: 'Stok masuk', tone: 'green' },
  out: { label: 'Stok keluar', tone: 'amber' },
  return: { label: 'Return', tone: 'sky' },
  sale: { label: 'Penjualan', tone: 'slate' },
  sale_edit: { label: 'Edit transaksi', tone: 'amber' },
  sale_void: { label: 'Hapus transaksi', tone: 'red' },
  create: { label: 'Barang baru', tone: 'green' },
  adjust: { label: 'Edit stok', tone: 'amber' },
};

const ACTION: Record<string, string> = {
  catat_penjualan: 'Catat penjualan', edit_transaksi: 'Edit transaksi', hapus_transaksi: 'Hapus transaksi',
  minta_koreksi: 'Minta koreksi', setujui_koreksi: 'Setujui koreksi', tolak_koreksi: 'Tolak koreksi',
  minta_koreksi_pulsa: 'Minta koreksi pulsa', setujui_koreksi_pulsa: 'Setujui koreksi pulsa', tolak_koreksi_pulsa: 'Tolak koreksi pulsa',
  tambah_barang: 'Tambah barang',
  edit_barang: 'Edit barang', hapus_barang: 'Hapus barang', aktifkan_barang: 'Aktifkan barang',
  nonaktifkan_barang: 'Nonaktifkan barang', ubah_stok: 'Ubah stok', ubah_izin: 'Ubah izin edit',
  ubah_pulsa: 'Ubah pulsa',
};

const fmt = (iso: string) => new Date(iso).toLocaleString('id-ID', { timeZone: 'Asia/Jakarta', day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' });

export default async function RiwayatPage({ searchParams }: { searchParams: Promise<{ tab?: string }> }) {
  const user = await currentUser();
  if (!user) redirect('/login');
  if (user.role !== 'owner') redirect('/dashboard');

  const sp = await searchParams;
  const tab = sp.tab === 'aktivitas' ? 'aktivitas' : 'stok';

  const movements = await sql`
    SELECT id, product_name, kind, qty, stock_before, stock_after, note, actor_name, created_at
    FROM stock_movements ORDER BY created_at DESC LIMIT 100`;

  const activity = await sql`
    SELECT id, actor_name, action, detail, created_at
    FROM activity_log ORDER BY created_at DESC LIMIT 100`;

  const tabs = [
    { key: 'stok', label: 'Perubahan Stok', href: '/riwayat?tab=stok', count: movements.length },
    { key: 'aktivitas', label: 'Log Aktivitas', href: '/riwayat?tab=aktivitas', count: activity.length },
  ];

  return (
    <>
      <PageHeader
        title="Riwayat Perubahan"
        subtitle="Catatan siapa mengubah apa dan kapan - 100 aktivitas terakhir."
      />

      <div className="flex flex-wrap gap-2 mb-4" role="tablist" aria-label="Jenis riwayat">
        {tabs.map((t) => (
          <a
            key={t.key} href={t.href} role="tab" aria-selected={tab === t.key}
            className={`inline-flex items-center gap-2 h-11 px-4 rounded-lg text-sm font-medium border transition-colors ${
              tab === t.key ? 'bg-slate-900 text-white border-slate-900' : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
            }`}
          >
            {t.key === 'stok' ? <History className="w-4 h-4" aria-hidden /> : <Activity className="w-4 h-4" aria-hidden />}
            {t.label}
            <span className={`rounded-full px-2 py-0.5 text-[11px] tabular ${tab === t.key ? 'bg-white/15' : 'bg-slate-100 text-slate-600'}`}>{t.count}</span>
          </a>
        ))}
      </div>

      {tab === 'stok' ? (
        <Card title="Perubahan Stok" subtitle="Masuk, keluar, return, penjualan, edit, dan hapus transaksi">
          {movements.length === 0 ? (
            <EmptyState icon={<History className="w-6 h-6" aria-hidden />} title="Belum ada perubahan stok" />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm min-w-[760px]">
                <thead>
                  <tr className="text-left text-xs uppercase tracking-wide text-slate-500 border-b border-slate-200 bg-slate-50/70">
                    <th className="px-4 sm:px-5 py-3 font-medium">Waktu</th>
                    <th className="px-4 py-3 font-medium">Barang</th>
                    <th className="px-4 py-3 font-medium">Jenis</th>
                    <th className="px-4 py-3 font-medium text-right">Jumlah</th>
                    <th className="px-4 py-3 font-medium text-right">Stok</th>
                    <th className="px-4 py-3 font-medium">Oleh</th>
                    <th className="px-4 py-3 font-medium">Catatan</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {movements.map((m) => {
                    const k = KIND[m.kind as string] || { label: m.kind as string, tone: 'slate' as const };
                    return (
                      <tr key={m.id as number} className="hover:bg-slate-50 transition-colors">
                        <td className="px-4 sm:px-5 py-3 text-slate-600 whitespace-nowrap tabular">{fmt(m.created_at as string)}</td>
                        <td className="px-4 py-3 text-slate-900 font-medium">{m.product_name as string}</td>
                        <td className="px-4 py-3"><Badge tone={k.tone}>{k.label}</Badge></td>
                        <td className={`px-4 py-3 text-right tabular font-medium ${Number(m.qty) < 0 ? 'text-red-700' : 'text-emerald-700'}`}>
                          {Number(m.qty) > 0 ? '+' : ''}{m.qty as number}
                        </td>
                        <td className="px-4 py-3 text-right tabular text-slate-600 whitespace-nowrap">
                          {m.stock_before as number} <span aria-hidden>-&gt;</span> <span className="font-medium text-slate-900">{m.stock_after as number}</span>
                        </td>
                        <td className="px-4 py-3 text-slate-700 whitespace-nowrap">{m.actor_name as string}</td>
                        <td className="px-4 py-3 text-slate-600 max-w-[220px] truncate" title={m.note as string}>{m.note as string}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      ) : (
        <Card title="Log Aktivitas" subtitle="Semua aksi penting yang dilakukan owner dan karyawan">
          {activity.length === 0 ? (
            <EmptyState icon={<Activity className="w-6 h-6" aria-hidden />} title="Belum ada aktivitas" />
          ) : (
            <ul className="divide-y divide-slate-100">
              {activity.map((a) => (
                <li key={a.id as number} className="flex items-start justify-between gap-4 px-4 sm:px-5 py-3.5">
                  <div className="min-w-0">
                    <p className="text-sm text-slate-900 break-words">{a.detail as string}</p>
                    <p className="text-xs text-slate-500 mt-0.5">
                      <span className="font-medium text-slate-700">{a.actor_name as string}</span> - {fmt(a.created_at as string)}
                    </p>
                  </div>
                  <Badge tone={a.action === 'edit_transaksi' || a.action === 'hapus_transaksi' || a.action === 'ubah_izin' ? 'amber' : 'slate'}>
                    {ACTION[a.action as string] || (a.action as string)}
                  </Badge>
                </li>
              ))}
            </ul>
          )}
        </Card>
      )}
    </>
  );
}
