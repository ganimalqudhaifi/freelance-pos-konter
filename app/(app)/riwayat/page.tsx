import { redirect } from 'next/navigation';
import { sql, currentUser } from '@/lib/db';
import { PageHeader, Card, Badge, EmptyState } from '@/components/ui';
import PendingLink from '@/components/PendingLink';
import FilterDisclosure from '@/components/FilterDisclosure';
import { History, Activity } from 'lucide-react';

export const dynamic = 'force-dynamic';

const TZ = 'Asia/Jakarta';
const PAGE_SIZE = 50;

const KIND: Record<string, { label: string; tone: 'slate' | 'green' | 'amber' | 'red' | 'sky' }> = {
  in: { label: 'Stok masuk', tone: 'green' },
  out: { label: 'Stok keluar', tone: 'amber' },
  return: { label: 'Return', tone: 'sky' },
  sale: { label: 'Penjualan', tone: 'slate' },
  sale_edit: { label: 'Edit transaksi', tone: 'amber' },
  sale_void: { label: 'Hapus transaksi', tone: 'red' },
  sale_restore: { label: 'Pulihkan transaksi', tone: 'green' },
  create: { label: 'Barang baru', tone: 'green' },
  adjust: { label: 'Edit stok', tone: 'amber' },
};

const ACTION: Record<string, string> = {
  catat_penjualan: 'Catat penjualan', edit_transaksi: 'Edit transaksi', hapus_transaksi: 'Hapus transaksi',
  pulihkan_transaksi: 'Pulihkan transaksi',
  minta_koreksi: 'Minta koreksi', setujui_koreksi: 'Setujui koreksi', tolak_koreksi: 'Tolak koreksi',
  minta_koreksi_pulsa: 'Minta koreksi pulsa', setujui_koreksi_pulsa: 'Setujui koreksi pulsa', tolak_koreksi_pulsa: 'Tolak koreksi pulsa',
  tambah_barang: 'Tambah barang', pulihkan_barang: 'Pulihkan barang',
  edit_barang: 'Edit barang', hapus_barang: 'Hapus barang', aktifkan_barang: 'Aktifkan barang',
  nonaktifkan_barang: 'Nonaktifkan barang', ubah_stok: 'Ubah stok', ubah_izin: 'Ubah izin edit',
  ubah_pulsa: 'Ubah pulsa', tambah_akun: 'Tambah akun', reset_password: 'Reset password',
  ubah_status_akun: 'Ubah status akun',
  koreksi_selesai: 'Koreksi selesai',
};

const actionLabel = (action: string) => ACTION[action] || action.replaceAll('_', ' ');

const ACTION_GROUPS: Record<string, { label: string; actions: string[] }> = {
  transaksi: { label: 'Transaksi', actions: ['catat_penjualan', 'edit_transaksi', 'hapus_transaksi', 'pulihkan_transaksi'] },
  koreksi: {
    label: 'Koreksi',
    actions: ['minta_koreksi', 'setujui_koreksi', 'tolak_koreksi', 'minta_koreksi_pulsa', 'setujui_koreksi_pulsa', 'tolak_koreksi_pulsa'],
  },
  barang: {
    label: 'Barang & stok',
    actions: ['tambah_barang', 'edit_barang', 'hapus_barang', 'pulihkan_barang', 'aktifkan_barang', 'nonaktifkan_barang', 'ubah_stok'],
  },
  pengaturan: { label: 'Pengaturan', actions: ['ubah_izin', 'ubah_pulsa', 'tambah_akun', 'reset_password', 'ubah_status_akun'] },
};

