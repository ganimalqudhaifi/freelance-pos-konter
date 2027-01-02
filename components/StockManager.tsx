'use client';

import { useEffect, useMemo, useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { Search, PackagePlus, Pencil, Loader2, AlertTriangle, Lock, Trash2, ArrowUpDown, ArrowUp, ArrowDown, Flag, Check, X, RotateCcw } from 'lucide-react';
import {
  upsertProductAction, deleteProductAction, restoreProductAction, setPulsaSettingsAction,
  requestPulsaCorrectionAction, approvePulsaCorrectionAction, rejectPulsaCorrectionAction,
} from '@/lib/actions';
import {
  filterProducts, qtyInput, priceInput, countOk, priceOk, nextStatus, StockStatus,
  sortProducts, nextSort, stockStatusLabel, marginPercent, parseSaldo, parseRupiah, percentInput, percentOk,
  resolveCategory, NEW_CATEGORY,
  type ProductSortKey, type SortState,
} from '@/lib/pos-rules';
import Modal, { Field, inputCls, btnPrimary, btnSecondary, btnDanger, Notice } from './Modal';
import { Badge, Card, EmptyState } from './ui';

type Product = {
  id: number; name: string; category: string;
  cost_price: number; sell_price: number; stock: number; min_stock: number;
};

export type PulsaInfo = { saldo: number; labaPercent: number; updatedAt: string };
export type PulsaRequest = { saldo: number | null; labaPercent: number | null; note: string | null; requestedByName: string };

const rupiah = (n: number) => 'Rp ' + Math.round(n).toLocaleString('id-ID');
const fmtPercent = (n: number) => `${n.toLocaleString('id-ID', { maximumFractionDigits: 2 })}%`;
const PAGE_STEP = 24;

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

export default function StockManager({
  products, isOwner, pulsa, pulsaRequest, pulsaPending,
}: {
  products: Product[]; isOwner: boolean; pulsa: PulsaInfo | null; pulsaRequest: PulsaRequest | null; pulsaPending: boolean;
}) {
  const router = useRouter();
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('Semua');
  const [status, setStatus] = useState<StockStatus>('Semua');
  const [sort, setSort] = useState<SortState<ProductSortKey>>({ key: null, dir: 'asc' });
  const [visibleCount, setVisibleCount] = useState(PAGE_STEP);
  const [flash, setFlash] = useState<{ ok: boolean; text: string } | null>(null);
  const [undoProduct, setUndoProduct] = useState<Product | null>(null);

  useEffect(() => { setVisibleCount(PAGE_STEP); }, [query, category, status]);
  useEffect(() => {
    if (!undoProduct) return;
    const t = window.setTimeout(() => setUndoProduct(null), 60000);
    return () => window.clearTimeout(t);
  }, [undoProduct]);

  const [pulsaOpen, setPulsaOpen] = useState(false);
  const [pulsaSaldo, setPulsaSaldo] = useState('');
  const [pulsaLaba, setPulsaLaba] = useState('');
  const [pulsaMsg, setPulsaMsg] = useState<string | null>(null);

  const [pulsaReqOpen, setPulsaReqOpen] = useState(false);
  const [reqSaldo, setReqSaldo] = useState('');
  const [reqLaba, setReqLaba] = useState('');
  const [reqReason, setReqReason] = useState('');
  const [reqMsg, setReqMsg] = useState<string | null>(null);
  const [pulsaCorrMsg, setPulsaCorrMsg] = useState<string | null>(null);

  const [editProduct, setEditProduct] = useState<Product | 'new' | null>(null);
  const [editMsg, setEditMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [form, setForm] = useState({ name: '', category: '', newCategory: '', cost_price: '', sell_price: '', stock: '', min_stock: '3' });

  const [deleteTarget, setDeleteTarget] = useState<Product | null>(null);
  const [deleteMsg, setDeleteMsg] = useState<string | null>(null);

  const [pending, startTransition] = useTransition();

  const categories = useMemo(() => Array.from(new Set(products.map((p) => p.category))).sort(), [products]);

  const stats = useMemo(() => ({
    total: products.length,
    active: products.filter((p) => p.stock > p.min_stock).length,
    low: products.filter((p) => p.stock > 0 && p.stock <= p.min_stock).length,
    out: products.filter((p) => p.stock <= 0).length,
  }), [products]);

  const cards: { key: StockStatus; label: string; short: string; value: number; warn?: boolean }[] = [
    { key: 'Semua', label: 'Total barang', short: 'Total', value: stats.total },
    { key: 'Aktif', label: 'Aktif dijual', short: 'Aktif', value: stats.active },
    { key: 'Menipis', label: 'Stok menipis', short: 'Tipis', value: stats.low, warn: stats.low > 0 },
    { key: 'Habis', label: 'Stok habis', short: 'Habis', value: stats.out, warn: stats.out > 0 },
  ];

  const filtered = useMemo(
    () => sortProducts(filterProducts(products, { query, category, status }), sort),
    [products, query, category, status, sort],
  );
  const shown = filtered.slice(0, visibleCount);
  const qLower = query.trim().toLowerCase();
  const pulsaMatchesFilter = status === 'Semua'
    && (category === 'Semua' || category === 'Pulsa')
    && (!qLower || 'pulsa / kuota'.includes(qLower) || 'pulsa'.includes(qLower) || 'kuota'.includes(qLower));

  const pickStatus = (key: StockStatus) => {
    setStatus((cur) => nextStatus(cur, key));
  };

  const openPulsa = () => {
    if (!isOwner || !pulsa) return;
    setPulsaSaldo(priceInput(String(pulsa.saldo)));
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
      if (res.ok) { setPulsaOpen(false); setFlash({ ok: true, text: res.message || 'Pengaturan pulsa tersimpan.' }); router.refresh(); }
      else { setPulsaMsg(res.error); if (res.error.includes('sudah berubah')) router.refresh(); }
    });
  };

  const openPulsaReq = () => {
    if (isOwner) return;
    setReqSaldo(''); setReqLaba(''); setReqReason(''); setReqMsg(null);
    setPulsaReqOpen(true);
  };

  const reqSaldoBad = reqSaldo.trim() !== '' && parseSaldo(reqSaldo) === null;
  const reqLabaBad = reqLaba.trim() !== '' && !percentOk(reqLaba);
  const reqOk = parseSaldo(reqSaldo) !== null && percentOk(reqLaba);

  const submitPulsaReq = (e: React.FormEvent) => {
    e.preventDefault();
    if (!reqOk) return;
    const fd = new FormData();
    fd.set('saldo', reqSaldo);
    fd.set('laba_percent', reqLaba);
    fd.set('reason', reqReason);
    startTransition(async () => {
      const res = await requestPulsaCorrectionAction(fd);
      if (res.ok) { setPulsaReqOpen(false); setFlash({ ok: true, text: res.message || 'Permintaan koreksi pulsa dikirim.' }); router.refresh(); }
      else setReqMsg(res.error);
    });
  };

  const approvePulsa = () => {
    setPulsaCorrMsg(null);
    startTransition(async () => {
      const res = await approvePulsaCorrectionAction();
      if (res.ok) { setFlash({ ok: true, text: res.message || 'Koreksi pulsa disetujui.' }); router.refresh(); }
      else setPulsaCorrMsg(res.error);
    });
  };

  const rejectPulsa = () => {
    setPulsaCorrMsg(null);
    startTransition(async () => {
      const res = await rejectPulsaCorrectionAction();
      if (res.ok) { setFlash({ ok: true, text: res.message || 'Permintaan koreksi pulsa ditolak.' }); router.refresh(); }
      else setPulsaCorrMsg(res.error);
    });
  };

  const openEdit = (p: Product | 'new') => {
    setEditProduct(p); setEditMsg(null);
    if (p === 'new') setForm({
      name: '', category: category !== 'Semua' ? category : categories[0] ?? NEW_CATEGORY, newCategory: '',
      cost_price: '', sell_price: '', stock: '0', min_stock: '3',
    });
    else setForm({
      name: p.name, category: p.category, newCategory: '',
      cost_price: priceInput(String(p.cost_price)), sell_price: priceInput(String(p.sell_price)), stock: String(p.stock), min_stock: String(p.min_stock),
    });
  };

  const resolvedCategory = resolveCategory(categories, form.category, form.newCategory);
  const editOk = form.name.trim() !== '' && resolvedCategory !== null
    && priceOk(form.sell_price) && countOk(form.stock) && countOk(form.min_stock)
    && (!isOwner || priceOk(form.cost_price));

  const submitEdit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editOk || !resolvedCategory) return;
    const fd = new FormData();
    if (editProduct && editProduct !== 'new') fd.set('id', String(editProduct.id));
    fd.set('name', form.name); fd.set('category', resolvedCategory);
    if (isOwner) fd.set('cost_price', form.cost_price);
    fd.set('sell_price', form.sell_price);
    fd.set('stock', form.stock); fd.set('min_stock', form.min_stock);
    startTransition(async () => {
      const res = await upsertProductAction(fd);
      if (res.ok) { setEditProduct(null); setFlash({ ok: true, text: res.message || 'Barang tersimpan.' }); router.refresh(); }
      else setEditMsg({ ok: false, text: res.error });
    });
  };

  const confirmDelete = () => {
    if (!deleteTarget) return;
    const snapshot = deleteTarget;
    setDeleteMsg(null);
    startTransition(async () => {
      const res = await deleteProductAction(snapshot.id);
      if (res.ok) {
        setDeleteTarget(null);
        setUndoProduct(isOwner ? snapshot : null);
        setFlash({ ok: true, text: res.message || `Barang ${snapshot.name} dihapus.` });
        router.refresh();
      } else setDeleteMsg(res.error);
    });
  };

  const undoDeleteProduct = () => {
    if (!undoProduct) return;
    const p = undoProduct;
    startTransition(async () => {
      const res = await restoreProductAction({
        name: p.name, category: p.category, cost_price: Number(p.cost_price),
        sell_price: Number(p.sell_price), stock: Number(p.stock), min_stock: Number(p.min_stock),
      });
      if (res.ok) { setUndoProduct(null); setFlash({ ok: true, text: res.message || 'Barang dipulihkan.' }); router.refresh(); }
      else setFlash({ ok: false, text: res.error });
    });
  };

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

        <div className="sticky top-14 lg:top-0 z-10 flex flex-wrap items-center gap-3 px-4 sm:px-5 py-4 border-b border-slate-200 bg-white">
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
          <button type="button" onClick={() => openEdit('new')} className={btnPrimary}>
            <PackagePlus className="w-4 h-4" aria-hidden /> Tambah barang
          </button>
        </div>

        {flash && (
          <div className="px-4 sm:px-5 py-3 border-b border-slate-100 flex flex-wrap items-center gap-2">
            <div className="flex-1 min-w-[220px]"><Notice kind={flash.ok ? 'ok' : 'error'}>{flash.text}</Notice></div>
            {undoProduct && isOwner && (
              <button
                type="button" onClick={undoDeleteProduct} disabled={pending}
                className="inline-flex items-center gap-1.5 h-11 px-3 rounded-lg border border-slate-300 bg-white text-sm font-medium text-slate-800 hover:bg-slate-50 cursor-pointer transition-colors disabled:opacity-50"
              >
                {pending ? <Loader2 className="w-4 h-4 animate-spin" aria-hidden /> : <RotateCcw className="w-4 h-4" aria-hidden />} Urungkan hapus
              </button>
            )}
          </div>
        )}
        {!pulsaMatchesFilter && (
          <p className="px-4 sm:px-5 py-2 text-xs text-slate-600 bg-slate-50 border-b border-slate-100">
            Baris Pulsa / Kuota disembunyikan karena filter aktif.
          </p>
        )}

        <div className="hidden xl:block overflow-x-auto">
          <table className="w-full text-sm min-w-[900px]">
            <thead>
              <tr className="text-left text-xs uppercase tracking-wide text-slate-500 border-b border-slate-200 bg-slate-50/70">
                <SortTh label="Barang" sortKey="name" sort={sort} onSort={(k) => setSort((s) => nextSort(s, k))} className="pl-3 pr-2 sm:pl-4" />
                <SortTh label="Kategori" sortKey="category" sort={sort} onSort={(k) => setSort((s) => nextSort(s, k))} />
                {isOwner && <SortTh label="Harga modal" sortKey="cost_price" sort={sort} onSort={(k) => setSort((s) => nextSort(s, k))} right />}
                <SortTh label="Harga jual" sortKey="sell_price" sort={sort} onSort={(k) => setSort((s) => nextSort(s, k))} right />
                {isOwner && <SortTh label="Laba %" sortKey="margin" sort={sort} onSort={(k) => setSort((s) => nextSort(s, k))} right />}
                <SortTh label="Stok" sortKey="stock" sort={sort} onSort={(k) => setSort((s) => nextSort(s, k))} right />
                <SortTh label="Status" sortKey="status" sort={sort} onSort={(k) => setSort((s) => nextSort(s, k))} />
                <th scope="col" className="pl-2 pr-4 sm:pr-5 py-3 font-medium text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {pulsaMatchesFilter && (
              <tr className="bg-sky-50/50">
                <td className="pl-4 pr-2 sm:pl-5 py-3">
                  <p className="text-slate-900 font-medium">Pulsa / Kuota</p>
                  <p className="text-xs text-slate-600 mt-0.5">{isOwner ? 'Saldo & laba dipakai di Kasir' : 'Saldo & laba hanya terlihat owner'}</p>
                  {isOwner && pulsaRequest && (
                    <div className="mt-1.5 rounded-lg bg-amber-50 border border-amber-200 px-2.5 py-2 text-xs text-amber-800">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <Badge tone="amber">Minta koreksi</Badge>
                        <span className="text-amber-700">{pulsaRequest.requestedByName}</span>
                      </div>
                      {pulsa && pulsaRequest.saldo !== null && <p className="mt-1">Saldo {rupiah(pulsa.saldo)} -&gt; {rupiah(pulsaRequest.saldo)}</p>}
                      {pulsa && pulsaRequest.labaPercent !== null && <p>Laba {fmtPercent(pulsa.labaPercent)} -&gt; {fmtPercent(pulsaRequest.labaPercent)}</p>}
                      {pulsaRequest.note && <p className="mt-1 break-words">Alasan: {pulsaRequest.note}</p>}
                      <div className="mt-1.5 flex flex-wrap gap-1.5">
                        {pulsaRequest.saldo !== null && pulsaRequest.labaPercent !== null && (
                          <button
                            type="button" onClick={approvePulsa} disabled={pending}
                            aria-label="Setujui koreksi pulsa"
                            className="inline-flex items-center gap-1 h-11 px-3 rounded-md bg-white border border-amber-200 text-xs font-medium text-emerald-700 hover:bg-emerald-50 cursor-pointer transition-colors disabled:opacity-50"
                          >
                            <Check className="w-3.5 h-3.5" aria-hidden /> Setujui
                          </button>
                        )}
                        <button
                          type="button" onClick={rejectPulsa} disabled={pending}
                          aria-label="Tolak koreksi pulsa"
                          className="inline-flex items-center gap-1 h-11 px-3 rounded-md bg-white border border-amber-200 text-xs font-medium text-red-700 hover:bg-red-50 cursor-pointer transition-colors disabled:opacity-50"
                        >
                          <X className="w-3.5 h-3.5" aria-hidden /> Tolak
                        </button>
                      </div>
                      {pulsaCorrMsg && <p role="alert" className="mt-1.5 text-xs font-medium text-red-700">{pulsaCorrMsg}</p>}
                    </div>
                  )}
                </td>
                <td className="px-2 py-3 text-slate-600">Pulsa</td>
                {isOwner && (
                  <td className="px-2 py-3 text-right tabular whitespace-nowrap">
                    <span className="block font-medium text-slate-900">{pulsa ? rupiah(pulsa.saldo) : '-'}</span>
                    <span className="block text-xs text-slate-600">saldo</span>
                  </td>
                )}
                <td className="px-2 py-3 text-right tabular text-slate-600 whitespace-nowrap">-</td>
                {isOwner && <td className="px-2 py-3 text-right tabular font-medium text-slate-900 whitespace-nowrap">{pulsa ? fmtPercent(pulsa.labaPercent) : '-'}</td>}
                <td className="px-2 py-3 text-right tabular text-slate-600">-</td>
                <td className="px-2 py-3"><Badge tone="sky">Pulsa</Badge></td>
                <td className="pl-2 pr-4 sm:pr-5 py-3">
                  <div className="flex items-center justify-end">
                    {isOwner ? (
                      pulsa ? (
                        <button type="button" onClick={openPulsa} title="Atur saldo & laba pulsa" aria-label="Atur saldo dan laba pulsa" className="inline-flex items-center gap-1.5 h-11 px-2.5 rounded-lg text-xs font-medium text-slate-600 hover:bg-red-100 cursor-pointer transition-colors"><Pencil className="w-4 h-4" aria-hidden /> Atur</button>
                      ) : <span className="text-xs text-slate-600">-</span>
                    ) : pulsaPending ? (
                      <span title="Menunggu persetujuan owner" className="inline-flex items-center gap-1.5 h-11 px-2 text-xs font-medium text-amber-700 whitespace-nowrap"><Flag className="w-4 h-4" aria-hidden /> Menunggu</span>
                    ) : (
                      <button
                        type="button" onClick={openPulsaReq} title="Minta koreksi pulsa" aria-label="Minta koreksi pulsa / kuota"
                        className="inline-flex items-center gap-1.5 h-11 px-2.5 rounded-lg text-xs font-medium text-amber-700 hover:bg-amber-50 cursor-pointer transition-colors"
                      >
                        <Flag className="w-4 h-4" aria-hidden /> Minta koreksi
                      </button>
                    )}
                  </div>
                </td>
              </tr>
              )}
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={isOwner ? 8 : 6}>
                    <EmptyState icon={<AlertTriangle className="w-6 h-6" aria-hidden />} title="Tidak ada barang" text="Coba ubah kata kunci atau filter." />
                  </td>
                </tr>
              ) : shown.map((p) => {
                const label = stockStatusLabel(p);
                const low = label === 'Menipis' || label === 'Habis';
                return (
                  <tr key={p.id} className="hover:bg-slate-50 transition-colors">
                    <td className="pl-4 pr-2 sm:pl-5 py-3">
                      <p className="text-slate-900 font-medium">{p.name}</p>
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
                        <Badge tone={label === 'Habis' ? 'red' : label === 'Menipis' ? 'amber' : 'green'}>{label}</Badge>
                      </div>
                    </td>
                    <td className="pl-2 pr-4 sm:pr-5 py-3">
                      <div className="flex items-center justify-end gap-1">
                        <button type="button" onClick={() => openEdit(p)} title="Edit barang" aria-label={`Edit ${p.name}`} className="inline-flex items-center gap-1.5 h-11 px-2.5 rounded-lg text-xs font-medium text-slate-600 hover:bg-slate-100 cursor-pointer transition-colors"><Pencil className="w-4 h-4" aria-hidden /> Edit</button>
                        <button type="button" onClick={() => { setDeleteTarget(p); setDeleteMsg(null); }} title="Hapus barang" aria-label={`Hapus ${p.name}`} className="inline-flex items-center gap-1.5 h-11 px-2.5 rounded-lg text-xs font-medium text-red-600 hover:bg-red-50 cursor-pointer transition-colors"><Trash2 className="w-4 h-4" aria-hidden /> Hapus</button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <div className="hidden xl:flex flex-wrap items-center justify-between gap-3 px-4 sm:px-5 py-3 border-t border-slate-100">
          <p className="text-xs text-slate-600">Menampilkan {shown.length} dari {filtered.length} barang</p>
          {shown.length < filtered.length && (
            <button type="button" onClick={() => setVisibleCount((n) => n + PAGE_STEP)} className={btnSecondary}>
              Tampilkan {Math.min(PAGE_STEP, filtered.length - shown.length)} lagi
            </button>
          )}
        </div>

        {!isOwner && (
          <p className="flex items-start gap-2 px-4 sm:px-5 py-3 border-t border-slate-200 text-xs text-slate-600">
            <Lock className="w-4 h-4 shrink-0 mt-0.5 text-slate-400" aria-hidden />
            <span>
              Harga modal dan pengaturan pulsa / kuota hanya bisa diubah owner. Untuk pulsa / kuota, ajukan <b className="font-medium">Minta koreksi</b> agar owner cukup menyetujuinya.
            </span>
          </p>
        )}
      </Card>

      <ul className="xl:hidden mt-3 grid gap-2 md:grid-cols-2">
        {pulsaMatchesFilter && (
        <li className="rounded-xl bg-sky-50/60 border border-sky-200 shadow-[0_1px_2px_rgba(15,23,42,0.04)] px-4 py-3">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <p className="text-sm font-medium text-slate-900 break-words">Pulsa / Kuota</p>
              <p className="text-xs text-slate-600 mt-0.5 break-words">{isOwner ? 'Saldo & laba dipakai di Kasir' : 'Saldo & laba hanya terlihat owner'}</p>
            </div>
            <span className="shrink-0"><Badge tone="sky">Pulsa</Badge></span>
          </div>
          {isOwner && pulsa && (
            <>
              <dl className="mt-2.5 grid grid-cols-2 gap-x-4">
                <div>
                  <dt className="text-xs font-medium uppercase tracking-wide text-slate-600">Saldo</dt>
                  <dd className="text-sm font-medium text-slate-900 tabular break-words">{rupiah(pulsa.saldo)}</dd>
                </div>
                <div>
                  <dt className="text-xs font-medium uppercase tracking-wide text-slate-600">Laba %</dt>
                  <dd className="text-sm font-medium text-slate-900 tabular break-words">{fmtPercent(pulsa.labaPercent)}</dd>
                </div>
              </dl>
              {pulsaRequest && (
                <div className="mt-2.5 rounded-lg bg-amber-50 border border-amber-200 px-3 py-2 text-xs text-amber-800">
                  <p className="font-medium">Minta koreksi &middot; {pulsaRequest.requestedByName}</p>
                  {pulsaRequest.saldo !== null && <p className="mt-1">Saldo {rupiah(pulsa.saldo)} -&gt; {rupiah(pulsaRequest.saldo)}</p>}
                  {pulsaRequest.labaPercent !== null && <p>Laba {fmtPercent(pulsa.labaPercent)} -&gt; {fmtPercent(pulsaRequest.labaPercent)}</p>}
                  {pulsaRequest.note && <p className="mt-1 break-words">Alasan: {pulsaRequest.note}</p>}
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {pulsaRequest.saldo !== null && pulsaRequest.labaPercent !== null && (
                      <button
                        type="button" onClick={approvePulsa} disabled={pending}
                        aria-label="Setujui koreksi pulsa"
                        className="inline-flex items-center gap-1.5 h-11 px-3 rounded-lg bg-white border border-amber-200 text-xs font-medium text-emerald-700 hover:bg-emerald-50 cursor-pointer transition-colors disabled:opacity-50"
                      >
                        <Check className="w-4 h-4" aria-hidden /> Setujui
                      </button>
                    )}
                    <button
                      type="button" onClick={rejectPulsa} disabled={pending}
                      aria-label="Tolak koreksi pulsa"
                      className="inline-flex items-center gap-1.5 h-11 px-3 rounded-lg bg-white border border-amber-200 text-xs font-medium text-red-700 hover:bg-red-50 cursor-pointer transition-colors disabled:opacity-50"
                    >
                      <X className="w-4 h-4" aria-hidden /> Tolak
                    </button>
                  </div>
                  {pulsaCorrMsg && <p role="alert" className="mt-1.5 text-xs font-medium text-red-700">{pulsaCorrMsg}</p>}
                </div>
              )}
              <div className="mt-2.5 pt-2 border-t border-sky-200/70">
                <button
                  type="button" onClick={openPulsa}
                  className="inline-flex items-center gap-1.5 h-11 px-3 rounded-lg bg-white border border-slate-200 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer transition-colors"
                >
                  <Pencil className="w-4 h-4" aria-hidden /> Atur pulsa
                </button>
              </div>
            </>
          )}
          {!isOwner && (
            <div className="mt-2.5 pt-2 border-t border-sky-200/70">
              {pulsaPending ? (
                <span title="Menunggu persetujuan owner" className="inline-flex items-center gap-1.5 h-11 text-xs font-medium text-amber-700">
                  <Flag className="w-4 h-4" aria-hidden /> Menunggu koreksi owner
                </span>
              ) : (
                <button
                  type="button" onClick={openPulsaReq} aria-label="Minta koreksi pulsa / kuota"
                  className="inline-flex items-center gap-1.5 h-11 px-3 rounded-lg bg-white border border-slate-200 text-xs font-medium text-amber-700 hover:bg-amber-50 cursor-pointer transition-colors"
                >
                  <Flag className="w-4 h-4" aria-hidden /> Minta koreksi
                </button>
              )}
            </div>
          )}
        </li>
        )}
        {filtered.length === 0 ? (
          <li className="rounded-xl bg-white border border-slate-200 md:col-span-2">
            <EmptyState icon={<AlertTriangle className="w-6 h-6" aria-hidden />} title="Tidak ada barang" text="Coba ubah kata kunci atau filter." />
          </li>
        ) : shown.map((p) => {
          const label = stockStatusLabel(p);
          const low = label === 'Menipis' || label === 'Habis';
          return (
            <li key={p.id} className="rounded-xl bg-white border border-slate-200 shadow-[0_1px_2px_rgba(15,23,42,0.04)] px-4 py-3">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-sm font-medium text-slate-900 break-words">{p.name}</p>
                  <p className="text-xs text-slate-500 mt-0.5 break-words">{p.category}</p>
                </div>
                <span className="shrink-0">
                  <Badge tone={label === 'Habis' ? 'red' : label === 'Menipis' ? 'amber' : 'green'}>{label}</Badge>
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
                  Modal <span className="text-slate-700 tabular">{rupiah(p.cost_price)}</span> &middot; Laba / unit <span className="text-slate-700 tabular">{rupiah(p.sell_price - p.cost_price)}</span>
                </p>
              )}
              <div className="mt-2.5 pt-2 border-t border-slate-100">
                <div className="flex items-center gap-1">
                  <button type="button" onClick={() => openEdit(p)} title="Edit barang" aria-label={`Edit ${p.name}`} className="inline-flex items-center gap-1.5 h-11 px-2.5 rounded-lg text-xs font-medium text-slate-600 hover:bg-slate-100 cursor-pointer transition-colors"><Pencil className="w-4 h-4" aria-hidden /> Edit</button>
                  <button type="button" onClick={() => { setDeleteTarget(p); setDeleteMsg(null); }} title="Hapus barang" aria-label={`Hapus ${p.name}`} className="inline-flex items-center gap-1.5 h-11 px-2.5 rounded-lg text-xs font-medium text-red-600 hover:bg-red-50 cursor-pointer transition-colors"><Trash2 className="w-4 h-4" aria-hidden /> Hapus</button>
                </div>
              </div>
            </li>
          );
        })}
      </ul>
      <div className="xl:hidden mt-3 flex flex-wrap items-center justify-between gap-3">
        <p className="text-xs text-slate-600">Menampilkan {shown.length} dari {filtered.length} barang</p>
        {shown.length < filtered.length && (
          <button type="button" onClick={() => setVisibleCount((n) => n + PAGE_STEP)} className={btnSecondary}>
            Tampilkan {Math.min(PAGE_STEP, filtered.length - shown.length)} lagi
          </button>
        )}
      </div>

      {/* owner pulsa settings modal */}
      <Modal
        open={pulsaOpen} onClose={() => setPulsaOpen(false)}
        title="Atur pulsa / kuota"
        subtitle="Persen laba jadi isi otomatis modal di Kasir. Saldo berkurang sebesar modal."
      >
        {pulsa && (
          <form onSubmit={submitPulsa} noValidate className="space-y-4">
            <Field label="Saldo pulsa (Rp)" hint="Rupiah bulat, 0 atau lebih. Berkurang sebesar harga modal saat penjualan pulsa.">
              <input
                type="text" inputMode="numeric" value={pulsaSaldo}
                onChange={(e) => setPulsaSaldo(priceInput(e.target.value))}
                className={inputCls}
              />
            </Field>
            {pulsaSaldoBad && <p role="alert" className="-mt-2 text-xs text-red-700">Saldo pulsa harus rupiah bulat 0 atau lebih (maksimal 1.000.000.000.000).</p>}
            <Field label="Laba (%)" hint="Isi otomatis harga modal di Kasir: laba = persen x harga jual. Contoh: 10% dari harga jual Rp 10.000 = modal Rp 9.000. Modal tetap bisa diubah di Kasir.">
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

      {/* product edit modal */}
      <Modal
        open={!!editProduct} onClose={() => setEditProduct(null)} wide
        title={editProduct === 'new' ? 'Tambah barang baru' : 'Edit barang'}
        subtitle={isOwner ? 'Harga modal hanya terlihat oleh owner.' : 'Harga modal diatur oleh owner.'}
      >
        {editProduct && (
          <form onSubmit={submitEdit} noValidate className="space-y-4">
            <Field label="Nama barang">
              <input type="text" required maxLength={160} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="Contoh: V. TELKOMSEL 10 GB" className={inputCls} />
            </Field>
            <Field label="Kategori">
              <select value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} className={inputCls}>
                {categories.map((c) => <option key={c} value={c}>{c}</option>)}
                <option value={NEW_CATEGORY}>+ Tambah kategori baru...</option>
              </select>
            </Field>
            {form.category === NEW_CATEGORY && (
              <Field label="Nama kategori baru" hint="Jika sama dengan kategori yang sudah ada, sistem memakai kategori tersebut.">
                <input
                  type="text" maxLength={80} value={form.newCategory}
                  onChange={(e) => setForm({ ...form, newCategory: e.target.value })}
                  placeholder="Contoh: AKSESORIS HP" className={inputCls}
                />
              </Field>
            )}
            <div className={`grid gap-3 ${isOwner ? 'grid-cols-2' : 'grid-cols-1'}`}>
              {isOwner && (
                <Field label="Harga modal (Rp)">
                  <input type="text" inputMode="numeric" value={form.cost_price} onChange={(e) => setForm({ ...form, cost_price: priceInput(e.target.value) })} className={inputCls} />
                </Field>
              )}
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
            {isOwner && (parseRupiah(form.sell_price) ?? 0) > 0 && (parseRupiah(form.cost_price) ?? 0) > 0 && (
              <p className="text-xs text-slate-600">
                Margin per unit: <span className="font-medium text-emerald-700 tabular">{rupiah((parseRupiah(form.sell_price) ?? 0) - (parseRupiah(form.cost_price) ?? 0))}</span>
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

      {/* employee pulsa correction modal */}
      <Modal
        open={pulsaReqOpen} onClose={() => setPulsaReqOpen(false)}
        title="Minta koreksi pulsa / kuota"
        subtitle="Usulan saldo dan laba dikirim ke owner. Saldo saat ini hanya terlihat owner."
      >
        <form onSubmit={submitPulsaReq} noValidate className="space-y-4">
          <Field label="Usulan saldo pulsa (Rp)" hint="Rupiah bulat, 0 atau lebih.">
            <input
              type="text" inputMode="numeric" value={reqSaldo}
              onChange={(e) => setReqSaldo(priceInput(e.target.value))}
              placeholder="Contoh: 500.000"
              className={inputCls}
            />
          </Field>
          {reqSaldoBad && <p role="alert" className="-mt-2 text-xs text-red-700">Saldo pulsa harus rupiah bulat 0 atau lebih (maksimal 1.000.000.000.000).</p>}
          <Field label="Usulan laba (%)" hint="0 sampai 100 persen, maksimal 2 desimal.">
            <input
              type="text" inputMode="decimal" value={reqLaba}
              onChange={(e) => setReqLaba(percentInput(e.target.value))}
              placeholder="Contoh: 10"
              className={inputCls}
            />
          </Field>
          {reqLabaBad && <p role="alert" className="-mt-2 text-xs text-red-700">Laba harus 0 sampai 100 persen, maksimal 2 desimal.</p>}
          <Field label="Alasan koreksi (opsional)">
            <textarea
              rows={2} maxLength={200} value={reqReason} onChange={(e) => setReqReason(e.target.value)}
              placeholder="Contoh: saldo salah hitung, laba berubah"
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 focus:border-red-500 focus:ring-2 focus:ring-red-500/20 outline-none transition resize-none"
            />
          </Field>
          {reqMsg && <Notice kind="error">{reqMsg}</Notice>}
          <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2">
            <button type="button" onClick={() => setPulsaReqOpen(false)} className={btnSecondary}>Batal</button>
            <button type="submit" disabled={pending || !reqOk} className={btnPrimary}>
              {pending && <Loader2 className="w-4 h-4 animate-spin" aria-hidden />} Kirim permintaan
            </button>
          </div>
        </form>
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
