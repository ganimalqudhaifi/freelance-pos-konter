import { sql, currentUser, allowEmployeeEditSales, rupiah } from '@/lib/db';
import { PageHeader, Card, Badge } from '@/components/ui';
import SaleForm from '@/components/SaleForm';
import SalesTable, { SaleRow } from '@/components/SalesTable';
import { ShieldCheck, ShieldOff, Info } from 'lucide-react';

export const dynamic = 'force-dynamic';

const TZ = 'Asia/Jakarta';

export default async function KasirPage() {
  const user = await currentUser();
  if (!user) return null;
  const isOwner = user.role === 'owner';
  const allowEdit = await allowEmployeeEditSales();
  const canEdit = isOwner || allowEdit;

  const products = await sql`
    SELECT id, name, category, sell_price::bigint AS sell_price, stock
    FROM products WHERE active = TRUE ORDER BY category, name`;

  const sales = (await sql`
    SELECT id, product_id, product_name, qty, unit_cost::bigint AS unit_cost, unit_price::bigint AS unit_price,
           total::bigint AS total, note, created_by_name, created_at, edited_by_name, edited_at,
           correction_note, correction_requested_by_name, correction_requested_at
    FROM sales
    WHERE (created_at AT TIME ZONE ${TZ})::date = (now() AT TIME ZONE ${TZ})::date
    ORDER BY created_at DESC`) as unknown as SaleRow[];

  const totals = (await sql`
    SELECT coalesce(sum(total), 0)::bigint AS revenue,
           coalesce(sum((unit_price - unit_cost) * qty), 0)::bigint AS profit,
           coalesce(sum(qty), 0)::int AS units
    FROM sales
    WHERE (created_at AT TIME ZONE ${TZ})::date = (now() AT TIME ZONE ${TZ})::date`)[0];

  return (
    <>
      <PageHeader
        title="Kasir"
        subtitle="Catat penjualan satu baris. Stok berkurang otomatis."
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
            products={products.map((p) => ({
              id: p.id as number, name: p.name as string, category: p.category as string,
              sell_price: Number(p.sell_price), stock: p.stock as number,
            }))}
          />
        </div>
      </Card>

      <Card
        title="Penjualan Hari Ini"
        subtitle="Transaksi yang tercatat hari ini (zona waktu Jakarta)"
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Badge>{totals.units} unit terjual</Badge>
            <Badge tone="green">Omzet {rupiah(Number(totals.revenue))}</Badge>
            {isOwner && <Badge tone="amber">Laba bersih {rupiah(Number(totals.profit))}</Badge>}
          </div>
        }
      >
        {!isOwner && !allowEdit && (
          <p className="mx-4 sm:mx-5 mt-4 flex items-start gap-2 rounded-lg bg-slate-50 border border-slate-200 px-3 py-2.5 text-xs text-slate-600">
            <Info className="w-4 h-4 shrink-0 mt-0.5 text-slate-400" aria-hidden />
            <span>Kamu hanya bisa melihat transaksi. Minta owner mengaktifkan izin edit, atau klik tombol <b className="font-medium">Minta koreksi</b> pada transaksi yang salah agar owner memperbaikinya.</span>
          </p>
        )}
        <div className="mt-3">
          <SalesTable
            sales={sales.map((s) => ({ ...s, unit_cost: isOwner ? Number(s.unit_cost) : 0 }))}
            canEdit={canEdit} isOwner={isOwner} currentUserName={user.name}
          />
        </div>
      </Card>
    </>
  );
}
