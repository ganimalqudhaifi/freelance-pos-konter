import { sql, currentUser } from '@/lib/db';
import { PageHeader, Card } from '@/components/ui';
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

  const stats = (await sql`
    SELECT count(*)::int AS total,
           count(*) FILTER (WHERE active)::int AS active,
           count(*) FILTER (WHERE active AND stock <= min_stock)::int AS low,
           count(*) FILTER (WHERE NOT active)::int AS inactive
    FROM products`)[0];

  return (
    <>
      <PageHeader
        title="Stok Barang"
        subtitle={isOwner ? 'Kelola barang, harga modal, harga jual, dan stok.' : 'Ubah stok masuk, keluar, dan return. Harga modal hanya terlihat owner.'}
      />
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-4">
        {[
          { label: 'Total barang', value: stats.total },
          { label: 'Aktif dijual', value: stats.active },
          { label: 'Stok menipis', value: stats.low, warn: stats.low > 0 },
          { label: 'Nonaktif', value: stats.inactive },
        ].map((s) => (
          <div key={s.label} className="rounded-xl bg-white border border-slate-200 px-4 py-3">
            <p className="text-xs font-medium uppercase tracking-wide text-slate-500">{s.label}</p>
            <p className={`mt-1 text-xl font-semibold tabular ${s.warn ? 'text-red-700' : 'text-slate-900'}`}>{s.value}</p>
          </div>
        ))}
      </div>
      <Card>
        <StockManager
          key={products.length}
          isOwner={isOwner}
          products={products.map((p) => ({
            id: p.id as number, name: p.name as string, category: p.category as string, provider: p.provider as string,
            cost_price: Number(p.cost_price), sell_price: Number(p.sell_price),
            stock: p.stock as number, min_stock: p.min_stock as number, active: p.active as boolean,
          }))}
        />
      </Card>
    </>
  );
}
