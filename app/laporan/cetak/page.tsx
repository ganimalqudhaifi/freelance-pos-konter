import { redirect } from 'next/navigation';
import { sql, currentUser, rupiah } from '@/lib/db';

export const dynamic = 'force-dynamic';

const TZ = 'Asia/Jakarta';
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

export default async function CetakLaporanPage({ searchParams }: { searchParams: Promise<{ dari?: string; sampai?: string }> }) {
  const user = await currentUser();
  if (!user) redirect('/login');
  if (user.role !== 'owner') redirect('/dashboard');

  const sp = await searchParams;
  const today = new Date().toLocaleDateString('en-CA', { timeZone: TZ });
  const dari = sp.dari && DATE_RE.test(sp.dari) ? sp.dari : today;
  const sampai = sp.sampai && DATE_RE.test(sp.sampai) ? sp.sampai : dari;
  const [fromDay, toDay] = dari <= sampai ? [dari, sampai] : [sampai, dari];

  const summary = (await sql`
    SELECT count(*)::int AS count, coalesce(sum(qty), 0)::bigint AS units,
           coalesce(sum(total), 0)::bigint AS revenue,
           coalesce(sum(unit_cost * qty), 0)::bigint AS cost,
           coalesce(sum((unit_price - unit_cost) * qty), 0)::bigint AS profit
    FROM sales WHERE (created_at AT TIME ZONE ${TZ})::date BETWEEN ${fromDay}::date AND ${toDay}::date`)[0];

  const perProduct = await sql`
    SELECT product_name, sum(qty)::bigint AS units, sum(total)::bigint AS revenue,
           sum(unit_cost * qty)::bigint AS cost, sum((unit_price - unit_cost) * qty)::bigint AS profit
    FROM sales WHERE (created_at AT TIME ZONE ${TZ})::date BETWEEN ${fromDay}::date AND ${toDay}::date
    GROUP BY product_name ORDER BY profit DESC, units DESC`;

  const perStaff = await sql`
    SELECT created_by_name AS name, count(*)::int AS count, sum(total)::bigint AS revenue,
           sum((unit_price - unit_cost) * qty)::bigint AS profit
    FROM sales WHERE (created_at AT TIME ZONE ${TZ})::date BETWEEN ${fromDay}::date AND ${toDay}::date
    GROUP BY 1 ORDER BY revenue DESC`;

  const fmtDate = (d: string) => new Date(d + 'T12:00:00').toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' });
  const printed = new Date().toLocaleString('id-ID', { timeZone: TZ, day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit' });

  return (
    <div className="min-h-screen bg-slate-100 py-8 px-4 print:bg-white print:p-0">
      <div className="mx-auto max-w-4xl">
        <div className="mb-4 flex justify-end gap-2 print:hidden">
          <a href={`/laporan?dari=${fromDay}&sampai=${toDay}`} className="h-11 px-4 inline-flex items-center rounded-lg border border-slate-300 bg-white text-sm text-slate-700">Kembali</a>
          <button type="button" className="h-11 px-4 rounded-lg bg-slate-900 text-white text-sm font-medium cursor-pointer" id="print-btn">Cetak / Simpan PDF</button>
        </div>

        <article className="bg-white rounded-xl border border-slate-200 p-8 print:border-0 print:rounded-none print:p-0">
          <header className="border-b-2 border-slate-900 pb-4 mb-6">
            <h1 className="text-2xl font-bold text-slate-900">Laporan Penjualan - POS (Point of Sale) ADA CELL</h1>
            <p className="text-sm text-slate-600 mt-1">
              Periode {fromDay === toDay ? fmtDate(fromDay) : `${fmtDate(fromDay)} s/d ${fmtDate(toDay)}`}
            </p>
            <p className="text-xs text-slate-500 mt-0.5">Dicetak {printed} oleh {user.name}</p>
          </header>

          <section className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-8">
            {[
              ['Total Omzet', rupiah(Number(summary.revenue))],
              ['Total Modal', rupiah(Number(summary.cost))],
              ['Laba Bersih', rupiah(Number(summary.profit))],
              ['Transaksi', `${summary.count} (${summary.units} unit)`],
            ].map(([k, v]) => (
              <div key={k} className="rounded-lg border border-slate-200 p-3">
                <p className="text-[11px] uppercase tracking-wide text-slate-500">{k}</p>
                <p className="text-base font-semibold text-slate-900 tabular mt-1">{v}</p>
              </div>
            ))}
          </section>

          <section className="mb-8">
            <h2 className="text-sm font-semibold text-slate-900 mb-2">Laba per Barang</h2>
            {perProduct.length === 0 ? (
              <p className="text-sm text-slate-500">Tidak ada transaksi pada periode ini.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[520px] text-xs border-collapse">
                  <thead>
                    <tr className="border-b border-slate-300 text-left text-slate-600">
                      <th className="py-2 pr-2 font-semibold">No</th>
                      <th className="py-2 pr-2 font-semibold">Barang</th>
                      <th className="py-2 pr-2 font-semibold text-right">Unit</th>
                      <th className="py-2 pr-2 font-semibold text-right">Omzet</th>
                      <th className="py-2 pr-2 font-semibold text-right">Modal</th>
                      <th className="py-2 font-semibold text-right">Laba Bersih</th>
                    </tr>
                  </thead>
                  <tbody>
                    {perProduct.map((r, i) => (
                      <tr key={r.product_name as string} className="border-b border-slate-100">
                        <td className="py-1.5 pr-2 text-slate-500">{i + 1}</td>
                        <td className="py-1.5 pr-2 text-slate-900">{r.product_name as string}</td>
                        <td className="py-1.5 pr-2 text-right tabular whitespace-nowrap">{r.units as string}</td>
                        <td className="py-1.5 pr-2 text-right tabular whitespace-nowrap">{rupiah(Number(r.revenue))}</td>
                        <td className="py-1.5 pr-2 text-right tabular text-slate-600 whitespace-nowrap">{rupiah(Number(r.cost))}</td>
                        <td className="py-1.5 text-right tabular font-medium whitespace-nowrap">{rupiah(Number(r.profit))}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          <section>
            <h2 className="text-sm font-semibold text-slate-900 mb-2">Per Petugas</h2>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[420px] text-xs border-collapse">
                <thead>
                  <tr className="border-b border-slate-300 text-left text-slate-600">
                    <th className="py-2 pr-2 font-semibold">Petugas</th>
                    <th className="py-2 pr-2 font-semibold text-right">Transaksi</th>
                    <th className="py-2 pr-2 font-semibold text-right">Omzet</th>
                    <th className="py-2 font-semibold text-right">Laba Bersih</th>
                  </tr>
                </thead>
                <tbody>
                  {perStaff.length === 0 ? (
                    <tr>
                      <td colSpan={4} className="py-3 text-slate-500">Tidak ada transaksi pada periode ini.</td>
                    </tr>
                  ) : perStaff.map((r) => (
                    <tr key={r.name as string} className="border-b border-slate-100">
                      <td className="py-1.5 pr-2 text-slate-900">{r.name as string}</td>
                      <td className="py-1.5 pr-2 text-right tabular whitespace-nowrap">{r.count as number}</td>
                      <td className="py-1.5 pr-2 text-right tabular whitespace-nowrap">{rupiah(Number(r.revenue))}</td>
                      <td className="py-1.5 text-right tabular font-medium whitespace-nowrap">{rupiah(Number(r.profit))}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </article>
      </div>
      <script dangerouslySetInnerHTML={{ __html: `document.getElementById('print-btn').addEventListener('click', function(){ window.print(); });` }} />
    </div>
  );
}
