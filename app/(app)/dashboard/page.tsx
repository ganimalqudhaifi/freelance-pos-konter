import Link from 'next/link';
import {
  Wallet, TrendingUp, ReceiptText, Package, AlertTriangle, ArrowRight, ShieldCheck, ShieldOff, Boxes, Flag,
} from 'lucide-react';
import { sql, currentUser, allowEmployeeEditSales, pendingCorrectionCount, pendingPulsaCorrectionCount, rupiah } from '@/lib/db';
import { PageHeader, StatCard, Card, EmptyState, Badge } from '@/components/ui';

export const dynamic = 'force-dynamic';

const TZ = 'Asia/Jakarta';

export default async function DashboardPage() {
  const user = await currentUser();
  if (!user) return null;
  const isOwner = user.role === 'owner';
  const allowEdit = await allowEmployeeEditSales();
  const pendingCorrections = isOwner ? await pendingCorrectionCount() : 0;
  const pendingPulsaCorrections = isOwner ? await pendingPulsaCorrectionCount() : 0;

  const today = (await sql`
    SELECT count(*)::int AS count,
           coalesce(sum(total), 0)::bigint AS revenue,
           coalesce(sum((unit_price - unit_cost) * qty), 0)::bigint AS profit
    FROM sales
    WHERE (created_at AT TIME ZONE ${TZ})::date = (now() AT TIME ZONE ${TZ})::date`)[0];

  const lowStock = await sql`
    SELECT id, name, stock, min_stock FROM products
    WHERE stock <= min_stock ORDER BY stock ASC, name ASC LIMIT 6`;

  const recent = await sql`
    SELECT id, product_name, qty, unit_price, total, created_by_name, created_at
    FROM sales ORDER BY created_at DESC LIMIT 8`;

  const series = isOwner
    ? await sql`
        WITH days AS (
          SELECT generate_series(
            (now() AT TIME ZONE ${TZ})::date - 6,
            (now() AT TIME ZONE ${TZ})::date,
            interval '1 day'
          )::date AS d
        )
        SELECT to_char(d, 'YYYY-MM-DD') AS day,
               coalesce(sum(s.total), 0)::bigint AS revenue,
               coalesce(sum((s.unit_price - s.unit_cost) * s.qty), 0)::bigint AS profit,
               count(s.id)::int AS count
        FROM days
        LEFT JOIN sales s ON (s.created_at AT TIME ZONE ${TZ})::date = days.d
        GROUP BY d ORDER BY d`
    : [];

  const stockValue = isOwner
    ? (await sql`SELECT coalesce(sum(cost_price * stock), 0)::bigint AS modal, coalesce(sum(sell_price * stock), 0)::bigint AS jual, coalesce(sum(stock), 0)::int AS units FROM products`)[0]
    : null;

  const totalUnits = (await sql`SELECT coalesce(sum(stock), 0)::int AS units, count(*)::int AS items FROM products`)[0];
  const lowCount = (await sql`SELECT count(*)::int AS n FROM products WHERE stock > 0 AND stock <= min_stock`)[0];
  const outCount = (await sql`SELECT count(*)::int AS n FROM products WHERE stock <= 0`)[0];

  const maxRev = Math.max(1, ...series.map((s) => Number(s.revenue)));
  const fmtShort = (n: number) => n >= 1_000_000 ? `${(n / 1_000_000).toFixed(1)}jt` : n >= 1000 ? `${Math.round(n / 1000)}rb` : String(n);
  const dayLabel = (d: string) => new Date(d + 'T00:00:00').toLocaleDateString('id-ID', { weekday: 'short' });

  return (
    <>
      <PageHeader
        title={`Halo, ${user.name.split(' ')[0]}`}
        subtitle={isOwner ? 'Ringkasan penjualan dan laba toko hari ini.' : 'Ringkasan penjualan hari ini dan kondisi stok.'}
        actions={
          <Link
            href="/kasir"
            className="inline-flex items-center gap-2 h-11 px-4 rounded-lg bg-red-600 hover:bg-red-700 text-white text-sm font-medium transition-colors"
          >
            <ReceiptText className="w-4 h-4" aria-hidden /> Catat Transaksi
          </Link>
        }
      />

      {isOwner && (pendingCorrections > 0 || pendingPulsaCorrections > 0) && (
        <div className="mb-4 grid gap-2">
          {pendingCorrections > 0 && (
            <Link
              href="/kasir?view=koreksi"
              className="flex items-center gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900 hover:bg-amber-100 transition-colors"
            >
              <Flag className="w-5 h-5 shrink-0 text-amber-600" aria-hidden />
              <span><b className="font-semibold">{pendingCorrections}</b> permintaan koreksi transaksi menunggu persetujuan.</span>
              <ArrowRight className="w-4 h-4 ml-auto shrink-0" aria-hidden />
            </Link>
          )}
          {pendingPulsaCorrections > 0 && (
            <Link
              href="/stok"
              className="flex items-center gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900 hover:bg-amber-100 transition-colors"
            >
              <Flag className="w-5 h-5 shrink-0 text-amber-600" aria-hidden />
              <span><b className="font-semibold">{pendingPulsaCorrections}</b> permintaan koreksi pulsa menunggu persetujuan.</span>
              <ArrowRight className="w-4 h-4 ml-auto shrink-0" aria-hidden />
            </Link>
          )}
        </div>
      )}

      <div className="grid grid-cols-2 xl:grid-cols-4 gap-3 sm:gap-4">
        <StatCard
          label="Penjualan Hari Ini"
          value={rupiah(Number(today.revenue))}
          sub={`${today.count} transaksi`}
          icon={<Wallet className="w-5 h-5" aria-hidden />}
        />
        {isOwner ? (
          <>
            <StatCard
              label="Laba Bersih Hari Ini"
              value={rupiah(Number(today.profit))}
              sub="Penjualan dikurangi modal"
              tone="positive"
              icon={<TrendingUp className="w-5 h-5" aria-hidden />}
            />
          </>
        ) : (
          <>
            <StatCard
              label="Jumlah Transaksi"
              value={String(today.count)}
              sub="Transaksi tercatat hari ini"
              icon={<ReceiptText className="w-5 h-5" aria-hidden />}
            />
            <StatCard
              label="Izin Edit Transaksi"
              value={allowEdit ? 'Aktif' : 'Nonaktif'}
              sub={allowEdit ? 'Kamu bisa mengubah transaksi' : 'Hanya owner yang bisa mengubah'}
              tone={allowEdit ? 'positive' : 'default'}
              icon={allowEdit ? <ShieldCheck className="w-5 h-5" aria-hidden /> : <ShieldOff className="w-5 h-5" aria-hidden />}
            />
          </>
        )}
        <StatCard
          label="Stok Menipis"
          value={String(lowCount.n)}
          sub={`${totalUnits.items} barang, ${totalUnits.units} unit`}
          tone={lowCount.n > 0 ? 'warn' : 'default'}
          icon={<AlertTriangle className="w-5 h-5" aria-hidden />}
        />
        {isOwner && (
          <StatCard
            label="Stok Habis"
            value={String(outCount.n)}
            sub="Barang dengan stok 0"
            tone={outCount.n > 0 ? 'warn' : 'default'}
            icon={<Package className="w-5 h-5" aria-hidden />}
          />
        )}
      </div>

      <div className="mt-4 flex flex-col gap-4">
      {isOwner && stockValue && (
        <div className="order-2 xl:order-1 rounded-xl bg-slate-950 text-slate-100 p-5 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <span className="w-10 h-10 rounded-lg bg-slate-800 grid place-items-center text-red-400">
              <Boxes className="w-5 h-5" aria-hidden />
            </span>
            <div>
              <p className="text-xs uppercase tracking-wide text-slate-400">Nilai stok (harga modal)</p>
              <p className="text-xl font-semibold tabular">{rupiah(Number(stockValue.modal))}</p>
            </div>
          </div>
          <div className="text-right">
            <p className="text-xs uppercase tracking-wide text-slate-400">Potensi omzet</p>
            <p className="text-xl font-semibold tabular text-red-400">{rupiah(Number(stockValue.jual))}</p>
          </div>
        </div>
      )}

      <div className="order-1 xl:order-2 grid grid-cols-1 xl:grid-cols-3 gap-4 items-start">
        {isOwner && (
          <Card title="Penjualan 7 Hari Terakhir" subtitle="Batang merah = omzet, angka di bawah = laba bersih" className="order-2 xl:order-1 xl:col-span-2">
            <div className="p-4 sm:p-5">
              <div className="grid grid-cols-7 gap-2 sm:gap-4 items-end h-52" role="group" aria-label="Grafik penjualan 7 hari terakhir">
                {series.map((s) => {
                  const rev = Number(s.revenue);
                  const h = rev > 0 ? Math.max(4, Math.round((rev / maxRev) * 100)) : 0;
                  const fullDay = new Date(s.day + 'T12:00:00').toLocaleDateString('id-ID', { weekday: 'long', day: 'numeric', month: 'short' });
                  return (
                    <div
                      key={s.day}
                      role="img"
                      aria-label={`${fullDay}: omzet ${rupiah(rev)}, laba bersih ${rupiah(Number(s.profit))}`}
                      className="flex flex-col items-center justify-end h-full gap-1.5 group"
                    >
                      {rev > 0 && <span aria-hidden className="text-[11px] text-slate-500 tabular">{fmtShort(rev)}</span>}
                      <div
                        aria-hidden
                        className="w-full max-w-10 rounded-t-md bg-red-500 group-hover:bg-red-600 transition-colors"
                        style={{ height: `${h}%` }}
                      />
                      <span aria-hidden className="text-[11px] font-medium text-slate-600">{dayLabel(s.day)}</span>
                      <span aria-hidden className="text-[11px] text-slate-500 tabular">{fmtShort(Number(s.profit))}</span>
                    </div>
                  );
                })}
              </div>
            </div>
          </Card>
        )}

        <Card
          title="Stok Perlu Perhatian"
          subtitle="Barang dengan stok menipis atau habis"
          className={`order-1 xl:order-2 ${isOwner ? '' : 'xl:col-span-3'}`}
          actions={<Link href="/stok" className="text-sm font-medium text-red-700 hover:text-red-800 inline-flex items-center gap-1 min-h-11 -my-3">Kelola stok <ArrowRight className="w-4 h-4" aria-hidden /></Link>}
        >
          {lowStock.length === 0 ? (
            <EmptyState icon={<Package className="w-6 h-6" aria-hidden />} title="Semua stok aman" text="Tidak ada barang yang menipis saat ini." />
          ) : (
            <ul className="divide-y divide-slate-100">
              {lowStock.map((p) => (
                <li key={p.id} className="flex items-center justify-between gap-3 px-4 sm:px-5 py-3">
                  <span className="text-sm text-slate-800 truncate">{p.name}</span>
                  <Badge tone={Number(p.stock) === 0 ? 'red' : 'amber'}>
                    {p.stock === 0 ? 'Habis' : `Sisa ${p.stock}`} / min {p.min_stock}
                  </Badge>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>

      <Card
        title="Transaksi Terbaru"
        subtitle="8 transaksi terakhir"
        className="order-3"
        actions={<Link href="/kasir" className="text-sm font-medium text-red-700 hover:text-red-800 inline-flex items-center gap-1 min-h-11 -my-3">Lihat semua <ArrowRight className="w-4 h-4" aria-hidden /></Link>}
      >
        {recent.length === 0 ? (
          <EmptyState icon={<ReceiptText className="w-6 h-6" aria-hidden />} title="Belum ada transaksi" text="Transaksi yang dicatat karyawan atau owner akan muncul di sini.">
            <Link href="/kasir" className="inline-flex items-center gap-2 h-11 px-4 rounded-lg bg-red-600 hover:bg-red-700 text-white text-sm font-medium">Catat transaksi pertama</Link>
          </EmptyState>
        ) : (
          <>
            <div className="hidden xl:block overflow-x-auto">
              <table className="w-full text-sm min-w-[640px]">
                <thead>
                  <tr className="text-left text-xs uppercase tracking-wide text-slate-500 border-b border-slate-200">
                    <th className="px-4 sm:px-5 py-3 font-medium">Waktu</th>
                    <th className="px-4 py-3 font-medium">Barang</th>
                    <th className="px-4 py-3 font-medium text-right">Qty</th>
                    <th className="px-4 py-3 font-medium text-right">Total</th>
                    <th className="px-4 py-3 font-medium">Petugas</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {recent.map((s) => (
                    <tr key={s.id} className="hover:bg-slate-50 transition-colors">
                      <td className="px-4 sm:px-5 py-3 text-slate-600 whitespace-nowrap tabular">
                        {new Date(s.created_at).toLocaleString('id-ID', { timeZone: TZ, day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' })}
                      </td>
                      <td className="px-4 py-3 text-slate-900 font-medium">{s.product_name}</td>
                      <td className="px-4 py-3 text-right tabular text-slate-700">{s.qty}</td>
                      <td className="px-4 py-3 text-right tabular font-medium text-slate-900">{rupiah(Number(s.total))}</td>
                      <td className="px-4 py-3 text-slate-600">{s.created_by_name}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <ul className="xl:hidden divide-y divide-slate-100">
              {recent.map((s) => (
                <li key={s.id} className="flex items-start justify-between gap-3 px-4 sm:px-5 py-3">
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-slate-900 break-words">{s.product_name}</p>
                    <p className="text-xs text-slate-600 mt-0.5">
                      {new Date(s.created_at).toLocaleString('id-ID', { timeZone: TZ, day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' })}
                      {' '}&middot; {s.qty} unit &middot; {s.created_by_name}
                    </p>
                  </div>
                  <p className="shrink-0 text-sm font-semibold text-slate-900 tabular">{rupiah(Number(s.total))}</p>
                </li>
              ))}
            </ul>
          </>
        )}
      </Card>
      </div>
    </>
  );
}
