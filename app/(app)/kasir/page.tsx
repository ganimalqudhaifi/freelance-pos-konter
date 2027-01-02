import Link from 'next/link';
import { sql, currentUser, allowEmployeeEditSales, getPulsaSettings, rupiah } from '@/lib/db';
import { PageHeader, Card, Badge } from '@/components/ui';
import SaleForm from '@/components/SaleForm';
import SalesTable, { SaleRow } from '@/components/SalesTable';
import PendingLink from '@/components/PendingLink';
import { ShieldCheck, ShieldOff, Info } from 'lucide-react';

export const dynamic = 'force-dynamic';

const TZ = 'Asia/Jakarta';
const PAGE_SIZE = 100;
const PERIODS = [
  { key: 'hari', label: 'Hari ini' },
  { key: 'kemarin', label: 'Kemarin' },
  { key: 'minggu', label: '7 Hari Terakhir' },
] as const;
type PeriodKey = 'hari' | 'kemarin' | 'minggu' | 'koreksi' | 'semua';

const pagerCls = 'inline-flex items-center gap-1.5 h-11 px-3 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-sm font-medium text-slate-800 transition-colors';
const pagerDisabled = 'inline-flex items-center h-11 px-3 rounded-lg border border-slate-200 bg-slate-50 text-sm text-slate-400';

function shiftDay(day: string, delta: number) {
  const d = new Date(day + 'T12:00:00Z');
  d.setUTCDate(d.getUTCDate() + delta);
  return d.toISOString().slice(0, 10);
}

const fmtDay = (day: string) =>
  new Date(day + 'T12:00:00').toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' });

