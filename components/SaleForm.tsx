'use client';

import { useEffect, useMemo, useRef, useState, useTransition } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Search, ReceiptText, Loader2, CheckCircle2, Package, Smartphone } from 'lucide-react';
import { createSaleAction } from '@/lib/actions';
import { qtyInput, priceInput, qtyOk, priceOk, pulsaSale, parseSaleDate } from '@/lib/pos-rules';
import { Field, inputCls, btnPrimary, Notice } from './Modal';

type Product = { id: number; name: string; category: string; sell_price: number; stock: number };
export type PulsaSaleInfo = { saldo: number; labaPercent: number };

const rupiah = (n: number) => 'Rp ' + Math.round(n).toLocaleString('id-ID');
const fmtPercent = (n: number) => `${n.toLocaleString('id-ID', { maximumFractionDigits: 2 })}%`;

const fmtDate = (day: string) => new Date(day + 'T12:00:00').toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' });

export default function SaleForm({ products, pulsa, saleIds, today }: { products: Product[]; pulsa: PulsaSaleInfo | null; saleIds?: number[]; today: string }) {
  const router = useRouter();
  const [mode, setMode] = useState<'barang' | 'pulsa'>('barang');
  const [query, setQuery] = useState('');
  const [productId, setProductId] = useState<number | null>(null);
  const [qty, setQty] = useState('1');
  const [price, setPrice] = useState('');
  const [note, setNote] = useState('');
  const [saleDate, setSaleDate] = useState(today);
  const [result, setResult] = useState<{ ok: boolean; text: string } | null>(null);
  const [pending, startTransition] = useTransition();
  // Clear a stale 'tersimpan' notice once that sale is no longer in the loaded list (e.g. it was deleted).
  useEffect(() => {
    setResult((cur) => {
      const m = cur?.ok ? cur.text.match(/#(\d+)/) : null;
      return m && saleIds && !saleIds.includes(Number(m[1])) ? null : cur;
    });
  }, [saleIds]);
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
  const priceNum = Number(price) || 0;
  const pulsaPreview = mode === 'pulsa' && pulsa && priceOk(price) && priceNum > 0
    ? pulsaSale(pulsa.saldo, priceNum, pulsa.labaPercent)
    : null;
  const pulsaTooLow = mode === 'pulsa' && !!pulsa && priceOk(price) && priceNum > 0 && pulsaPreview === null;
  const dateOk = parseSaleDate(saleDate, today) !== null;
  const canSubmit = dateOk && (mode === 'barang'
    ? !!productId && qtyOk(qty, selected ? selected.stock : undefined) && priceOk(price)
    : priceOk(price) && priceNum > 0 && !pulsaTooLow);

  const switchMode = (next: 'barang' | 'pulsa') => {
    if (next === mode) return;
    setMode(next); setProductId(null); setQuery(''); setQty('1'); setPrice(''); setNote(''); setResult(null);
  };

  const pick = (p: Product) => {
    setProductId(p.id);
    setPrice(String(p.sell_price));
    setQty('1');
    setResult(null);
  };

  const onSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!canSubmit) {
      setResult({
        ok: false,
        text: !dateOk
          ? 'Tanggal transaksi tidak valid atau berada di masa depan.'
          : mode === 'pulsa'
            ? 'Harga jual pulsa harus rupiah bulat lebih dari 0 dan saldo cukup.'
            : 'Jumlah harus minimal 1 dan harga jual tidak boleh kosong.',
      });
      return;
    }
    const fd = new FormData(e.currentTarget);
    startTransition(async () => {
      const res = await createSaleAction(fd);
      if (res.ok) {
        setResult({ ok: true, text: res.message || 'Transaksi tersimpan.' });
        setProductId(null); setQuery(''); setQty('1'); setPrice(''); setNote(''); setSaleDate(today);
        router.refresh();
      } else {
        setResult({ ok: false, text: res.error });
      }
    });
  };

  const modeBtn = (active: boolean) =>
    `inline-flex items-center justify-center gap-2 h-11 px-4 rounded-lg border text-sm font-medium cursor-pointer transition-colors ${
      active ? 'bg-red-600 border-red-600 text-white' : 'bg-white border-slate-300 text-slate-700 hover:bg-slate-50'
    }`;

  return (
    <form ref={formRef} onSubmit={onSubmit} noValidate className="grid grid-cols-1 lg:grid-cols-5 gap-4">
      <div className="lg:col-span-5 flex flex-wrap items-end justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Jenis transaksi">
          <button type="button" onClick={() => switchMode('barang')} aria-pressed={mode === 'barang'} className={modeBtn(mode === 'barang')}>
            <Package className="w-4 h-4" aria-hidden /> Barang
          </button>
          <button type="button" onClick={() => switchMode('pulsa')} aria-pressed={mode === 'pulsa'} className={modeBtn(mode === 'pulsa')}>
            <Smartphone className="w-4 h-4" aria-hidden /> Pulsa / Kuota
          </button>
        </div>
        <div className="w-full sm:w-52">
          <Field label="Tanggal transaksi">
            <input
              name="sale_date" type="date" required value={saleDate} max={today}
              onChange={(e) => { setSaleDate(e.target.value); setResult(null); }}
              className={inputCls}
            />
          </Field>
          {dateOk && saleDate !== today && (
            <p className="mt-1 text-xs text-amber-700">Mencatat transaksi untuk tanggal {fmtDate(saleDate)}.</p>
          )}
        </div>
      </div>
      <input type="hidden" name="kind" value={mode === 'pulsa' ? 'pulsa' : 'barang'} />

      {mode === 'barang' ? (
        <>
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
                  name="qty" type="text" inputMode="numeric"
                  value={qty} onChange={(e) => setQty(qtyInput(e.target.value))}
                  className={inputCls}
                />
              </Field>
              <Field label="Harga jual / unit">
                <input
                  name="unit_price" type="text" inputMode="numeric"
                  value={price} onChange={(e) => setPrice(priceInput(e.target.value))}
                  placeholder={selected ? String(selected.sell_price) : '0'}
                  className={inputCls}
                />
              </Field>
            </div>
            {selected && price !== '' && !priceOk(price) && (
              <p role="alert" className="-mt-2 text-xs text-red-700">Harga harus angka bulat tanpa titik atau koma, contoh 10000.</p>
            )}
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
        </>
      ) : (
        <>
          <div className="lg:col-span-3">
            <div className="rounded-lg border border-red-200 bg-red-50/50 p-4">
              <p className="text-sm font-medium text-slate-900">Isi pulsa / kuota</p>
              <p className="mt-1 text-xs text-slate-600">
                Masukkan harga jual. Sistem menghitung laba dan mengurangi saldo pulsa otomatis.
              </p>
              {pulsa && (pulsa.saldo === 0 || pulsa.labaPercent === 0) && (
                <p className="mt-2 text-xs text-slate-700">
                  Saldo atau laba pulsa masih 0.{' '}
                  <Link href="/stok" className="font-medium text-red-700 underline underline-offset-2 hover:text-red-800">Atur saldo &amp; laba di Stok Barang</Link>
                </p>
              )}
              {pulsa ? (
                <dl className="mt-3 grid grid-cols-2 gap-3">
                  <div>
                    <dt className="text-xs font-medium uppercase tracking-wide text-slate-500">Saldo pulsa</dt>
                    <dd className="text-sm font-medium text-slate-900 tabular">{rupiah(pulsa.saldo)}</dd>
                  </div>
                  <div>
                    <dt className="text-xs font-medium uppercase tracking-wide text-slate-500">Laba</dt>
                    <dd className="text-sm font-medium text-slate-900 tabular">{fmtPercent(pulsa.labaPercent)} dari harga jual</dd>
                  </div>
                </dl>
              ) : (
                <p className="mt-2 text-xs text-slate-500">Saldo dan laba pulsa diatur oleh owner.</p>
              )}
            </div>
          </div>

          <div className="lg:col-span-2 flex flex-col gap-4">
            <Field label="Harga jual pulsa (Rp)">
              <input
                name="unit_price" type="text" inputMode="numeric"
                value={price} onChange={(e) => setPrice(priceInput(e.target.value))}
                placeholder="Contoh: 10000"
                className={inputCls}
              />
            </Field>
            {price !== '' && !priceOk(price) && (
              <p role="alert" className="-mt-2 text-xs text-red-700">Harga harus angka bulat tanpa titik atau koma, contoh 10000.</p>
            )}

            <Field label="Catatan transaksi (opsional)">
              <textarea
                name="note" rows={2} maxLength={300} value={note} onChange={(e) => setNote(e.target.value)}
                placeholder="Contoh: nomor HP pelanggan, operator, dll."
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-red-500 focus:ring-2 focus:ring-red-500/20 outline-none transition resize-none"
              />
            </Field>

            {priceOk(price) && priceNum > 0 && (
              <div className="rounded-lg bg-red-50 border border-red-200 px-3 py-2.5 space-y-1.5">
                <div className="flex items-center justify-between text-sm">
                  <span className="text-red-800">Total</span>
                  <span className="font-semibold text-red-900 tabular">{rupiah(priceNum)}</span>
                </div>
                {pulsa && pulsaPreview && (
                  <>
                    <div className="flex items-center justify-between text-xs text-slate-700">
                      <span>Laba ({fmtPercent(pulsa.labaPercent)})</span>
                      <span className="font-medium text-emerald-700 tabular">{rupiah(pulsaPreview.laba)}</span>
                    </div>
                    <div className="flex items-center justify-between text-xs text-slate-700">
                      <span>Saldo setelah</span>
                      <span className="font-medium text-slate-900 tabular">{rupiah(pulsaPreview.saldoAfter)}</span>
                    </div>
                  </>
                )}
              </div>
            )}
            {pulsaTooLow && <Notice kind="error">Saldo pulsa tidak cukup untuk harga jual ini.</Notice>}

            {result && <Notice kind={result.ok ? 'ok' : 'error'}>{result.text}</Notice>}

            <button type="submit" disabled={pending || !canSubmit} className={`${btnPrimary} w-full`}>
              {pending ? <Loader2 className="w-4 h-4 animate-spin" aria-hidden /> : result?.ok ? <CheckCircle2 className="w-4 h-4" aria-hidden /> : <ReceiptText className="w-4 h-4" aria-hidden />}
              {pending ? 'Menyimpan...' : 'Simpan transaksi'}
            </button>
          </div>
        </>
      )}
    </form>
  );
}
