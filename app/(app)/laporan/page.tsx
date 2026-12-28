import { redirect } from 'next/navigation';
import { ArrowLeft, ArrowRight, Wallet, Coins, TrendingUp, Package, ReceiptText, BarChart3 } from 'lucide-react';
import Link from 'next/link';
import { sql, currentUser, rupiah } from '@/lib/db';
import { PageHeader, StatCard, Card, EmptyState, Badge } from '@/components/ui';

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
    ORDER BY profit DESC, units DESC
    LIMIT 50`;

  const perDay = await sql`
    SELECT to_char((created_at AT TIME ZONE ${TZ})::date, 'YYYY-MM-DD') AS day,
           count(*)::int AS count,
           sum(total)::bigint AS revenue,
           sum((unit_price - unit_cost) * qty)::bigint AS profit
    FROM sales
    WHERE (created_at AT TIME ZONE ${TZ})::date BETWEEN ${fromDay}::date AND ${toDay}::date
    GROUP BY 1 ORDER BY 1 DESC
    LIMIT 31`;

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
  const periodLabel = fromDay === toDay
    ? new Date(fromDay + 'T12:00:00').toLocaleDateString('id-ID', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })
    : `${new Date(fromDay + 'T12:00:00').toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' })} - ${new Date(toDay + 'T12:00:00').toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' })}`;

  return (
    <>
      <PageHeader
        title="Laporan Penjualan"
        subtitle={`Periode: ${periodLabel}. Hanya owner yang bisa melihat laporan ini.`}
        actions={
          <Link href={`/laporan/cetak?dari=${fromDay}&sampai=${toDay}`} target="_blank" className="inline-flex items-center gap-2 h-11 px-4 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-800 text-sm font-medium transition-colors">
            <ReceiptText className="w-4 h-4" aria-hidden /> Cetak / PDF
          </Link>
        }
      />

      <Card className="mb-4">
        <form method="GET" className="p-4 sm:p-5 flex flex-wrap items-end gap-3">
          <label className="block">
            <span className="block text-sm font-medium text-slate-700 mb-1.5">Dari tanggal</span>
            <input type="date" name="dari" defaultValue={fromDay} max={today} className="h-11 rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20 outline-none" />
          </label>
          <label className="block">
            <span className="block text-sm font-medium text-slate-700 mb-1.5">Sampai tanggal</span>
            <input type="date" name="sampai" defaultValue={toDay} max={today} className="h-11 rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20 outline-none" />
          </label>
          <button type="submit" className="h-11 px-4 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-sm font-medium cursor-pointer transition-colors">Tampilkan</button>
          <div className="flex items-center gap-2 ml-auto">
            <Link href={`/laporan?dari=${today}&sampai=${today}`} className="h-11 px-3 inline-flex items-center rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-sm text-slate-700 transition-colors">Hari ini</Link>
            <Link href={`/laporan?dari=${shiftDay(today, -6)}&sampai=${today}`} className="h-11 px-3 inline-flex items-center rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-sm text-slate-700 transition-colors">7 hari</Link>
            <Link href={`/laporan?dari=${today.slice(0, 8)}01&sampai=${today}`} className="h-11 px-3 inline-flex items-center rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-sm text-slate-700 transition-colors">Bulan ini</Link>
          </div>
        </form>
      </Card>

      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <StatCard label="Laba Kotor" value={rupiah(revenue)} sub="Total omzet penjualan" icon={<Coins className="w-5 h-5" aria-hidden />} />
        <StatCard label="Total Modal (HPP)" value={rupiah(cost)} sub="Modal barang yang terjual" icon={<Package className="w-5 h-5" aria-hidden />} />
        <StatCard label="Laba Bersih" value={rupiah(profit)} sub={`Margin ${margin}%`} tone="positive" icon={<TrendingUp className="w-5 h-5" aria-hidden />} />
        <StatCard label="Transaksi" value={String(summary.count)} sub={`${summary.units} unit terjual`} icon={<Wallet className="w-5 h-5" aria-hidden />} />
      </div>

      <div className="mt-4 grid grid-cols-1 xl:grid-cols-2 gap-4">
        <Card title="Laba per Barang" subtitle="Diurutkan dari laba bersih terbesar">
          {perProduct.length === 0 ? (
            <EmptyState icon={<BarChart3 className="w-6 h-6" aria-hidden />} title="Belum ada penjualan" text="Tidak ada transaksi pada periode ini." />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm min-w-[560px]">
                <thead>
                  <tr className="text-left text-xs uppercase tracking-wide text-slate-500 border-b border-slate-200">
                    <th className="px-4 sm:px-5 py-3 font-medium">Barang</th>
                    <th className="px-4 py-3 font-medium text-right">Unit</th>
                    <th className="px-4 py-3 font-medium text-right">Omzet</th>
                    <th className="px-4 py-3 font-medium text-right">Modal</th>
                    <th className="px-4 py-3 font-medium text-right">Laba</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {perProduct.map((r) => (
                    <tr key={r.product_name as string} className="hover:bg-slate-50 transition-colors">
                      <td className="px-4 sm:px-5 py-3 text-slate-900 font-medium">{r.product_name as string}</td>
                      <td className="px-4 py-3 text-right tabular text-slate-700 whitespace-nowrap">{r.units as string}</td>
                      <td className="px-4 py-3 text-right tabular text-slate-700 whitespace-nowrap">{rupiah(Number(r.revenue))}</td>
                      <td className="px-4 py-3 text-right tabular text-slate-500 whitespace-nowrap">{rupiah(Number(r.cost))}</td>
                      <td className="px-4 py-3 text-right tabular font-medium text-emerald-700 whitespace-nowrap">{rupiah(Number(r.profit))}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>

        <div className="space-y-4">
          <Card title="Penjualan per Hari" subtitle="Maksimal 31 hari terakhir pada periode">
            {perDay.length === 0 ? (
              <EmptyState icon={<BarChart3 className="w-6 h-6" aria-hidden />} title="Belum ada data harian" />
            ) : (
              <div className="overflow-x-auto">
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
                          <Link href={`/laporan?dari=${r.day}&sampai=${r.day}`} className="hover:text-emerald-700 underline-offset-2 hover:underline">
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
