'use client';

import { useMemo, useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { Search, PackagePlus, ArrowDownToLine, ArrowUpFromLine, RotateCcw, Pencil, Loader2, Power, AlertTriangle, Lock, Trash2, ArrowUpDown, ArrowUp, ArrowDown } from 'lucide-react';
import { upsertProductAction, toggleProductActiveAction, adjustStockAction, deleteProductAction, setPulsaSettingsAction } from '@/lib/actions';
import {
  filterProducts, qtyInput, priceInput, countOk, qtyOk, priceOk, nextStatus, StockStatus,
  sortProducts, nextSort, stockStatusLabel, marginPercent, parseSaldo, percentInput, percentOk,
  type ProductSortKey, type SortState,
} from '@/lib/pos-rules';
import Modal, { Field, inputCls, btnPrimary, btnSecondary, btnDanger, Notice } from './Modal';
import { Badge, Card, EmptyState } from './ui';

type Product = {
  id: number; name: string; category: string; provider: string;
  cost_price: number; sell_price: number; stock: number; min_stock: number; active: boolean;
};

export type PulsaInfo = { saldo: number; labaPercent: number; updatedAt: string };

const rupiah = (n: number) => 'Rp ' + Math.round(n).toLocaleString('id-ID');
const fmtPercent = (n: number) => `${n.toLocaleString('id-ID', { maximumFractionDigits: 2 })}%`;

function SortTh<K extends string>({
  label, sortKey, sort, onSort, right, className,
}: {
  label: string; sortKey: K; sort: SortState<K>; onSort: (k: K) => void; right?: boolean; className?: string;
}) {
  const active = sort.key === sortKey;
  const Icon = !active ? ArrowUpDown : sort.dir === 'asc' ? ArrowUp : ArrowDown;
  return (
    <th
      scope="col"
      aria-sort={active ? (sort.dir === 'asc' ? 'ascending' : 'descending') : 'none'}
      className={`py-0 font-medium ${right ? 'text-right' : 'text-left'} ${className || 'px-2'}`}
    >
      <button
        type="button" onClick={() => onSort(sortKey)}
        className={`inline-flex items-center gap-1 h-11 px-1 rounded uppercase tracking-wide hover:text-slate-900 cursor-pointer ${active ? 'text-slate-900' : ''}`}
      >
        {label}
        <Icon className="w-3.5 h-3.5" aria-hidden />
      </button>
    </th>
  );
}

export default function StockManager({ products, isOwner, pulsa }: { products: Product[]; isOwner: boolean; pulsa: PulsaInfo | null }) {
  const router = useRouter();
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('Semua');
  const [status, setStatus] = useState<StockStatus>('Semua');
  const [sort, setSort] = useState<SortState<ProductSortKey>>({ key: null, dir: 'asc' });

  const [pulsaOpen, setPulsaOpen] = useState(false);
  const [pulsaSaldo, setPulsaSaldo] = useState('');
  const [pulsaLaba, setPulsaLaba] = useState('');
  const [pulsaMsg, setPulsaMsg] = useState<string | null>(null);

  const [stockTarget, setStockTarget] = useState<Product | null>(null);
  const [stockKind, setStockKind] = useState<'in' | 'out' | 'return'>('in');
  const [stockQty, setStockQty] = useState('1');
  const [stockNote, setStockNote] = useState('');
  const [stockMsg, setStockMsg] = useState<{ ok: boolean; text: string } | null>(null);

  const [editProduct, setEditProduct] = useState<Product | 'new' | null>(null);
  const [editMsg, setEditMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [form, setForm] = useState({ name: '', category: '', provider: '', cost_price: '', sell_price: '', stock: '', min_stock: '3' });

  const [deleteTarget, setDeleteTarget] = useState<Product | null>(null);
  const [deleteMsg, setDeleteMsg] = useState<string | null>(null);

  const [pending, startTransition] = useTransition();

  const categories = useMemo(() => Array.from(new Set(products.map((p) => p.category))).sort(), [products]);

  const stats = useMemo(() => ({
    total: products.length,
    active: products.filter((p) => p.active).length,
    low: products.filter((p) => p.active && p.stock <= p.min_stock).length,
    inactive: products.filter((p) => !p.active).length,
  }), [products]);

  const cards: { key: StockStatus; label: string; short: string; value: number; warn?: boolean }[] = [
    { key: 'Semua', label: 'Total barang', short: 'Total', value: stats.total },
    { key: 'Aktif', label: 'Aktif dijual', short: 'Aktif', value: stats.active },
    { key: 'Menipis', label: 'Stok menipis', short: 'Tipis', value: stats.low, warn: stats.low > 0 },
    { key: 'Nonaktif', label: 'Nonaktif', short: 'Mati', value: stats.inactive },
  ];

  const filtered = useMemo(
    () => sortProducts(filterProducts(products, { query, category, status }), sort),
    [products, query, category, status, sort],
  );

  const pickStatus = (key: StockStatus) => {
    setStatus((cur) => nextStatus(cur, key));
  };

  const openPulsa = () => {
    if (!isOwner || !pulsa) return;
    setPulsaSaldo(String(pulsa.saldo));
    setPulsaLaba(String(pulsa.labaPercent));
    setPulsaMsg(null);
    setPulsaOpen(true);
  };

  const pulsaOk = isOwner && !!pulsa && parseSaldo(pulsaSaldo) !== null && percentOk(pulsaLaba);
  const pulsaSaldoBad = pulsaSaldo.trim() !== '' && parseSaldo(pulsaSaldo) === null;
  const pulsaLabaBad = pulsaLaba.trim() !== '' && !percentOk(pulsaLaba);

  const submitPulsa = (e: React.FormEvent) => {
    e.preventDefault();
    if (!pulsaOk) return;
    const fd = new FormData();
    fd.set('saldo', pulsaSaldo);
    fd.set('laba_percent', pulsaLaba);
    if (pulsa) fd.set('version', pulsa.updatedAt);
    startTransition(async () => {
      const res = await setPulsaSettingsAction(fd);
      if (res.ok) { setPulsaOpen(false); router.refresh(); }
      else { setPulsaMsg(res.error); if (res.error.includes('sudah berubah')) router.refresh(); }
    });
  };

  const openStock = (p: Product, kind: 'in' | 'out' | 'return') => {
    setStockTarget(p); setStockKind(kind); setStockQty('1'); setStockNote(''); setStockMsg(null);
  };

  const stockQtyNum = Number(stockQty) || 0;
  const stockSubmitOk = qtyOk(stockQty) && !(stockKind === 'out' && stockTarget !== null && stockQtyNum > stockTarget.stock);

  const submitStock = (e: React.FormEvent) => {
    e.preventDefault();
    if (!stockTarget || !stockSubmitOk) return;
    const fd = new FormData();
    fd.set('id', String(stockTarget.id)); fd.set('kind', stockKind); fd.set('qty', String(stockQtyNum)); fd.set('note', stockNote);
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

  const editOk = form.name.trim() !== '' && form.category.trim() !== ''
    && priceOk(form.cost_price) && priceOk(form.sell_price) && countOk(form.stock) && countOk(form.min_stock);

  const submitEdit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editOk) return;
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

  const confirmDelete = () => {
    if (!deleteTarget) return;
    startTransition(async () => {
      const res = await deleteProductAction(deleteTarget.id);
      if (res.ok) { setDeleteTarget(null); router.refresh(); }
      else setDeleteMsg(res.error);
    });
  };

  const stockTitle = stockKind === 'in' ? 'Tambah stok masuk' : stockKind === 'return' ? 'Catat return' : 'Kurangi stok';

  return (
    <>
      <Card>
        <div className="grid grid-cols-4 gap-2 p-3 sm:p-5 sm:gap-3 border-b border-slate-200">
          {cards.map((c) => {
            const on = status === c.key;
            return (
              <button
                key={c.key} type="button" onClick={() => pickStatus(c.key)} aria-pressed={on} aria-label={c.label}
                className={`text-left rounded-xl border px-2 py-3 cursor-pointer transition-colors ${
                  on ? 'bg-red-50 border-red-400 ring-1 ring-red-400' : 'bg-white border-slate-200 hover:bg-slate-50'
                }`}
              >
                <p className={`text-xs font-medium uppercase tracking-normal sm:tracking-wide ${on ? 'text-red-700' : 'text-slate-500'}`}><span className="sm:hidden">{c.short}</span><span className="hidden sm:inline">{c.label}</span></p>
                <p className={`mt-1 text-base sm:text-xl font-semibold tabular ${c.warn ? 'text-red-700' : on ? 'text-red-800' : 'text-slate-900'}`}>{c.value}</p>
              </button>
            );
          })}
        </div>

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
          <div className="xl:hidden flex items-center gap-2 w-full sm:w-auto">
            <select
              value={sort.key ?? ''}
              onChange={(e) => {
                const k = e.target.value as ProductSortKey | '';
                setSort((s) => (k === '' ? { key: null, dir: 'asc' } : nextSort(s, k)));
              }}
              aria-label="Urutkan barang" className={`${inputCls} flex-1 sm:w-auto`}
            >
              <option value="">Urutan bawaan</option>
              <option value="name">Nama barang</option>
              <option value="category">Kategori</option>
              {isOwner && <option value="cost_price">Harga modal</option>}
              <option value="sell_price">Harga jual</option>
              {isOwner && <option value="margin">Laba %</option>}
              <option value="stock">Stok</option>
              <option value="status">Status</option>
            </select>
            <button
              type="button"
              onClick={() => setSort((s) => (s.key ? { ...s, dir: s.dir === 'asc' ? 'desc' : 'asc' } : s))}
              disabled={!sort.key}
              aria-label={sort.dir === 'asc' ? 'Urutan menaik' : 'Urutan menurun'}
              title="Arah urutan"
              className="h-11 w-11 shrink-0 grid place-items-center rounded-lg border border-slate-300 bg-white text-slate-700 hover:bg-slate-50 disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed transition-colors"
            >
              {sort.dir === 'asc' ? <ArrowUp className="w-4 h-4" aria-hidden /> : <ArrowDown className="w-4 h-4" aria-hidden />}
            </button>
          </div>
          {isOwner && (
            <button type="button" onClick={() => openEdit('new')} className={btnPrimary}>
              <PackagePlus className="w-4 h-4" aria-hidden /> Tambah barang
            </button>
          )}
        </div>

        <div className="hidden xl:block overflow-x-auto">
          <table className="w-full text-sm min-w-[780px]">
            <thead>
              <tr className="text-left text-xs uppercase tracking-wide text-slate-500 border-b border-slate-200 bg-slate-50/70">
                <SortTh label="Barang" sortKey="name" sort={sort} onSort={(k) => setSort((s) => nextSort(s, k))} className="px-2 sm:px-3" />
                <SortTh label="Kategori" sortKey="category" sort={sort} onSort={(k) => setSort((s) => nextSort(s, k))} />
                {isOwner && <SortTh label="Harga modal" sortKey="cost_price" sort={sort} onSort={(k) => setSort((s) => nextSort(s, k))} right />}
                <SortTh label="Harga jual" sortKey="sell_price" sort={sort} onSort={(k) => setSort((s) => nextSort(s, k))} right />
                {isOwner && <SortTh label="Laba" sortKey="margin" sort={sort} onSort={(k) => setSort((s) => nextSort(s, k))} right />}
                <SortTh label="Stok" sortKey="stock" sort={sort} onSort={(k) => setSort((s) => nextSort(s, k))} right />
                <SortTh label="Status" sortKey="status" sort={sort} onSort={(k) => setSort((s) => nextSort(s, k))} />
                <th scope="col" className="px-2 py-3 font-medium text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              <tr className="bg-red-50/50">
                <td className="px-3 sm:px-2 py-3">
                  <p className="text-slate-900 font-medium">Pulsa / Kuota</p>
                  <p className="text-xs text-slate-500 mt-0.5">{isOwner ? 'Saldo & laba dipakai di Kasir' : 'Saldo & laba hanya terlihat owner'}</p>
                </td>
                <td className="px-2 py-3 text-slate-600">Pulsa</td>
                {isOwner && (
                  <td className="px-2 py-3 text-right tabular whitespace-nowrap">
                    <span className="block font-medium text-slate-900">{pulsa ? rupiah(pulsa.saldo) : '-'}</span>
                    <span className="block text-xs text-slate-500">saldo</span>
                  </td>
                )}
                <td className="px-2 py-3 text-right tabular text-slate-500 whitespace-nowrap">-</td>
                {isOwner && <td className="px-2 py-3 text-right tabular font-medium text-slate-900 whitespace-nowrap">{pulsa ? fmtPercent(pulsa.labaPercent) : '-'}</td>}
                <td className="px-2 py-3 text-right tabular text-slate-500">-</td>
                <td className="px-2 py-3"><Badge tone="sky">Pulsa</Badge></td>
                <td className="px-2 py-3">
                  <div className="flex items-center justify-end">
                    {isOwner && pulsa ? (
                      <button type="button" onClick={openPulsa} title="Atur saldo & laba pulsa" aria-label="Atur saldo dan laba pulsa" className="w-11 h-11 grid place-items-center rounded-lg text-slate-600 hover:bg-red-100 cursor-pointer transition-colors"><Pencil className="w-4 h-4" aria-hidden /></button>
                    ) : (
                      <span className="text-xs text-slate-600">Hanya owner</span>
                    )}
                  </div>
                </td>
              </tr>
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={isOwner ? 8 : 6}>
                    <EmptyState icon={<AlertTriangle className="w-6 h-6" aria-hidden />} title="Tidak ada barang" text="Coba ubah kata kunci atau filter." />
                  </td>
                </tr>
              ) : filtered.map((p) => {
                const label = stockStatusLabel(p);
                const low = label === 'Menipis' || label === 'Habis';
                return (
                  <tr key={p.id} className={`hover:bg-slate-50 transition-colors ${p.active ? '' : 'opacity-55'}`}>
                    <td className="px-3 sm:px-2 py-3">
                      <p className="text-slate-900 font-medium">{p.name}</p>
                      {isOwner && <p className="text-xs text-slate-500 mt-0.5">Modal {rupiah(p.cost_price)} - margin {rupiah(p.sell_price - p.cost_price)}</p>}
                    </td>
                    <td className="px-2 py-3 text-slate-600">{p.category}</td>
                    {isOwner && <td className="px-2 py-3 text-right tabular text-slate-700 whitespace-nowrap">{rupiah(p.cost_price)}</td>}
                    <td className="px-2 py-3 text-right tabular font-medium text-slate-900 whitespace-nowrap">{rupiah(p.sell_price)}</td>
                    {isOwner && <td className="px-2 py-3 text-right tabular text-slate-700 whitespace-nowrap">{p.sell_price > 0 ? fmtPercent(marginPercent(p.cost_price, p.sell_price)) : '-'}</td>}
                    <td className="px-2 py-3 text-right tabular whitespace-nowrap">
                      <span className={low ? 'text-red-700 font-semibold' : 'text-slate-900 font-medium'}>{p.stock}</span>
                      <span className="block text-xs text-slate-500">min {p.min_stock}</span>
                    </td>
                    <td className="px-2 py-3">
                      <div className="flex items-center gap-1.5">
                        {p.active ? <Badge tone={low ? 'amber' : 'green'}>{label}</Badge> : <Badge>Nonaktif</Badge>}
                      </div>
                    </td>
                    <td className="px-2 py-3">
                      <div className="flex items-center justify-end gap-1">
                        <button type="button" onClick={() => openStock(p, 'in')} title="Tambah stok" aria-label={`Tambah stok ${p.name}`} className="w-11 h-11 grid place-items-center rounded-lg text-red-700 hover:bg-red-50 cursor-pointer transition-colors"><ArrowDownToLine className="w-4 h-4" aria-hidden /></button>
                        <button type="button" onClick={() => openStock(p, 'out')} title="Kurangi stok" aria-label={`Kurangi stok ${p.name}`} className="w-11 h-11 grid place-items-center rounded-lg text-slate-600 hover:bg-slate-100 cursor-pointer transition-colors"><ArrowUpFromLine className="w-4 h-4" aria-hidden /></button>
                        <button type="button" onClick={() => openStock(p, 'return')} title="Return" aria-label={`Return ${p.name}`} className="w-11 h-11 grid place-items-center rounded-lg text-amber-700 hover:bg-amber-50 cursor-pointer transition-colors"><RotateCcw className="w-4 h-4" aria-hidden /></button>
                        {isOwner && (
                          <>
                            <button type="button" onClick={() => openEdit(p)} title="Edit barang" aria-label={`Edit ${p.name}`} className="w-11 h-11 grid place-items-center rounded-lg text-slate-600 hover:bg-slate-100 cursor-pointer transition-colors"><Pencil className="w-4 h-4" aria-hidden /></button>
                            <button type="button" onClick={() => toggleActive(p)} disabled={pending} title={p.active ? 'Nonaktifkan' : 'Aktifkan'} aria-label={`${p.active ? 'Nonaktifkan' : 'Aktifkan'} ${p.name}`} className="w-11 h-11 grid place-items-center rounded-lg text-slate-500 hover:bg-slate-100 cursor-pointer transition-colors disabled:opacity-50"><Power className="w-4 h-4" aria-hidden /></button>
                            <button type="button" onClick={() => { setDeleteTarget(p); setDeleteMsg(null); }} title="Hapus barang" aria-label={`Hapus ${p.name}`} className="w-11 h-11 grid place-items-center rounded-lg text-red-600 hover:bg-red-50 cursor-pointer transition-colors"><Trash2 className="w-4 h-4" aria-hidden /></button>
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

        {!isOwner && (
          <p className="flex items-start gap-2 px-3 sm:px-2 py-3 border-t border-slate-200 text-xs text-slate-600">
            <Lock className="w-4 h-4 shrink-0 mt-0.5 text-slate-400" aria-hidden />
            Harga modal, saldo & laba pulsa, dan pengaturan barang hanya bisa diubah owner. Kamu bisa mengubah stok (masuk, keluar, return).
          </p>
        )}
      </Card>

      <ul className="xl:hidden mt-3 grid gap-2 md:grid-cols-2">
        <li className="rounded-xl bg-red-50/60 border border-red-200 shadow-[0_1px_2px_rgba(15,23,42,0.04)] px-2 py-3">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <p className="text-sm font-medium text-slate-900 break-words">Pulsa / Kuota</p>
              <p className="text-xs text-slate-500 mt-0.5 break-words">{isOwner ? 'Saldo & laba dipakai di Kasir' : 'Saldo & laba hanya terlihat owner'}</p>
            </div>
            <span className="shrink-0"><Badge tone="sky">Pulsa</Badge></span>
          </div>
          {isOwner && pulsa && (
            <>
              <dl className="mt-2.5 grid grid-cols-2 gap-x-4">
                <div>
                  <dt className="text-xs font-medium uppercase tracking-wide text-slate-500">Saldo</dt>
                  <dd className="text-sm font-medium text-slate-900 tabular break-words">{rupiah(pulsa.saldo)}</dd>
                </div>
                <div>
                  <dt className="text-xs font-medium uppercase tracking-wide text-slate-500">Laba</dt>
                  <dd className="text-sm font-medium text-slate-900 tabular break-words">{fmtPercent(pulsa.labaPercent)}</dd>
                </div>
              </dl>
              <div className="mt-2.5 pt-2 border-t border-red-200/70">
                <button
                  type="button" onClick={openPulsa}
                  className="inline-flex items-center gap-1.5 h-11 px-3 rounded-lg bg-white border border-slate-200 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer transition-colors"
                >
                  <Pencil className="w-4 h-4" aria-hidden /> Atur pulsa
                </button>
              </div>
            </>
          )}
        </li>
        {filtered.length === 0 ? (
          <li className="rounded-xl bg-white border border-slate-200 md:col-span-2">
            <EmptyState icon={<AlertTriangle className="w-6 h-6" aria-hidden />} title="Tidak ada barang" text="Coba ubah kata kunci atau filter." />
          </li>
        ) : filtered.map((p) => {
          const label = stockStatusLabel(p);
          const low = label === 'Menipis' || label === 'Habis';
          return (
            <li key={p.id} className={`rounded-xl bg-white border border-slate-200 shadow-[0_1px_2px_rgba(15,23,42,0.04)] px-2 py-3 ${p.active ? '' : 'opacity-55'}`}>
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-sm font-medium text-slate-900 break-words">{p.name}</p>
                  <p className="text-xs text-slate-500 mt-0.5 break-words">{p.category}</p>
                </div>
                <span className="shrink-0">
                  {p.active ? <Badge tone={low ? 'amber' : 'green'}>{label}</Badge> : <Badge>Nonaktif</Badge>}
                </span>
              </div>
              <dl className="mt-2.5 grid grid-cols-2 gap-x-4">
                <div>
                  <dt className="text-xs font-medium uppercase tracking-wide text-slate-500">Harga jual</dt>
                  <dd className="text-sm font-medium text-slate-900 tabular break-words">{rupiah(p.sell_price)}</dd>
                </div>
                <div>
                  <dt className="text-xs font-medium uppercase tracking-wide text-slate-500">Stok</dt>
                  <dd className="text-sm tabular">
                    <span className={low ? 'text-red-700 font-semibold' : 'text-slate-900 font-medium'}>{p.stock}</span>
                    <span className="text-xs text-slate-500"> / min {p.min_stock}</span>
                  </dd>
                </div>
              </dl>
              {isOwner && (
                <p className="mt-1.5 text-xs text-slate-500">
                  Modal <span className="text-slate-700 tabular">{rupiah(p.cost_price)}</span> &middot; margin <span className="text-slate-700 tabular">{rupiah(p.sell_price - p.cost_price)}</span>
                </p>
              )}
              <div className="mt-2.5 pt-2 border-t border-slate-100">
                <div className="grid grid-cols-3 min-[360px]:grid-cols-6 max-w-[300px]">
                  <button type="button" onClick={() => openStock(p, 'in')} title="Tambah stok" aria-label={`Tambah stok ${p.name}`} className="h-11 grid place-items-center rounded-lg text-red-700 hover:bg-red-50 cursor-pointer transition-colors"><ArrowDownToLine className="w-[18px] h-[18px]" aria-hidden /></button>
                  <button type="button" onClick={() => openStock(p, 'out')} title="Kurangi stok" aria-label={`Kurangi stok ${p.name}`} className="h-11 grid place-items-center rounded-lg text-slate-600 hover:bg-slate-100 cursor-pointer transition-colors"><ArrowUpFromLine className="w-[18px] h-[18px]" aria-hidden /></button>
                  <button type="button" onClick={() => openStock(p, 'return')} title="Return" aria-label={`Return ${p.name}`} className="h-11 grid place-items-center rounded-lg text-amber-700 hover:bg-amber-50 cursor-pointer transition-colors"><RotateCcw className="w-[18px] h-[18px]" aria-hidden /></button>
                  {isOwner && (
                    <>
                      <button type="button" onClick={() => openEdit(p)} title="Edit barang" aria-label={`Edit ${p.name}`} className="h-11 grid place-items-center rounded-lg text-slate-600 hover:bg-slate-100 cursor-pointer transition-colors"><Pencil className="w-[18px] h-[18px]" aria-hidden /></button>
                      <button type="button" onClick={() => toggleActive(p)} disabled={pending} title={p.active ? 'Nonaktifkan' : 'Aktifkan'} aria-label={`${p.active ? 'Nonaktifkan' : 'Aktifkan'} ${p.name}`} className="h-11 grid place-items-center rounded-lg text-slate-500 hover:bg-slate-100 cursor-pointer transition-colors disabled:opacity-50"><Power className="w-[18px] h-[18px]" aria-hidden /></button>
                      <button type="button" onClick={() => { setDeleteTarget(p); setDeleteMsg(null); }} title="Hapus barang" aria-label={`Hapus ${p.name}`} className="h-11 grid place-items-center rounded-lg text-red-600 hover:bg-red-50 cursor-pointer transition-colors"><Trash2 className="w-[18px] h-[18px]" aria-hidden /></button>
                    </>
                  )}
                </div>
              </div>
            </li>
          );
        })}
      </ul>

      {/* owner pulsa settings modal */}
      <Modal
        open={pulsaOpen} onClose={() => setPulsaOpen(false)}
        title="Atur pulsa / kuota"
        subtitle="Laba dihitung persen dari harga jual. Saldo berkurang sesuai modal."
      >
        {pulsa && (
          <form onSubmit={submitPulsa} noValidate className="space-y-4">
            <Field label="Saldo pulsa (Rp)" hint="Rupiah bulat, 0 atau lebih. Berkurang sebesar modal saat penjualan pulsa.">
              <input
                type="text" inputMode="numeric" value={pulsaSaldo}
                onChange={(e) => setPulsaSaldo(priceInput(e.target.value))}
                className={inputCls}
              />
            </Field>
            {pulsaSaldoBad && <p role="alert" className="-mt-2 text-xs text-red-700">Saldo pulsa harus rupiah bulat 0 atau lebih (maksimal 1.000.000.000.000).</p>}
            <Field label="Laba (%)" hint="0 sampai 100 persen, maksimal 2 desimal. Contoh: 10% dari harga jual Rp 10.000 = laba Rp 1.000.">
              <input
                type="text" inputMode="decimal" value={pulsaLaba}
                onChange={(e) => setPulsaLaba(percentInput(e.target.value))}
                className={inputCls}
              />
            </Field>
            {pulsaLabaBad && <p role="alert" className="-mt-2 text-xs text-red-700">Laba harus 0 sampai 100 persen, maksimal 2 desimal.</p>}
            {pulsaMsg && <Notice kind="error">{pulsaMsg}</Notice>}
            <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2">
              <button type="button" onClick={() => setPulsaOpen(false)} className={btnSecondary}>Batal</button>
              <button type="submit" disabled={pending || !pulsaOk} className={btnPrimary}>
                {pending && <Loader2 className="w-4 h-4 animate-spin" aria-hidden />} Simpan pulsa
              </button>
            </div>
          </form>
        )}
      </Modal>

      {/* stock adjust modal */}
      <Modal
        open={!!stockTarget} onClose={() => setStockTarget(null)}
        title={stockTitle}
        subtitle={stockTarget ? `${stockTarget.name} - stok saat ini ${stockTarget.stock}` : undefined}
      >
        {stockTarget && (
          <form onSubmit={submitStock} noValidate className="space-y-4">
            <Field label="Jenis perubahan">
              <select value={stockKind} onChange={(e) => setStockKind(e.target.value as 'in' | 'out' | 'return')} className={inputCls}>
                <option value="in">Tambah stok masuk (+)</option>
                <option value="return">Return / retur (+)</option>
                <option value="out">Kurangi stok (-)</option>
              </select>
            </Field>
            <Field label="Jumlah">
              <input
                type="text" inputMode="numeric" value={stockQty}
                onChange={(e) => setStockQty(qtyInput(e.target.value))}
                className={inputCls}
              />
            </Field>
            <Field label="Catatan (opsional)">
              <input type="text" maxLength={200} value={stockNote} onChange={(e) => setStockNote(e.target.value)} placeholder="Contoh: kiriman distributor, barang rusak" className={inputCls} />
            </Field>
            <div className="rounded-lg bg-slate-50 border border-slate-200 px-3 py-2.5 text-sm text-slate-700 flex justify-between">
              <span>Stok setelah perubahan</span>
              <span className="font-semibold tabular">{stockTarget.stock + (stockKind === 'out' ? -(qtyOk(stockQty) ? stockQtyNum : 0) : (qtyOk(stockQty) ? stockQtyNum : 0))}</span>
            </div>
            {stockKind === 'out' && qtyOk(stockQty) && stockQtyNum > stockTarget.stock && (
              <Notice kind="error">Jumlah melebihi stok saat ini ({stockTarget.stock}).</Notice>
            )}
            {stockMsg && <Notice kind="error">{stockMsg.text}</Notice>}
            <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2">
              <button type="button" onClick={() => setStockTarget(null)} className={btnSecondary}>Batal</button>
              <button type="submit" disabled={pending || !stockSubmitOk} className={btnPrimary}>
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
          <form onSubmit={submitEdit} noValidate className="space-y-4">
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
                <input type="text" inputMode="numeric" value={form.cost_price} onChange={(e) => setForm({ ...form, cost_price: priceInput(e.target.value) })} className={inputCls} />
              </Field>
              <Field label="Harga jual (Rp)">
                <input type="text" inputMode="numeric" value={form.sell_price} onChange={(e) => setForm({ ...form, sell_price: priceInput(e.target.value) })} className={inputCls} />
              </Field>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <Field label={editProduct === 'new' ? 'Stok awal' : 'Stok saat ini'}>
                <input type="text" inputMode="numeric" value={form.stock} onChange={(e) => setForm({ ...form, stock: qtyInput(e.target.value) })} className={inputCls} />
              </Field>
              <Field label="Batas stok menipis" hint="Barang ditandai menipis jika stok <= angka ini.">
                <input type="text" inputMode="numeric" value={form.min_stock} onChange={(e) => setForm({ ...form, min_stock: qtyInput(e.target.value) })} className={inputCls} />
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
              <button type="submit" disabled={pending || !editOk} className={btnPrimary}>
                {pending && <Loader2 className="w-4 h-4 animate-spin" aria-hidden />} Simpan barang
              </button>
            </div>
          </form>
        )}
      </Modal>

      {/* owner delete product modal */}
      <Modal
        open={!!deleteTarget} onClose={() => setDeleteTarget(null)}
        title={deleteTarget ? `Hapus ${deleteTarget.name}?` : 'Hapus barang?'}
        subtitle={deleteTarget ? `Barang dihapus permanen dari daftar stok. Stok tersisa (${deleteTarget.stock}) tidak lagi dihitung di nilai stok. Riwayat penjualan dan perubahan stok tetap tersimpan.` : undefined}
      >
        {deleteTarget && (
          <div className="space-y-4">
            <p className="text-sm text-slate-700">
              <span className="font-medium">{deleteTarget.name}</span> - stok saat ini {deleteTarget.stock}, harga jual {rupiah(deleteTarget.sell_price)}.
            </p>
            {deleteMsg && <Notice kind="error">{deleteMsg}</Notice>}
            <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2">
              <button type="button" onClick={() => setDeleteTarget(null)} className={btnSecondary}>Batal</button>
              <button type="button" onClick={confirmDelete} disabled={pending} className={btnDanger}>
                {pending && <Loader2 className="w-4 h-4 animate-spin" aria-hidden />} Ya, hapus
              </button>
            </div>
          </div>
        )}
      </Modal>
    </>
  );
}
