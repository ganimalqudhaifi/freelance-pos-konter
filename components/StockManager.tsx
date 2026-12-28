'use client';

import { useMemo, useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { Search, PackagePlus, ArrowDownToLine, ArrowUpFromLine, RotateCcw, Pencil, Loader2, Power, AlertTriangle, Lock } from 'lucide-react';
import { upsertProductAction, toggleProductActiveAction, adjustStockAction } from '@/lib/actions';
import Modal, { Field, inputCls, btnPrimary, btnSecondary, Notice } from './Modal';
import { Badge, EmptyState } from './ui';

type Product = {
  id: number; name: string; category: string; provider: string;
  cost_price: number; sell_price: number; stock: number; min_stock: number; active: boolean;
};

const rupiah = (n: number) => 'Rp ' + Math.round(n).toLocaleString('id-ID');

export default function StockManager({ products, isOwner }: { products: Product[]; isOwner: boolean }) {
  const router = useRouter();
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('Semua');
  const [onlyLow, setOnlyLow] = useState(false);

  const [stockTarget, setStockTarget] = useState<Product | null>(null);
  const [stockKind, setStockKind] = useState<'in' | 'out' | 'return'>('in');
  const [stockQty, setStockQty] = useState(1);
  const [stockNote, setStockNote] = useState('');
  const [stockMsg, setStockMsg] = useState<{ ok: boolean; text: string } | null>(null);

  const [editProduct, setEditProduct] = useState<Product | 'new' | null>(null);
  const [editMsg, setEditMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [form, setForm] = useState({ name: '', category: '', provider: '', cost_price: '', sell_price: '', stock: '', min_stock: '3' });

  const [pending, startTransition] = useTransition();

  const categories = useMemo(() => Array.from(new Set(products.map((p) => p.category))).sort(), [products]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return products.filter((p) => {
      if (category !== 'Semua' && p.category !== category) return false;
      if (onlyLow && !(p.active && p.stock <= p.min_stock)) return false;
      if (q && !(p.name.toLowerCase().includes(q) || p.category.toLowerCase().includes(q))) return false;
      return true;
    });
  }, [products, query, category, onlyLow]);

  const openStock = (p: Product, kind: 'in' | 'out' | 'return') => {
    setStockTarget(p); setStockKind(kind); setStockQty(1); setStockNote(''); setStockMsg(null);
  };

  const submitStock = (e: React.FormEvent) => {
    e.preventDefault();
    if (!stockTarget) return;
    const fd = new FormData();
    fd.set('id', String(stockTarget.id)); fd.set('kind', stockKind); fd.set('qty', String(stockQty)); fd.set('note', stockNote);
    startTransition(async () => {
      const res = await adjustStockAction(fd);
      if (res.ok) { setStockTarget(null); router.refresh(); }
      else setStockMsg({ ok: false, text: res.error });
    });
  };

  const openEdit = (p: Product | 'new') => {
    setEditProduct(p); setEditMsg(null);
    if (p === 'new') setForm({ name: '', category: category !== 'Semua' ? category : '', provider: '', cost_price: '', sell_price: '', stock: '0', min_stock: '3' });
    else setForm({ name: p.name, category: p.category, provider: p.provider, cost_price: String(p.cost_price), sell_price: String(p.sell_price), stock: String(p.stock), min_stock: String(p.min_stock) });
  };

  const submitEdit = (e: React.FormEvent) => {
    e.preventDefault();
    const fd = new FormData();
    if (editProduct && editProduct !== 'new') fd.set('id', String(editProduct.id));
    fd.set('name', form.name); fd.set('category', form.category); fd.set('provider', form.provider);
    fd.set('cost_price', form.cost_price); fd.set('sell_price', form.sell_price);
    fd.set('stock', form.stock); fd.set('min_stock', form.min_stock);
    startTransition(async () => {
      const res = await upsertProductAction(fd);
      if (res.ok) { setEditProduct(null); router.refresh(); }
      else setEditMsg({ ok: false, text: res.error });
    });
  };

  const toggleActive = (p: Product) => {
    startTransition(async () => {
      await toggleProductActiveAction(p.id, !p.active);
      router.refresh();
    });
  };

  const stockTitle = stockKind === 'in' ? 'Tambah stok masuk' : stockKind === 'return' ? 'Catat return' : 'Kurangi stok';

  return (
    <>
      <div className="flex flex-wrap items-center gap-3 px-4 sm:px-5 py-4 border-b border-slate-200">
        <div className="relative flex-1 min-w-[220px]">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" aria-hidden />
          <input
            type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Cari nama barang..."
            aria-label="Cari barang" className={`${inputCls} pl-10`}
          />
        </div>
        <select value={category} onChange={(e) => setCategory(e.target.value)} aria-label="Filter kategori" className={`${inputCls} w-auto max-w-[220px]`}>
          <option value="Semua">Semua kategori ({products.length})</option>
          {categories.map((c) => <option key={c} value={c}>{c}</option>)}
        </select>
        <label className="flex items-center gap-2 text-sm text-slate-700 cursor-pointer select-none">
          <input type="checkbox" checked={onlyLow} onChange={(e) => setOnlyLow(e.target.checked)} className="w-4 h-4 accent-emerald-600" />
          Stok menipis
        </label>
        {isOwner && (
          <button type="button" onClick={() => openEdit('new')} className={btnPrimary}>
            <PackagePlus className="w-4 h-4" aria-hidden /> Tambah barang
          </button>
        )}
      </div>

      {filtered.length === 0 ? (
        <EmptyState icon={<AlertTriangle className="w-6 h-6" aria-hidden />} title="Tidak ada barang" text="Coba ubah kata kunci atau filter kategori." />
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-sm min-w-[780px]">
            <thead>
              <tr className="text-left text-xs uppercase tracking-wide text-slate-500 border-b border-slate-200 bg-slate-50/70">
                <th className="px-4 sm:px-5 py-3 font-medium">Barang</th>
                <th className="px-4 py-3 font-medium">Kategori</th>
                {isOwner && <th className="px-4 py-3 font-medium text-right">Harga modal</th>}
                <th className="px-4 py-3 font-medium text-right">Harga jual</th>
                <th className="px-4 py-3 font-medium text-right">Stok</th>
                <th className="px-4 py-3 font-medium">Status</th>
                <th className="px-4 py-3 font-medium text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.map((p) => {
                const low = p.active && p.stock <= p.min_stock;
                return (
                  <tr key={p.id} className={`hover:bg-slate-50 transition-colors ${p.active ? '' : 'opacity-55'}`}>
                    <td className="px-4 sm:px-5 py-3">
                      <p className="text-slate-900 font-medium">{p.name}</p>
                      {isOwner && <p className="text-xs text-slate-500 mt-0.5">Modal {rupiah(p.cost_price)} - margin {rupiah(p.sell_price - p.cost_price)}</p>}
                    </td>
                    <td className="px-4 py-3 text-slate-600">{p.category}</td>
                    {isOwner && <td className="px-4 py-3 text-right tabular text-slate-700">{rupiah(p.cost_price)}</td>}
                    <td className="px-4 py-3 text-right tabular font-medium text-slate-900">{rupiah(p.sell_price)}</td>
                    <td className="px-4 py-3 text-right tabular">
                      <span className={low ? 'text-red-700 font-semibold' : 'text-slate-900 font-medium'}>{p.stock}</span>
                      <span className="block text-[11px] text-slate-500">min {p.min_stock}</span>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-1.5">
                        {p.active ? <Badge tone={low ? 'amber' : 'green'}>{low ? (p.stock === 0 ? 'Habis' : 'Menipis') : 'Aktif'}</Badge> : <Badge>Nonaktif</Badge>}
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center justify-end gap-1">
                        <button type="button" onClick={() => openStock(p, 'in')} title="Tambah stok" aria-label={`Tambah stok ${p.name}`} className="w-11 h-11 grid place-items-center rounded-lg text-emerald-700 hover:bg-emerald-50 cursor-pointer transition-colors"><ArrowDownToLine className="w-4 h-4" aria-hidden /></button>
                        <button type="button" onClick={() => openStock(p, 'out')} title="Kurangi stok" aria-label={`Kurangi stok ${p.name}`} className="w-11 h-11 grid place-items-center rounded-lg text-slate-600 hover:bg-slate-100 cursor-pointer transition-colors"><ArrowUpFromLine className="w-4 h-4" aria-hidden /></button>
                        <button type="button" onClick={() => openStock(p, 'return')} title="Return" aria-label={`Return ${p.name}`} className="w-11 h-11 grid place-items-center rounded-lg text-amber-700 hover:bg-amber-50 cursor-pointer transition-colors"><RotateCcw className="w-4 h-4" aria-hidden /></button>
                        {isOwner && (
                          <>
                            <button type="button" onClick={() => openEdit(p)} title="Edit barang" aria-label={`Edit ${p.name}`} className="w-11 h-11 grid place-items-center rounded-lg text-slate-600 hover:bg-slate-100 cursor-pointer transition-colors"><Pencil className="w-4 h-4" aria-hidden /></button>
                            <button type="button" onClick={() => toggleActive(p)} disabled={pending} title={p.active ? 'Nonaktifkan' : 'Aktifkan'} aria-label={`${p.active ? 'Nonaktifkan' : 'Aktifkan'} ${p.name}`} className="w-11 h-11 grid place-items-center rounded-lg text-slate-500 hover:bg-slate-100 cursor-pointer transition-colors disabled:opacity-50"><Power className="w-4 h-4" aria-hidden /></button>
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {!isOwner && (
        <p className="flex items-start gap-2 px-4 sm:px-5 py-3 border-t border-slate-200 text-xs text-slate-600">
          <Lock className="w-4 h-4 shrink-0 mt-0.5 text-slate-400" aria-hidden />
          Harga modal dan pengaturan barang hanya bisa diubah owner. Kamu bisa mengubah stok (masuk, keluar, return).
        </p>
      )}

      {/* stock adjust modal */}
      <Modal
        open={!!stockTarget} onClose={() => setStockTarget(null)}
        title={stockTitle}
        subtitle={stockTarget ? `${stockTarget.name} - stok saat ini ${stockTarget.stock}` : undefined}
      >
        {stockTarget && (
          <form onSubmit={submitStock} className="space-y-4">
            <Field label="Jenis perubahan">
              <select value={stockKind} onChange={(e) => setStockKind(e.target.value as 'in' | 'out' | 'return')} className={inputCls}>
                <option value="in">Tambah stok masuk (+)</option>
                <option value="return">Return / retur (+)</option>
                <option value="out">Kurangi stok (-)</option>
              </select>
            </Field>
            <Field label="Jumlah">
              <input type="number" min={1} required value={stockQty} onChange={(e) => setStockQty(Math.max(1, Math.floor(Number(e.target.value) || 1)))} className={inputCls} />
            </Field>
            <Field label="Catatan (opsional)">
              <input type="text" maxLength={200} value={stockNote} onChange={(e) => setStockNote(e.target.value)} placeholder="Contoh: kiriman distributor, barang rusak" className={inputCls} />
            </Field>
            <div className="rounded-lg bg-slate-50 border border-slate-200 px-3 py-2.5 text-sm text-slate-700 flex justify-between">
              <span>Stok setelah perubahan</span>
              <span className="font-semibold tabular">{stockTarget.stock + (stockKind === 'out' ? -stockQty : stockQty)}</span>
            </div>
            {stockMsg && <Notice kind="error">{stockMsg.text}</Notice>}
            <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2">
              <button type="button" onClick={() => setStockTarget(null)} className={btnSecondary}>Batal</button>
              <button type="submit" disabled={pending} className={btnPrimary}>
                {pending && <Loader2 className="w-4 h-4 animate-spin" aria-hidden />} Simpan
              </button>
            </div>
          </form>
        )}
      </Modal>

      {/* owner product edit modal */}
      <Modal
        open={!!editProduct} onClose={() => setEditProduct(null)} wide
        title={editProduct === 'new' ? 'Tambah barang baru' : 'Edit barang'}
        subtitle="Harga modal hanya terlihat oleh owner."
      >
        {editProduct && (
          <form onSubmit={submitEdit} className="space-y-4">
            <Field label="Nama barang">
              <input type="text" required maxLength={160} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="Contoh: V. TELKOMSEL 10 GB" className={inputCls} />
            </Field>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <Field label="Kategori">
                <input type="text" required maxLength={80} value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} placeholder="Contoh: VOCER TELKOMSEL HARIAN" className={inputCls} />
              </Field>
              <Field label="Provider (opsional)">
                <input type="text" maxLength={40} value={form.provider} onChange={(e) => setForm({ ...form, provider: e.target.value })} placeholder="Telkomsel, Indosat, ..." className={inputCls} />
              </Field>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Harga modal (Rp)">
                <input type="number" required min={0} step={500} value={form.cost_price} onChange={(e) => setForm({ ...form, cost_price: e.target.value })} className={inputCls} />
              </Field>
              <Field label="Harga jual (Rp)">
                <input type="number" required min={0} step={500} value={form.sell_price} onChange={(e) => setForm({ ...form, sell_price: e.target.value })} className={inputCls} />
              </Field>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <Field label={editProduct === 'new' ? 'Stok awal' : 'Stok saat ini'}>
                <input type="number" required min={0} value={form.stock} onChange={(e) => setForm({ ...form, stock: e.target.value })} className={inputCls} />
              </Field>
              <Field label="Batas stok menipis" hint="Barang ditandai menipis jika stok <= angka ini.">
                <input type="number" required min={0} value={form.min_stock} onChange={(e) => setForm({ ...form, min_stock: e.target.value })} className={inputCls} />
              </Field>
            </div>
            {Number(form.sell_price) > 0 && Number(form.cost_price) > 0 && (
              <p className="text-xs text-slate-600">
                Margin per unit: <span className="font-medium text-emerald-700 tabular">{rupiah(Number(form.sell_price) - Number(form.cost_price))}</span>
              </p>
            )}
            {editMsg && <Notice kind="error">{editMsg.text}</Notice>}
            <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2">
              <button type="button" onClick={() => setEditProduct(null)} className={btnSecondary}>Batal</button>
              <button type="submit" disabled={pending} className={btnPrimary}>
                {pending && <Loader2 className="w-4 h-4 animate-spin" aria-hidden />} Simpan barang
              </button>
            </div>
          </form>
        )}
      </Modal>
    </>
  );
}
