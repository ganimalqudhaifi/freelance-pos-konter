'use client';

import { useMemo, useRef, useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { Search, ReceiptText, Loader2, CheckCircle2 } from 'lucide-react';
import { createSaleAction } from '@/lib/actions';
import { qtyInput, priceInput, qtyOk, priceOk } from '@/lib/pos-rules';
import { Field, inputCls, btnPrimary, Notice } from './Modal';

type Product = { id: number; name: string; category: string; sell_price: number; stock: number };

const rupiah = (n: number) => 'Rp ' + Math.round(n).toLocaleString('id-ID');

export default function SaleForm({ products }: { products: Product[] }) {
  const router = useRouter();
  const [query, setQuery] = useState('');
  const [productId, setProductId] = useState<number | null>(null);
  const [qty, setQty] = useState('1');
  const [price, setPrice] = useState('');
  const [note, setNote] = useState('');
  const [result, setResult] = useState<{ ok: boolean; text: string } | null>(null);
  const [pending, startTransition] = useTransition();
  const formRef = useRef<HTMLFormElement>(null);
  const listRef = useRef<HTMLDivElement>(null);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const base = q
      ? products.filter((p) => p.name.toLowerCase().includes(q) || p.category.toLowerCase().includes(q))
      : products;
    return base.slice(0, 60);
  }, [products, query]);

  const selected = productId ? products.find((p) => p.id === productId) ?? null : null;
  const qtyNum = Number(qty) || 0;
  const canSubmit = !!productId && qtyOk(qty, selected ? selected.stock : undefined) && priceOk(price);

  const pick = (p: Product) => {
    setProductId(p.id);
    setPrice(String(p.sell_price));
    setQty('1');
    setResult(null);
  };

  const onSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!canSubmit) { setResult({ ok: false, text: 'Jumlah harus minimal 1 dan harga jual tidak boleh kosong.' }); return; }
    const fd = new FormData(e.currentTarget);
    startTransition(async () => {
      const res = await createSaleAction(fd);
      if (res.ok) {
        setResult({ ok: true, text: res.message || 'Transaksi tersimpan.' });
        setProductId(null); setQuery(''); setQty('1'); setPrice(''); setNote('');
        router.refresh();
      } else {
        setResult({ ok: false, text: res.error });
      }
    });
  };

  return (
    <form ref={formRef} onSubmit={onSubmit} className="grid grid-cols-1 lg:grid-cols-5 gap-4">
      <div className="lg:col-span-3">
        <label htmlFor="sale-search" className="block text-sm font-medium text-slate-700 mb-1.5">Pilih barang</label>
        <div className="relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" aria-hidden />
          <input
            id="sale-search" type="search" value={query} onChange={(e) => setQuery(e.target.value)}
            placeholder="Cari nama barang atau kategori..."
            className={`${inputCls} pl-10`}
          />
        </div>
        <div ref={listRef} className="mt-2 h-64 overflow-y-auto rounded-lg border border-slate-200 divide-y divide-slate-100 bg-white">
          {filtered.length === 0 ? (
            <p className="p-4 text-sm text-slate-500 text-center">Barang tidak ditemukan.</p>
          ) : filtered.map((p) => {
            const active = p.id === productId;
            const out = p.stock <= 0;
            return (
              <button
                key={p.id} type="button" disabled={out} onClick={() => pick(p)}
                className={`w-full text-left px-3 py-2.5 flex items-center justify-between gap-3 transition-colors cursor-pointer ${
                  active ? 'bg-red-50 ring-1 ring-inset ring-red-400' : 'hover:bg-slate-50'
                } ${out ? 'opacity-50 cursor-not-allowed' : ''}`}
              >
                <span className="min-w-0">
                  <span className="block text-sm font-medium text-slate-900 truncate">{p.name}</span>
                  <span className="block text-xs text-slate-500">{p.category}</span>
                </span>
                <span className="text-right shrink-0">
                  <span className="block text-sm font-medium text-slate-900 tabular">{rupiah(p.sell_price)}</span>
                  <span className={`block text-xs tabular ${out ? 'text-red-600 font-medium' : 'text-slate-500'}`}>{out ? 'Habis' : `Stok ${p.stock}`}</span>
                </span>
              </button>
            );
          })}
        </div>
      </div>

      <div className="lg:col-span-2 flex flex-col gap-4">
        <input type="hidden" name="product_id" value={productId ?? ''} />
        <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
          <p className="text-xs uppercase tracking-wide text-slate-500">Barang dipilih</p>
          <p className="text-sm font-medium text-slate-900 mt-0.5 min-h-5 truncate">{selected ? selected.name : 'Belum ada'}</p>
          {selected && <p className="text-xs text-slate-600 mt-0.5">Harga normal {rupiah(selected.sell_price)} - stok {selected.stock}</p>}
        </div>

        <div className="grid grid-cols-2 gap-3">
          <Field label="Jumlah">
            <input
              name="qty" type="number" min={0} max={selected ? selected.stock : undefined} inputMode="numeric" required
              value={qty} onChange={(e) => { const v = qtyInput(e.target.value); if (v !== null) setQty(v); }}
              className={inputCls}
            />
          </Field>
          <Field label="Harga jual / unit">
            <input
              name="unit_price" type="number" min={0} step={500} required
              value={price} onChange={(e) => { const v = priceInput(e.target.value); if (v !== null) setPrice(v); }}
              placeholder={selected ? String(selected.sell_price) : '0'}
              className={inputCls}
            />
          </Field>
        </div>
        {selected && qtyOk(qty) && qtyNum > selected.stock && (
          <Notice kind="error">Jumlah melebihi stok ({selected.stock}).</Notice>
        )}

        <Field label="Catatan transaksi (opsional)">
          <textarea
            name="note" rows={2} maxLength={300} value={note} onChange={(e) => setNote(e.target.value)}
            placeholder="Contoh: pelanggan langganan, nomor HP, dll."
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-red-500 focus:ring-2 focus:ring-red-500/20 outline-none transition resize-none"
          />
        </Field>

        {selected && (
          <div className="flex items-center justify-between rounded-lg bg-red-50 border border-red-200 px-3 py-2.5">
            <span className="text-sm text-red-800">Total</span>
            <span className="text-lg font-semibold text-red-900 tabular">{rupiah((Number(price) || 0) * qtyNum)}</span>
          </div>
        )}

        {result && <Notice kind={result.ok ? 'ok' : 'error'}>{result.text}</Notice>}

        <button type="submit" disabled={pending || !canSubmit} className={`${btnPrimary} w-full`}>
          {pending ? <Loader2 className="w-4 h-4 animate-spin" aria-hidden /> : result?.ok ? <CheckCircle2 className="w-4 h-4" aria-hidden /> : <ReceiptText className="w-4 h-4" aria-hidden />}
          {pending ? 'Menyimpan...' : 'Simpan transaksi'}
        </button>
      </div>
    </form>
  );
}
