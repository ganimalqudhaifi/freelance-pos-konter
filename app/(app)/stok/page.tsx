import { sql, currentUser } from '@/lib/db';
import { PageHeader } from '@/components/ui';
import StockManager, { type PulsaInfo, type PulsaRequest } from '@/components/StockManager';
import { redirect } from 'next/navigation';

export const dynamic = 'force-dynamic';

export default async function StokPage() {
  const user = await currentUser();
  if (!user) redirect('/login');
  const isOwner = user.role === 'owner';

  const products = await sql`
    SELECT id, name, category,
           cost_price::bigint AS cost_price, sell_price::bigint AS sell_price,
           stock, min_stock
    FROM products
    ORDER BY category ASC, name ASC`;

  let pulsa: PulsaInfo | null = null;
  let pulsaRequest: PulsaRequest | null = null;
  let pulsaPending = false;
  if (isOwner) {
    const row = (await sql`
      SELECT saldo::bigint AS saldo, laba_percent, updated_at::text AS updated_at,
             correction_saldo::bigint AS correction_saldo, correction_laba_percent, correction_note,
             correction_requested_by_name, correction_requested_at
      FROM pulsa_settings WHERE id = 1`)[0];
    if (row) {
      pulsa = { saldo: Number(row.saldo), labaPercent: Number(row.laba_percent), updatedAt: row.updated_at as string };
      if (row.correction_requested_at) {
        pulsaRequest = {
          saldo: row.correction_saldo == null ? null : Number(row.correction_saldo),
          labaPercent: row.correction_laba_percent == null ? null : Number(row.correction_laba_percent),
          note: (row.correction_note as string | null) ?? null,
          requestedByName: (row.correction_requested_by_name as string) || 'Karyawan',
        };
      }
    }
  } else {
    const row = (await sql`SELECT correction_requested_at FROM pulsa_settings WHERE id = 1 AND correction_requested_at IS NOT NULL`)[0];
    pulsaPending = !!row;
  }

  return (
    <>
      <PageHeader
        title="Stok Barang"
        subtitle={isOwner ? 'Kelola barang, harga modal, harga jual, stok, dan pulsa.' : 'Kelola barang, harga jual, dan stok. Harga modal hanya terlihat owner; pulsa / kuota lewat Minta koreksi.'}
      />
      <StockManager
        isOwner={isOwner}
        pulsa={pulsa}
        pulsaRequest={pulsaRequest}
        pulsaPending={pulsaPending}
        products={products.map((p) => ({
          id: p.id as number, name: p.name as string, category: p.category as string,
          cost_price: isOwner ? Number(p.cost_price) : 0, sell_price: Number(p.sell_price),
          stock: p.stock as number, min_stock: p.min_stock as number,
        }))}
      />
    </>
  );
}