export default async function KasirPage({ searchParams }: { searchParams: Promise<{ periode?: string; view?: string; page?: string }> }) {
  const user = await currentUser();
  if (!user) return null;
  const isOwner = user.role === 'owner';
  const allowEdit = await allowEmployeeEditSales();
  const canEdit = isOwner || allowEdit;

  const sp = await searchParams;
  let periode: PeriodKey = sp.periode === 'kemarin' ? 'kemarin' : sp.periode === 'minggu' ? 'minggu' : 'hari';
  if (isOwner && sp.view === 'koreksi') periode = 'koreksi';
  else if (isOwner && sp.periode === 'semua') periode = 'semua';
  const today = new Date().toLocaleDateString('en-CA', { timeZone: TZ });
  const fromDay = periode === 'hari' ? today : periode === 'kemarin' ? shiftDay(today, -1) : shiftDay(today, -6);
  const toDay = periode === 'kemarin' ? shiftDay(today, -1) : today;
  const pulsa = isOwner ? await getPulsaSettings() : null;

  const products = await sql`
    SELECT id, name, category, sell_price::bigint AS sell_price, stock
    FROM products ORDER BY category, name`;

  let sales: SaleRow[] = [];
  let totals = { revenue: 0, profit: 0, units: 0 };
  let totalCount = 0;
  let totalPages = 1;
  let page = 1;

  if (periode === 'koreksi') {
    sales = (await sql`
      SELECT id, product_id, product_name, qty, unit_cost::bigint AS unit_cost, unit_price::bigint AS unit_price,
             total::bigint AS total, note, created_by_name, created_at, edited_by_name, edited_at,
             correction_note, correction_qty, correction_unit_price::bigint AS correction_unit_price,
             to_char(correction_sale_date, 'YYYY-MM-DD') AS correction_sale_date, correction_new_note,
             correction_requested_by_name, correction_requested_at, is_pulsa, pulsa_saldo_used::bigint AS pulsa_saldo_used
      FROM sales
      WHERE correction_requested_at IS NOT NULL
      ORDER BY correction_requested_at DESC`) as unknown as SaleRow[];
    totals = sales.reduce((acc, s) => ({
      revenue: acc.revenue + Number(s.total),
      profit: acc.profit + (Number(s.unit_price) - Number(s.unit_cost)) * Number(s.qty),
      units: acc.units + Number(s.qty),
    }), { revenue: 0, profit: 0, units: 0 });
  } else if (periode === 'semua') {
    totalCount = Number((await sql`SELECT count(*)::int AS n FROM sales`)[0]?.n || 0);
    totalPages = Math.max(1, Math.ceil(totalCount / PAGE_SIZE));
    page = Math.min(totalPages, Math.max(1, Number(sp.page) || 1));
    const offset = (page - 1) * PAGE_SIZE;
    sales = (await sql`
      SELECT id, product_id, product_name, qty, unit_cost::bigint AS unit_cost, unit_price::bigint AS unit_price,
             total::bigint AS total, note, created_by_name, created_at, edited_by_name, edited_at,
             correction_note, correction_qty, correction_unit_price::bigint AS correction_unit_price,
             to_char(correction_sale_date, 'YYYY-MM-DD') AS correction_sale_date, correction_new_note,
             correction_requested_by_name, correction_requested_at, is_pulsa, pulsa_saldo_used::bigint AS pulsa_saldo_used
      FROM sales
      ORDER BY created_at DESC LIMIT ${PAGE_SIZE} OFFSET ${offset}`) as unknown as SaleRow[];
    const t = (await sql`
      SELECT coalesce(sum(total), 0)::bigint AS revenue,
             coalesce(sum((unit_price - unit_cost) * qty), 0)::bigint AS profit,
             coalesce(sum(qty), 0)::int AS units
      FROM sales`)[0];
    totals = { revenue: Number(t.revenue), profit: Number(t.profit), units: Number(t.units) };
  } else {
    sales = (await sql`
      SELECT id, product_id, product_name, qty, unit_cost::bigint AS unit_cost, unit_price::bigint AS unit_price,
             total::bigint AS total, note, created_by_name, created_at, edited_by_name, edited_at,
             correction_note, correction_qty, correction_unit_price::bigint AS correction_unit_price,
             to_char(correction_sale_date, 'YYYY-MM-DD') AS correction_sale_date, correction_new_note,
             correction_requested_by_name, correction_requested_at, is_pulsa, pulsa_saldo_used::bigint AS pulsa_saldo_used
      FROM sales
      WHERE (created_at AT TIME ZONE ${TZ})::date BETWEEN ${fromDay}::date AND ${toDay}::date
      ORDER BY created_at DESC`) as unknown as SaleRow[];
    const t = (await sql`
      SELECT coalesce(sum(total), 0)::bigint AS revenue,
             coalesce(sum((unit_price - unit_cost) * qty), 0)::bigint AS profit,
             coalesce(sum(qty), 0)::int AS units
      FROM sales
      WHERE (created_at AT TIME ZONE ${TZ})::date BETWEEN ${fromDay}::date AND ${toDay}::date`)[0];
    totals = { revenue: Number(t.revenue), profit: Number(t.profit), units: Number(t.units) };
  }

  const title = periode === 'koreksi'
    ? 'Perlu Koreksi'
    : periode === 'semua'
      ? 'Semua Transaksi'
      : periode === 'hari' ? 'Penjualan Hari Ini' : periode === 'kemarin' ? 'Penjualan Kemarin' : 'Penjualan 7 Hari Terakhir';
  const subtitle = periode === 'koreksi'
    ? 'Semua permintaan koreksi transaksi yang menunggu persetujuan, termasuk transaksi lama.'
    : periode === 'semua'
      ? `Semua transaksi, halaman ${page} dari ${totalPages} (${totalCount} transaksi).`
      : periode === 'hari'
        ? 'Transaksi yang tercatat hari ini (zona waktu Jakarta)'
        : periode === 'kemarin'
          ? 'Transaksi yang tercatat kemarin (zona waktu Jakarta)'
          : `Transaksi ${fmtDay(fromDay)} - ${fmtDay(toDay)} (zona waktu Jakarta)`;

  const tabCls = (active: boolean) => `inline-flex items-center h-11 px-4 rounded-lg border text-sm font-medium transition-colors ${
    active ? 'bg-red-600 border-red-600 text-white' : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
  }`;

  return (
    <>
      <PageHeader
        title="Kasir"
        subtitle="Catat penjualan barang atau pulsa. Stok dan saldo berkurang otomatis."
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
        actions={periode !== 'koreksi' ? (
          <div className="flex flex-wrap items-center gap-2">
            <Badge>{totals.units} unit terjual</Badge>
            <Badge tone="green">Omzet {rupiah(totals.revenue)}</Badge>
            {isOwner && <Badge tone="amber">Laba bersih {rupiah(totals.profit)}</Badge>}
          </div>
        ) : undefined}
      >
        <div className="flex flex-wrap items-center gap-2 px-4 sm:px-5 pt-4">
          <div className="flex flex-wrap gap-2" role="group" aria-label="Periode penjualan">
            {PERIODS.map((p) => (
              <PendingLink
                key={p.key}
                href={`/kasir?periode=${p.key}`}
                scroll={false}
                aria-current={periode === p.key ? 'page' : undefined}
                className={tabCls(periode === p.key)}
              >
                {p.label}
              </PendingLink>
            ))}
            {isOwner && (
              <PendingLink
                href="/kasir?view=koreksi"
                scroll={false}
                aria-current={periode === 'koreksi' ? 'page' : undefined}
                className={tabCls(periode === 'koreksi')}
              >
                Perlu koreksi
              </PendingLink>
            )}
            {isOwner && (
              <PendingLink
                href="/kasir?periode=semua"
                scroll={false}
                aria-current={periode === 'semua' ? 'page' : undefined}
                className={tabCls(periode === 'semua')}
              >
                Semua
              </PendingLink>
            )}
          </div>
          <span className="sm:ml-auto inline-flex items-center gap-1.5 text-xs text-slate-600 min-h-11">
            {canEdit ? (
              <><ShieldCheck className="w-4 h-4 text-red-600" aria-hidden /><span>Edit transaksi: <b className="font-medium text-slate-800">aktif</b></span></>
            ) : (
              <><ShieldOff className="w-4 h-4 text-slate-400" aria-hidden /><span>Edit transaksi: <b className="font-medium text-slate-800">nonaktif</b> (diatur owner)</span></>
            )}
          </span>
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
            caption={periode === 'koreksi' ? 'Tidak ada permintaan koreksi yang menunggu persetujuan.' : undefined}
          />
        </div>
        {periode === 'semua' && totalPages > 1 && (
          <div className="flex flex-wrap items-center justify-between gap-3 px-4 sm:px-5 py-4 border-t border-slate-200">
            <p className="text-xs text-slate-600">Halaman {page} dari {totalPages} &middot; {totalCount} transaksi</p>
            <div className="flex gap-2">
              {page > 1 ? (
                <PendingLink href={`/kasir?periode=semua&page=${page - 1}`} scroll={false} className={pagerCls}>Sebelumnya</PendingLink>
              ) : <span className={pagerDisabled}>Sebelumnya</span>}
              {page < totalPages ? (
                <PendingLink href={`/kasir?periode=semua&page=${page + 1}`} scroll={false} className={pagerCls}>Berikutnya</PendingLink>
              ) : <span className={pagerDisabled}>Berikutnya</span>}
            </div>
          </div>
        )}
      </Card>

      {isOwner && periode !== 'semua' && (
        <p className="mt-3 text-xs text-slate-600">
          Mencari transaksi lama di luar 7 hari? Buka tab <Link href="/kasir?periode=semua" className="font-medium text-red-700 underline underline-offset-2 hover:text-red-800">Semua</Link>.
        </p>
      )}
    </>
  );
}
