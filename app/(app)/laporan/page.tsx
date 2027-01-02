import { redirect } from 'next/navigation';
import { ArrowLeft, ArrowRight, Wallet, Coins, TrendingUp, Package, ReceiptText, BarChart3 } from 'lucide-react';
import Link from 'next/link';
import { sql, currentUser, rupiah } from '@/lib/db';
import { PageHeader, StatCard, Card, EmptyState, Badge } from '@/components/ui';
import PendingLink from '@/components/PendingLink';

export const dynamic = 'force-dynamic';

const TZ = 'Asia/Jakarta';
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

function shiftDay(day: string, delta: number) {
  const d = new Date(day + 'T12:00:00Z');
  d.setUTCDate(d.getUTCDate() + delta);
  return d.toISOString().slice(0, 10);
}

export default async function LaporanPage({ searchParams }: { searchParams: Promise<{ dari?: string; sampai?: string }> }) {
  const user = await currentUser();
  if (!user) redirect('/login');
  if (user.role !== 'owner') redirect('/dashboard');

  const sp = await searchParams;
  const today = new Date().toLocaleDateString('en-CA', { timeZone: TZ });
  const dari = sp.dari && DATE_RE.test(sp.dari) ? sp.dari : today;
  const sampai = sp.sampai && DATE_RE.test(sp.sampai) ? sp.sampai : dari;
  const [fromDay, toDay] = dari <= sampai ? [dari, sampai] : [sampai, dari];

  const summary = (await sql`
    SELECT count(*)::int AS count,
           coalesce(sum(qty), 0)::bigint AS units,
           coalesce(sum(total), 0)::bigint AS revenue,
           coalesce(sum(unit_cost * qty), 0)::bigint AS cost,
           coalesce(sum((unit_price - unit_cost) * qty), 0)::bigint AS profit
    FROM sales
    WHERE (created_at AT TIME ZONE ${TZ})::date BETWEEN ${fromDay}::date AND ${toDay}::date`)[0];

  const perProduct = await sql`
    SELECT product_name,
           sum(qty)::bigint AS units,
           sum(total)::bigint AS revenue,
           sum(unit_cost * qty)::bigint AS cost,
           sum((unit_price - unit_cost) * qty)::bigint AS profit
    FROM sales
    WHERE (created_at AT TIME ZONE ${TZ})::date BETWEEN ${fromDay}::date AND ${toDay}::date
    GROUP BY product_name
    ORDER BY profit DESC, units DESC`;

  const perDay = await sql`
    SELECT to_char((created_at AT TIME ZONE ${TZ})::date, 'YYYY-MM-DD') AS day,
           count(*)::int AS count,
           sum(total)::bigint AS revenue,
           sum((unit_price - unit_cost) * qty)::bigint AS profit
    FROM sales
    WHERE (created_at AT TIME ZONE ${TZ})::date BETWEEN ${fromDay}::date AND ${toDay}::date
    GROUP BY 1 ORDER BY 1 DESC`;

  const perStaff = await sql`
    SELECT created_by_name AS name,
           count(*)::int AS count,
           sum(total)::bigint AS revenue,
           sum((unit_price - unit_cost) * qty)::bigint AS profit
    FROM sales
    WHERE (created_at AT TIME ZONE ${TZ})::date BETWEEN ${fromDay}::date AND ${toDay}::date
    GROUP BY 1 ORDER BY revenue DESC`;

  const revenue = Number(summary.revenue);
  const cost = Number(summary.cost);
  const profit = Number(summary.profit);
  const margin = revenue > 0 ? ((profit / revenue) * 100).toFixed(1) : '0.0';
  const isToday = fromDay === today && toDay === today;
  const is7Days = fromDay === shiftDay(today, -6) && toDay === today;
  const isThisMonth = fromDay === `${today.slice(0, 8)}01` && toDay === today;
  const periodLabel = fromDay === toDay
    ? new Date(fromDay + 'T12:00:00').toLocaleDateString('id-ID', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })
    : `${new Date(fromDay + 'T12:00:00').toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' })} - ${new Date(toDay + 'T12:00:00').toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' })}`;
  const presetCls = (active: boolean) => `h-11 px-3 inline-flex items-center justify-center rounded-lg border text-sm transition-colors whitespace-nowrap ${
    active ? 'bg-red-600 border-red-600 text-white font-medium' : 'border-slate-300 bg-white hover:bg-slate-50 text-slate-700'
  }`;

  return (
    <>
      <PageHeader
        title="Laporan Penjualan"
        subtitle={`Periode: ${periodLabel}.`}
        actions={
          <Link href={`/laporan/cetak?dari=${fromDay}&sampai=${toDay}`} target="_blank" className="inline-flex items-center gap-2 h-11 px-4 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-800 text-sm font-medium transition-colors">
            <ReceiptText className="w-4 h-4" aria-hidden /> Cetak / PDF
          </Link>
        }
      />

      <Card className="mb-4">
        <form method="GET" className="p-4 sm:p-5 flex flex-wrap items-end gap-3">
          <label className="block flex-1 basis-[140px] sm:flex-none">
            <span className="block text-sm font-medium text-slate-700 mb-1.5">Dari tanggal</span>
            <input type="date" name="dari" defaultValue={fromDay} max={today} className="w-full h-11 rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:border-red-500 focus:ring-2 focus:ring-red-500/20 outline-none transition" />
          </label>
          <label className="block flex-1 basis-[140px] sm:flex-none">
            <span className="block text-sm font-medium text-slate-700 mb-1.5">Sampai tanggal</span>
            <input type="date" name="sampai" defaultValue={toDay} max={today} className="w-full h-11 rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:border-red-500 focus:ring-2 focus:ring-red-500/20 outline-none transition" />
          </label>
          <button type="submit" className="w-full sm:w-auto h-11 px-4 rounded-lg bg-red-600 hover:bg-red-700 text-white text-sm font-medium cursor-pointer transition-colors">Tampilkan</button>
          <div className="grid grid-cols-3 gap-2 w-full sm:w-auto sm:ml-auto sm:flex sm:items-center">
            <PendingLink href={`/laporan?dari=${today}&sampai=${today}`} aria-current={isToday ? 'page' : undefined} className={presetCls(isToday)}>Hari ini</PendingLink>
            <PendingLink href={`/laporan?dari=${shiftDay(today, -6)}&sampai=${today}`} aria-current={is7Days ? 'page' : undefined} className={presetCls(is7Days)}>7 hari</PendingLink>
            <PendingLink href={`/laporan?dari=${today.slice(0, 8)}01&sampai=${today}`} aria-current={isThisMonth ? 'page' : undefined} className={presetCls(isThisMonth)}>Bulan ini</PendingLink>
          </div>
        </form>
      </Card>

      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <StatCard label="Total Omzet" value={rupiah(revenue)} sub="Total omzet penjualan" icon={<Coins className="w-5 h-5" aria-hidden />} />
        <StatCard label="Total Modal (HPP)" value={rupiah(cost)} sub="Modal barang yang terjual" icon={<Package className="w-5 h-5" aria-hidden />} />
        <StatCard label="Laba Bersih" value={rupiah(profit)} sub={`Margin ${margin}%`} tone="positive" icon={<TrendingUp className="w-5 h-5" aria-hidden />} />
        <StatCard label="Transaksi" value={String(summary.count)} sub={`${summary.units} unit terjual`} icon={<Wallet className="w-5 h-5" aria-hidden />} />
      </div>

      <div className="mt-4 grid grid-cols-1 xl:grid-cols-2 gap-4 items-start">
        <Card title="Laba per Barang" subtitle={`Semua barang terjual, diurutkan dari laba bersih terbesar (${perProduct.length} barang)`}>
          {perProduct.length === 0 ? (
            <EmptyState icon={<BarChart3 className="w-6 h-6" aria-hidden />} title="Belum ada penjualan" text="Tidak ada transaksi pada periode ini." />
          ) : (
            <>
              <div className="hidden xl:block overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="text-left text-xs uppercase tracking-wide text-slate-500 border-b border-slate-200">
                      <th className="pl-4 pr-2 sm:pl-5 py-3 font-medium">Barang</th>
                      <th className="px-2 py-3 font-medium text-right">Unit</th>
                      <th className="px-2 py-3 font-medium text-right">Omzet</th>
                      <th className="px-2 py-3 font-medium text-right">Modal</th>
                      <th className="pl-2 pr-4 sm:pr-5 py-3 font-medium text-right">Laba</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {perProduct.map((r) => (
                      <tr key={r.product_name as string} className="hover:bg-slate-50 transition-colors">
                        <td className="pl-4 pr-2 sm:pl-5 py-3 text-slate-900 font-medium">{r.product_name as string}</td>
                        <td className="px-2 py-3 text-right tabular text-slate-700 whitespace-nowrap">{r.units as string}</td>
                        <td className="px-2 py-3 text-right tabular text-slate-700 whitespace-nowrap">{rupiah(Number(r.revenue))}</td>
                        <td className="px-2 py-3 text-right tabular text-slate-500 whitespace-nowrap">{rupiah(Number(r.cost))}</td>
                        <td className="pl-2 pr-4 sm:pr-5 py-3 text-right tabular font-medium text-emerald-700 whitespace-nowrap">{rupiah(Number(r.profit))}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <ul className="xl:hidden divide-y divide-slate-100">
                {perProduct.map((r) => (
                  <li key={r.product_name as string} className="px-4 sm:px-5 py-3">
                    <div className="flex items-start justify-between gap-3">
                      <p className="text-sm font-medium text-slate-900 break-words">{r.product_name as string}</p>
                      <p className="shrink-0 text-sm font-medium text-emerald-700 tabular"><span className="sr-only">Laba </span>{rupiah(Number(r.profit))}</p>
                    </div>
                    <p className="mt-1 text-xs text-slate-600">
                      {r.units as string} unit &middot; Omzet {rupiah(Number(r.revenue))} &middot; Modal {rupiah(Number(r.cost))}
                    </p>
                  </li>
                ))}
              </ul>
            </>
          )}
        </Card>

        <div className="space-y-4">
          <Card title="Penjualan per Hari" subtitle="Rincian omzet dan laba tiap tanggal pada periode">
            {perDay.length === 0 ? (
              <EmptyState icon={<BarChart3 className="w-6 h-6" aria-hidden />} title="Belum ada data harian" />
            ) : (
              <>
                <div className="hidden xl:block overflow-x-auto">
                  <table className="w-full text-sm min-w-[420px]">
                    <thead>
                      <tr className="text-left text-xs uppercase tracking-wide text-slate-500 border-b border-slate-200">
                        <th className="px-4 sm:px-5 py-3 font-medium">Tanggal</th>
                        <th className="px-4 py-3 font-medium text-right">Transaksi</th>
                        <th className="px-4 py-3 font-medium text-right">Omzet</th>
                        <th className="px-4 py-3 font-medium text-right">Laba Bersih</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {perDay.map((r) => (
                        <tr key={r.day as string} className="hover:bg-slate-50 transition-colors">
                          <td className="px-4 sm:px-5 py-3 text-slate-800 whitespace-nowrap">
                            <Link href={`/laporan?dari=${r.day}&sampai=${r.day}`} className="inline-flex items-center min-h-11 -my-3 hover:text-red-700 underline-offset-2 hover:underline">
                              {new Date((r.day as string) + 'T12:00:00').toLocaleDateString('id-ID', { weekday: 'short', day: '2-digit', month: 'short' })}
                            </Link>
                          </td>
                          <td className="px-4 py-3 text-right tabular text-slate-700">{r.count as number}</td>
                          <td className="px-4 py-3 text-right tabular text-slate-700">{rupiah(Number(r.revenue))}</td>
                          <td className="px-4 py-3 text-right tabular font-medium text-emerald-700">{rupiah(Number(r.profit))}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <ul className="xl:hidden divide-y divide-slate-100">
                  {perDay.map((r) => (
                    <li key={r.day as string} className="flex items-start justify-between gap-3 px-4 sm:px-5 py-3">
                      <div>
                        <Link href={`/laporan?dari=${r.day}&sampai=${r.day}`} className="inline-flex items-center min-h-11 text-sm font-medium text-slate-900 hover:text-red-700 underline-offset-2 hover:underline">
                          {new Date((r.day as string) + 'T12:00:00').toLocaleDateString('id-ID', { weekday: 'short', day: '2-digit', month: 'short' })}
                        </Link>
                        <p className="text-xs text-slate-600">
                          {r.count as number} transaksi &middot; Omzet {rupiah(Number(r.revenue))}
                        </p>
                      </div>
                      <p className="shrink-0 text-sm font-medium text-emerald-700 tabular"><span className="sr-only">Laba bersih </span>{rupiah(Number(r.profit))}</p>
                    </li>
                  ))}
                </ul>
              </>
            )}
          </Card>

          <Card title="Per Petugas" subtitle="Kontribusi tiap akun pada periode ini">
            {perStaff.length === 0 ? (
              <EmptyState icon={<BarChart3 className="w-6 h-6" aria-hidden />} title="Belum ada data petugas" />
            ) : (
              <ul className="divide-y divide-slate-100">
                {perStaff.map((r) => (
                  <li key={r.name as string} className="flex items-center justify-between gap-3 px-4 sm:px-5 py-3">
                    <div>
                      <p className="text-sm font-medium text-slate-900">{r.name as string}</p>
                      <p className="text-xs text-slate-500">{r.count as number} transaksi</p>
                    </div>
                    <div className="text-right">
                      <p className="text-sm font-medium text-slate-900 tabular">{rupiah(Number(r.revenue))}</p>
                      <Badge tone="green">Laba {rupiah(Number(r.profit))}</Badge>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>
      </div>
    </>
  );
}
