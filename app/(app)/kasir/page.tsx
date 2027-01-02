import Link from 'next/link';
import { sql, currentUser, allowEmployeeEditSales, getPulsaSettings, rupiah } from '@/lib/db';
import { PageHeader, Card, Badge } from '@/components/ui';
import SaleForm from '@/components/SaleForm';
import SalesTable, { SaleRow } from '@/components/SalesTable';
import { ShieldCheck, ShieldOff, Info } from 'lucide-react';

export const dynamic = 'force-dynamic';

const TZ = 'Asia/Jakarta';
const PERIODS = [
  { key: 'hari', label: 'Hari ini' },
  { key: 'kemarin', label: 'Kemarin' },
  { key: 'minggu', label: '7 Hari Terakhir' },
] as const;
type PeriodKey = (typeof PERIODS)[number]['key'];

function shiftDay(day: string, delta: number) {
  const d = new Date(day + 'T12:00:00Z');
  d.setUTCDate(d.getUTCDate() + delta);
  return d.toISOString().slice(0, 10);
}

const fmtDay = (day: string) =>
  new Date(day + 'T12:00:00').toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' });

export default async function KasirPage({ searchParams }: { searchParams: Promise<{ periode?: string }> }) {
  const user = await currentUser();
  if (!user) return null;
  const isOwner = user.role === 'owner';
  const allowEdit = await allowEmployeeEditSales();
  const canEdit = isOwner || allowEdit;

  const sp = await searchParams;
  const periode: PeriodKey = sp.periode === 'kemarin' ? 'kemarin' : sp.periode === 'minggu' ? 'minggu' : 'hari';
  const today = new Date().toLocaleDateString('en-CA', { timeZone: TZ });
  const fromDay = periode === 'hari' ? today : periode === 'kemarin' ? shiftDay(today, -1) : shiftDay(today, -6);
  const toDay = periode === 'kemarin' ? shiftDay(today, -1) : today;
  const title = periode === 'hari' ? 'Penjualan Hari Ini' : periode === 'kemarin' ? 'Penjualan Kemarin' : 'Penjualan 7 Hari Terakhir';
  const subtitle = periode === 'hari'
    ? 'Transaksi yang tercatat hari ini (zona waktu Jakarta)'
    : periode === 'kemarin'
      ? 'Transaksi yang tercatat kemarin (zona waktu Jakarta)'
      : `Transaksi ${fmtDay(fromDay)} - ${fmtDay(toDay)} (zona waktu Jakarta)`;
  const pulsa = isOwner ? await getPulsaSettings() : null;

  const products = await sql`
    SELECT id, name, category, sell_price::bigint AS sell_price, stock
    FROM products ORDER BY category, name`;

  const sales = (await sql`
    SELECT id, product_id, product_name, qty, unit_cost::bigint AS unit_cost, unit_price::bigint AS unit_price,
           total::bigint AS total, note, created_by_name, created_at, edited_by_name, edited_at,
           correction_note, correction_qty, correction_unit_price::bigint AS correction_unit_price,
           to_char(correction_sale_date, 'YYYY-MM-DD') AS correction_sale_date, correction_new_note,
           correction_requested_by_name, correction_requested_at, is_pulsa
    FROM sales
    WHERE (created_at AT TIME ZONE ${TZ})::date BETWEEN ${fromDay}::date AND ${toDay}::date
    ORDER BY created_at DESC`) as unknown as SaleRow[];

  const totals = (await sql`
    SELECT coalesce(sum(total), 0)::bigint AS revenue,
           coalesce(sum((unit_price - unit_cost) * qty), 0)::bigint AS profit,
           coalesce(sum(qty), 0)::int AS units
    FROM sales
    WHERE (created_at AT TIME ZONE ${TZ})::date BETWEEN ${fromDay}::date AND ${toDay}::date`)[0];

  return (
    <>
      <PageHeader
        title="Kasir"
        subtitle="Catat penjualan barang atau pulsa. Stok dan saldo berkurang otomatis."
        actions={
          <div className="flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 h-11 text-sm">
            {canEdit ? (
              <><ShieldCheck className="w-4 h-4 text-red-600" aria-hidden /><span className="text-slate-700">Edit transaksi: <b>aktif</b></span></>
            ) : (
              <><ShieldOff className="w-4 h-4 text-slate-400" aria-hidden /><span className="text-slate-600">Edit transaksi: <b>nonaktif</b> (diatur owner)</span></>
            )}
          </div>
        }
      />

      <Card title="Transaksi Baru" className="mb-4">
        <div className="p-4 sm:p-5">
          <SaleForm
            pulsa={pulsa}
            today={today}
            saleIds={sales.map((s) => s.id)}
            products={products.map((p) => ({
              id: p.id as number, name: p.name as string, category: p.category as string,
              sell_price: Number(p.sell_price), stock: p.stock as number,
            }))}
          />
        </div>
      </Card>

      <Card
        title={title}
        subtitle={subtitle}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Badge>{totals.units} unit terjual</Badge>
            <Badge tone="green">Omzet {rupiah(Number(totals.revenue))}</Badge>
            {isOwner && <Badge tone="amber">Laba bersih {rupiah(Number(totals.profit))}</Badge>}
          </div>
        }
      >
        <div className="flex flex-wrap gap-2 px-4 sm:px-5 pt-4" role="group" aria-label="Periode penjualan">
          {PERIODS.map((p) => (
            <Link
              key={p.key}
              href={`/kasir?periode=${p.key}`}
              scroll={false}
              aria-current={periode === p.key ? 'page' : undefined}
              className={`inline-flex items-center h-11 px-4 rounded-lg border text-sm font-medium transition-colors ${
                periode === p.key
                  ? 'bg-red-600 border-red-600 text-white'
                  : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
              }`}
            >
              {p.label}
            </Link>
          ))}
        </div>
        {!isOwner && !allowEdit && (
          <p className="mx-4 sm:mx-5 mt-4 flex items-start gap-2 rounded-lg bg-slate-50 border border-slate-200 px-3 py-2.5 text-xs text-slate-600">
            <Info className="w-4 h-4 shrink-0 mt-0.5 text-slate-400" aria-hidden />
            <span>Kamu hanya bisa melihat transaksi. Minta owner mengaktifkan izin edit, atau klik tombol <b className="font-medium">Minta koreksi</b> pada transaksi yang salah untuk mengusulkan perubahan; owner cukup menyetujuinya.</span>
          </p>
        )}
        <div className="mt-3">
          <SalesTable
            sales={sales.map((s) => ({ ...s, unit_cost: isOwner ? Number(s.unit_cost) : 0 }))}
            canEdit={canEdit} isOwner={isOwner} currentUserName={user.name} today={today}
          />
        </div>
      </Card>
    </>
  );
}
