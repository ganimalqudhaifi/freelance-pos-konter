import { sql, currentUser, getPulsaSettings } from '@/lib/db';
import { PageHeader } from '@/components/ui';
import StockManager from '@/components/StockManager';
import { redirect } from 'next/navigation';

export const dynamic = 'force-dynamic';

export default async function StokPage() {
  const user = await currentUser();
  if (!user) redirect('/login');
  const isOwner = user.role === 'owner';

  const products = await sql`
    SELECT id, name, category, provider,
           cost_price::bigint AS cost_price, sell_price::bigint AS sell_price,
           stock, min_stock, active
    FROM products
    ORDER BY active DESC, category ASC, name ASC`;
  const pulsa = isOwner ? await getPulsaSettings() : null;

  return (
    <>
      <PageHeader
        title="Stok Barang"
        subtitle={isOwner ? 'Kelola barang, harga modal, harga jual, stok, dan pulsa.' : 'Ubah stok masuk, keluar, dan return. Harga modal hanya terlihat owner.'}
      />
      <StockManager
        isOwner={isOwner}
        pulsa={pulsa}
        products={products.map((p) => ({
          id: p.id as number, name: p.name as string, category: p.category as string, provider: p.provider as string,
          cost_price: isOwner ? Number(p.cost_price) : 0, sell_price: Number(p.sell_price),
          stock: p.stock as number, min_stock: p.min_stock as number, active: p.active as boolean,
        }))}
      />
    </>
  );
}