const fmt = (iso: string) => new Date(iso).toLocaleString('id-ID', { timeZone: TZ, day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' });
const DAY_RE = /^\d{4}-\d{2}-\d{2}$/;
const filterInput = 'h-11 rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 placeholder:text-slate-500 focus:border-red-500 focus:ring-2 focus:ring-red-500/20 outline-none transition';

const one = (v: string | string[] | undefined) => (typeof v === 'string' ? v : '');

const pagerCls = 'inline-flex items-center gap-1.5 h-11 px-3 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-sm font-medium text-slate-800 transition-colors';
const pagerDisabled = 'inline-flex items-center h-11 px-3 rounded-lg border border-slate-200 bg-slate-50 text-sm text-slate-400';

export default async function RiwayatPage({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string; from?: string; to?: string; actor?: string; q?: string; group?: string; kind?: string; page?: string }>;
}) {
  const user = await currentUser();
  if (!user) redirect('/login');
  if (user.role !== 'owner') redirect('/dashboard');

  const sp = await searchParams;
  const tab = sp.tab === 'aktivitas' ? 'aktivitas' : 'stok';
  const rawFrom = one(sp.from);
  const rawTo = one(sp.to);
  let from = DAY_RE.test(rawFrom) ? rawFrom : '';
  let to = DAY_RE.test(rawTo) ? rawTo : '';
  if (from && to && from > to) [from, to] = [to, from];
  const actor = one(sp.actor).slice(0, 160);
  const q = one(sp.q).trim().slice(0, 100);
  const groupKey = Object.hasOwn(ACTION_GROUPS, one(sp.group)) ? one(sp.group) : '';
  const kind = Object.hasOwn(KIND, one(sp.kind)) ? one(sp.kind) : '';
  const groupActions = groupKey ? ACTION_GROUPS[groupKey].actions.join(',') : '';
  const hasFilter = tab === 'stok' ? !!(from || to || actor || q || kind) : !!(from || to || actor || q || groupKey);
  const activeFilterCount = [from, to, actor, q, tab === 'stok' ? kind : groupKey].filter(Boolean).length;

  const movementTotalRaw = (await sql`SELECT count(*)::int AS n FROM stock_movements`)[0]?.n ?? 0;
  const activityTotalRaw = (await sql`SELECT count(*)::int AS n FROM activity_log`)[0]?.n ?? 0;
  const movementFiltered = Number((await sql`
    SELECT count(*)::int AS n FROM stock_movements
    WHERE (${from} = '' OR (created_at AT TIME ZONE ${TZ})::date >= NULLIF(${from}, '')::date)
      AND (${to} = '' OR (created_at AT TIME ZONE ${TZ})::date <= NULLIF(${to}, '')::date)
      AND (${actor} = '' OR actor_name = ${actor})
      AND (${q} = '' OR product_name ILIKE '%' || ${q} || '%' OR note ILIKE '%' || ${q} || '%')
      AND (${kind} = '' OR kind = ${kind})`)[0]?.n ?? 0);
  const activityFiltered = Number((await sql`
    SELECT count(*)::int AS n FROM activity_log
    WHERE (${from} = '' OR (created_at AT TIME ZONE ${TZ})::date >= NULLIF(${from}, '')::date)
      AND (${to} = '' OR (created_at AT TIME ZONE ${TZ})::date <= NULLIF(${to}, '')::date)
      AND (${actor} = '' OR actor_name = ${actor})
      AND (${q} = '' OR detail ILIKE '%' || ${q} || '%')
      AND (${groupActions} = '' OR action = ANY(string_to_array(${groupActions}, ',')))`)[0]?.n ?? 0);

  const filteredTotal = tab === 'stok' ? movementFiltered : activityFiltered;
  const totalPages = Math.max(1, Math.ceil(filteredTotal / PAGE_SIZE));
  const page = Math.min(totalPages, Math.max(1, Number(one(sp.page)) || 1));
  const offset = (page - 1) * PAGE_SIZE;

  const queryUrl = (overrides: Record<string, string>) => {
    const p = new URLSearchParams();
    const values: Record<string, string> = {
      tab, from, to, actor, q, group: groupKey, kind,
      page: page > 1 ? String(page) : '', ...overrides,
    };
    for (const [k, v] of Object.entries(values)) if (v) p.set(k, v);
    return `/riwayat?${p.toString()}`;
  };

  const movements = tab === 'stok' ? await sql`
    SELECT id, product_name, kind, qty, stock_before, stock_after, note, actor_name, created_at
    FROM stock_movements
    WHERE (${from} = '' OR (created_at AT TIME ZONE ${TZ})::date >= NULLIF(${from}, '')::date)
      AND (${to} = '' OR (created_at AT TIME ZONE ${TZ})::date <= NULLIF(${to}, '')::date)
      AND (${actor} = '' OR actor_name = ${actor})
      AND (${q} = '' OR product_name ILIKE '%' || ${q} || '%' OR note ILIKE '%' || ${q} || '%')
      AND (${kind} = '' OR kind = ${kind})
    ORDER BY created_at DESC LIMIT ${PAGE_SIZE} OFFSET ${offset}` : [];

  const activity = tab === 'aktivitas' ? await sql`
    SELECT id, actor_name, action, detail, created_at
    FROM activity_log
    WHERE (${from} = '' OR (created_at AT TIME ZONE ${TZ})::date >= NULLIF(${from}, '')::date)
      AND (${to} = '' OR (created_at AT TIME ZONE ${TZ})::date <= NULLIF(${to}, '')::date)
      AND (${actor} = '' OR actor_name = ${actor})
      AND (${q} = '' OR detail ILIKE '%' || ${q} || '%')
      AND (${groupActions} = '' OR action = ANY(string_to_array(${groupActions}, ',')))
    ORDER BY created_at DESC LIMIT ${PAGE_SIZE} OFFSET ${offset}` : [];

  const actors = await sql`
    SELECT DISTINCT actor_name FROM (
      SELECT actor_name FROM activity_log
      UNION
      SELECT actor_name FROM stock_movements
    ) t WHERE actor_name <> '' ORDER BY actor_name`;

  const tabs = [
    { key: 'stok', label: 'Perubahan Stok', href: queryUrl({ tab: 'stok', group: '', page: '' }), count: Number(movementTotalRaw) },
    { key: 'aktivitas', label: 'Log Aktivitas', href: queryUrl({ tab: 'aktivitas', kind: '', page: '' }), count: Number(activityTotalRaw) },
  ];

  const pager = totalPages > 1 ? (
    <div className="flex flex-wrap items-center justify-between gap-3 px-4 sm:px-5 py-4 border-t border-slate-200">
      <p className="text-xs text-slate-600">Halaman {page} dari {totalPages} &middot; {filteredTotal} baris</p>
      <div className="flex gap-2">
        {page > 1 ? (
          <PendingLink href={queryUrl({ page: page > 2 ? String(page - 1) : '' })} scroll={false} className={pagerCls}>Sebelumnya</PendingLink>
        ) : <span className={pagerDisabled}>Sebelumnya</span>}
        {page < totalPages ? (
          <PendingLink href={queryUrl({ page: String(page + 1) })} scroll={false} className={pagerCls}>Berikutnya</PendingLink>
        ) : <span className={pagerDisabled}>Berikutnya</span>}
      </div>
    </div>
  ) : null;

  const tabCls = (active: boolean) => `inline-flex items-center gap-2 h-11 px-4 rounded-lg text-sm font-medium border transition-colors ${
    active ? 'bg-red-600 text-white border-red-600' : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
  }`;

  return (
    <>
      <PageHeader
        title="Riwayat Perubahan"
        subtitle="Catatan siapa mengubah apa dan kapan - gunakan filter untuk audit, 50 baris per halaman."
      />

      <div className="flex flex-wrap gap-2 mb-4" role="group" aria-label="Jenis riwayat">
        {tabs.map((t) => (
          <PendingLink
            key={t.key} href={t.href} scroll={false}
            aria-current={tab === t.key ? 'page' : undefined}
            className={tabCls(tab === t.key)}
          >
            {t.key === 'stok' ? <History className="w-4 h-4" aria-hidden /> : <Activity className="w-4 h-4" aria-hidden />}
            {t.label}
            <span className={`rounded-full px-2 py-0.5 text-[11px] tabular ${tab === t.key ? 'bg-white/15' : 'bg-slate-100 text-slate-600'}`}>Total {t.count}</span>
          </PendingLink>
        ))}
      </div>

      <FilterDisclosure count={activeFilterCount}>
        <form method="get" action="/riwayat" className="flex flex-wrap items-end gap-3">
          <input type="hidden" name="tab" value={tab} />
          <label className="flex flex-col gap-1 text-xs font-medium text-slate-600 w-full sm:w-auto">
            Dari tanggal
            <input type="date" name="from" defaultValue={from} className={`${filterInput} w-full sm:w-auto`} />
          </label>
          <label className="flex flex-col gap-1 text-xs font-medium text-slate-600 w-full sm:w-auto">
            Sampai tanggal
            <input type="date" name="to" defaultValue={to} className={`${filterInput} w-full sm:w-auto`} />
          </label>
          <label className="flex flex-col gap-1 text-xs font-medium text-slate-600 w-full sm:w-auto">
            Aktor
            <select name="actor" defaultValue={actor} className={`${filterInput} w-full sm:w-auto sm:min-w-[150px]`}>
              <option value="">Semua aktor</option>
              {actors.map((a) => <option key={a.actor_name as string} value={a.actor_name as string}>{a.actor_name as string}</option>)}
            </select>
          </label>
          {tab === 'aktivitas' ? (
            <label className="flex flex-col gap-1 text-xs font-medium text-slate-600 w-full sm:w-auto">
              Kelompok aksi
              <select name="group" defaultValue={groupKey} className={`${filterInput} w-full sm:w-auto sm:min-w-[150px]`}>
                <option value="">Semua aksi</option>
                {Object.entries(ACTION_GROUPS).map(([k, g]) => <option key={k} value={k}>{g.label}</option>)}
              </select>
            </label>
          ) : (
            <label className="flex flex-col gap-1 text-xs font-medium text-slate-600 w-full sm:w-auto">
              Jenis perubahan
              <select name="kind" defaultValue={kind} className={`${filterInput} w-full sm:w-auto sm:min-w-[150px]`}>
                <option value="">Semua jenis</option>
                {Object.entries(KIND).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
              </select>
            </label>
          )}
          <label className="flex flex-col gap-1 text-xs font-medium text-slate-600 flex-1 min-w-[180px]">
            Cari
            <input
              type="search" name="q" defaultValue={q}
              placeholder={tab === 'aktivitas' ? 'Cari detail aktivitas...' : 'Cari barang atau catatan...'}
              className={`${filterInput} w-full`}
            />
          </label>
          <button type="submit" className="h-11 px-4 rounded-lg bg-red-600 hover:bg-red-700 text-white text-sm font-medium cursor-pointer transition-colors">
            Terapkan
          </button>
          {hasFilter && (
            <a href={`/riwayat?tab=${tab}`} className="inline-flex items-center h-11 px-4 rounded-lg border border-slate-200 bg-white text-sm font-medium text-slate-700 hover:bg-slate-50 transition-colors">
              Reset
            </a>
          )}
        </form>
      </FilterDisclosure>

      {tab === 'stok' ? (
        <Card title="Perubahan Stok" subtitle={`Menampilkan ${movements.length} dari ${filteredTotal} baris${totalPages > 1 ? ` (halaman ${page} dari ${totalPages})` : ''}`}>
          {movements.length === 0 ? (
            <EmptyState
              icon={<History className="w-6 h-6" aria-hidden />}
              title={hasFilter ? 'Tidak ada data yang cocok' : 'Belum ada perubahan stok'}
              text={hasFilter ? 'Coba ubah atau reset filter.' : undefined}
            />
          ) : (
            <>
              <div className="hidden xl:block overflow-x-auto">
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
                      const k = KIND[m.kind as string] || { label: (m.kind as string).replaceAll('_', ' '), tone: 'slate' as const };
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
              <ul className="xl:hidden divide-y divide-slate-100">
                {movements.map((m) => {
                  const k = KIND[m.kind as string] || { label: (m.kind as string).replaceAll('_', ' '), tone: 'slate' as const };
                  return (
                    <li key={m.id as number} className="px-4 sm:px-5 py-3.5">
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <p className="text-sm font-medium text-slate-900 break-words">{m.product_name as string}</p>
                          <p className="mt-0.5 text-xs text-slate-600">{fmt(m.created_at as string)} &middot; {m.actor_name as string}</p>
                        </div>
                        <Badge tone={k.tone}>{k.label}</Badge>
                      </div>
                      <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-600">
                        <span>
                          Jumlah <b className={`font-semibold tabular ${Number(m.qty) < 0 ? 'text-red-700' : 'text-emerald-700'}`}>{Number(m.qty) > 0 ? '+' : ''}{m.qty as number}</b>
                        </span>
                        <span>
                          Stok {m.stock_before as number} <span aria-hidden>-&gt;</span> <b className="font-semibold text-slate-900 tabular">{m.stock_after as number}</b>
                        </span>
                      </div>
                      {m.note ? <p className="mt-1.5 text-xs text-slate-600 break-words">{m.note as string}</p> : null}
                    </li>
                  );
                })}
              </ul>
              {pager}
            </>
          )}
        </Card>
      ) : (
        <Card title="Log Aktivitas" subtitle={`Menampilkan ${activity.length} dari ${filteredTotal} baris${totalPages > 1 ? ` (halaman ${page} dari ${totalPages})` : ''}`}>
          {activity.length === 0 ? (
            <EmptyState
              icon={<Activity className="w-6 h-6" aria-hidden />}
              title={hasFilter ? 'Tidak ada data yang cocok' : 'Belum ada aktivitas'}
              text={hasFilter ? 'Coba ubah atau reset filter.' : undefined}
            />
          ) : (
            <>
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
                      {actionLabel(a.action as string)}
                    </Badge>
                  </li>
                ))}
              </ul>
              {pager}
            </>
          )}
        </Card>
      )}
    </>
  );
}
