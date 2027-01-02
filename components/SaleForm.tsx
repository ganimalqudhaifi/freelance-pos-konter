'use client';

import { useEffect, useMemo, useRef, useState, useTransition } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Search, ReceiptText, Loader2, CheckCircle2, Package, Smartphone } from 'lucide-react';
import { createSaleAction } from '@/lib/actions';
import { qtyInput, priceInput, qtyOk, priceOk, parseRupiah, pulsaSale, pulsaAutofillModal, parseSaleDate } from '@/lib/pos-rules';
import { Field, inputCls, btnPrimary, Notice } from './Modal';

type Product = { id: number; name: string; category: string; sell_price: number; stock: number };
export type PulsaSaleInfo = { saldo: number; labaPercent: number };
type Mode = 'barang' | 'pulsa';

const rupiah = (n: number) => 'Rp ' + Math.round(n).toLocaleString('id-ID');
const fmtPercent = (n: number) => `${n.toLocaleString('id-ID', { maximumFractionDigits: 2 })}%`;

const fmtDate = (day: string) => new Date(day + 'T12:00:00').toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' });

export default function SaleForm({ products, pulsa, saleIds, today }: { products: Product[]; pulsa: PulsaSaleInfo | null; saleIds?: number[]; today: string }) {
  const router = useRouter();
  const [mode, setMode] = useState<Mode>('barang');
  const [query, setQuery] = useState('');
  const [productId, setProductId] = useState<number | null>(null);
  const [qty, setQty] = useState('1');
  const [drafts, setDrafts] = useState<Record<Mode, { price: string; modal: string; note: string }>>({
    barang: { price: '', modal: '', note: '' }, pulsa: { price: '', modal: '', note: '' },
  });
  const [modalTouched, setModalTouched] = useState(false);
  const price = drafts[mode].price;
  const modal = drafts.pulsa.modal;
  const note = drafts[mode].note;
  const setPrice = (v: string) => setDrafts((d) => {
    if (mode === 'pulsa' && pulsa && !modalTouched) {
      const n = parseRupiah(v) ?? 0;
      const auto = n > 0 ? priceInput(String(pulsaAutofillModal(n, pulsa.labaPercent))) : '';
      return { ...d, pulsa: { ...d.pulsa, price: v, modal: auto } };
    }
    return { ...d, [mode]: { ...d[mode], price: v } };
  });
  const setModal = (v: string) => { setModalTouched(true); setDrafts((d) => ({ ...d, pulsa: { ...d.pulsa, modal: priceInput(v) } })); };
  const setNote = (v: string) => setDrafts((d) => ({ ...d, [mode]: { ...d[mode], note: v } }));
  const clearDraft = (m: Mode) => { setDrafts((d) => ({ ...d, [m]: { price: '', modal: '', note: '' } })); if (m === 'pulsa') setModalTouched(false); };
  const [saleDate, setSaleDate] = useState(today);
  const [result, setResult] = useState<{ ok: boolean; text: string } | null>(null);
  const [highlight, setHighlight] = useState(0);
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
  const keyboardNav = useRef(false);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return products;
    return products.filter((p) => p.name.toLowerCase().includes(q) || p.category.toLowerCase().includes(q));
  }, [products, query]);

  useEffect(() => {
    if (!keyboardNav.current) return;
    keyboardNav.current = false;
    const p = filtered[highlight];
    if (!p) return;
    document.getElementById(`sale-opt-${p.id}`)?.scrollIntoView({ block: 'nearest' });
  }, [highlight, filtered]);

  const selected = productId ? products.find((p) => p.id === productId) ?? null : null;
  const qtyNum = Number(qty) || 0;
  const priceNum = parseRupiah(price) ?? 0;
  const modalNum = parseRupiah(modal) ?? 0;
  const pulsaFieldsOk = priceOk(price) && priceOk(modal) && priceNum > 0;
  const pulsaUnderModal = mode === 'pulsa' && pulsaFieldsOk && priceNum < modalNum;
  const pulsaPreview = mode === 'pulsa' && pulsa && pulsaFieldsOk
    ? pulsaSale(pulsa.saldo, priceNum, modalNum)
    : null;
  const pulsaTooLow = mode === 'pulsa' && !!pulsa && pulsaFieldsOk && !pulsaUnderModal && pulsaPreview === null;
  const dateOk = parseSaleDate(saleDate, today) !== null;
  const canSubmit = dateOk && (mode === 'barang'
    ? !!productId && qtyOk(qty, selected ? selected.stock : undefined) && priceOk(price)
    : pulsaFieldsOk && !pulsaUnderModal && !pulsaTooLow);

  const switchMode = (next: Mode) => {
    if (next === mode) return;
    setMode(next); setProductId(null); setQuery(''); setQty('1'); setResult(null); setHighlight(0); setModalTouched(false);
  };

  const pick = (p: Product) => {
    setProductId(p.id);
    setDrafts((d) => ({ ...d, barang: { ...d.barang, price: priceInput(String(p.sell_price)) } }));
    setQty('1');
    setResult(null);
  };

  const moveHighlight = (dir: 1 | -1) => {
    if (!filtered.length) return;
    let i = Math.min(highlight, filtered.length - 1);
    for (let step = 0; step < filtered.length; step++) {
      i = (i + dir + filtered.length) % filtered.length;
      if (filtered[i].stock > 0) break;
    }
    keyboardNav.current = true;
    setHighlight(i);
  };

  const onSearchKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      moveHighlight(e.key === 'ArrowDown' ? 1 : -1);
      return;
    }
    if (e.key !== 'Enter' || productId) return; // Enter submits only once a product is chosen.
    e.preventDefault();
    const hl = filtered[highlight];
    const target = hl && hl.stock > 0 ? hl : filtered.find((p) => p.stock > 0);
    if (target) pick(target);
    else setResult({ ok: false, text: filtered.length === 0 ? 'Barang tidak ditemukan.' : 'Semua barang yang cocok sedang habis stoknya.' });
  };

  const onSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!canSubmit) {
      setResult({
        ok: false,
        text: !dateOk
          ? 'Tanggal transaksi tidak valid atau berada di masa depan.'
          : mode === 'pulsa'
            ? pulsaUnderModal
              ? 'Harga jual tidak boleh lebih kecil dari harga modal.'
              : 'Harga jual dan modal pulsa harus rupiah bulat, harga jual lebih dari 0.'
            : !productId
              ? 'Pilih barang dulu.'
              : 'Jumlah harus minimal 1 dan harga jual tidak boleh kosong.',
      });
      return;
    }
    const fd = new FormData(e.currentTarget);
    const submittedMode = mode;
    startTransition(async () => {
      const res = await createSaleAction(fd);
      if (res.ok) {
        setResult({ ok: true, text: res.message || 'Transaksi tersimpan.' });
        setProductId(null); setQuery(''); setQty('1'); clearDraft(submittedMode); setSaleDate(today); setHighlight(0);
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
                id="sale-search" type="search" value={query}
                role="combobox" aria-expanded="true" aria-controls="sale-product-list" aria-autocomplete="list"
                aria-activedescendant={filtered[highlight] ? `sale-opt-${filtered[highlight].id}` : undefined}
                onChange={(e) => { setQuery(e.target.value); setHighlight(0); }}
                onKeyDown={onSearchKeyDown}
                placeholder="Cari nama barang atau kategori..."
                className={`${inputCls} pl-10`}
              />
            </div>
            <p className={`${selected ? 'hidden lg:block' : ''} mt-1.5 text-xs text-slate-600`}>
              Menampilkan {filtered.length} dari {products.length} barang{query.trim() ? ` untuk "${query.trim()}"` : ''}.
            </p>
            <div
              ref={listRef} id="sale-product-list" role="listbox" aria-label="Daftar barang"
              className={`${selected ? 'hidden lg:block' : ''} mt-2 h-64 overflow-y-auto rounded-lg border border-slate-200 divide-y divide-slate-100 bg-white`}
            >
              {filtered.length === 0 ? (
                <p className="p-4 text-sm text-slate-500 text-center">Barang tidak ditemukan.</p>
              ) : filtered.map((p, i) => {
                const active = p.id === productId;
                const hl = i === highlight;
                const out = p.stock <= 0;
                return (
                  <div
                    key={p.id} id={`sale-opt-${p.id}`} role="option"
                    aria-selected={active} aria-disabled={out || undefined}
                    onMouseDown={(e) => e.preventDefault()}
                    onMouseEnter={() => { if (!out) setHighlight(i); }}
                    onClick={() => { if (!out) pick(p); }}
                    className={`h-16 px-3 flex items-center justify-between gap-3 transition-colors cursor-pointer ${
                      active ? 'bg-red-50 ring-1 ring-inset ring-red-400' : hl ? 'bg-slate-100' : 'hover:bg-slate-50'
                    } ${out ? 'opacity-50 cursor-not-allowed' : ''}`}
                  >
                    <span className="min-w-0">
                      <span className="block text-sm font-medium text-slate-900 truncate" title={p.name}>{p.name}</span>
                      <span className="block text-xs text-slate-500">{p.category}</span>
                    </span>
                    <span className="text-right shrink-0">
                      <span className="block text-sm font-medium text-slate-900 tabular">{rupiah(p.sell_price)}</span>
                      <span className={`block text-xs tabular ${out ? 'text-red-600 font-medium' : 'text-slate-500'}`}>{out ? 'Habis' : `Stok ${p.stock}`}</span>
                    </span>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="lg:col-span-2 flex flex-col gap-4">
            <input type="hidden" name="product_id" value={productId ?? ''} />
            <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs uppercase tracking-wide text-slate-500">Barang dipilih</p>
                {selected && (
                  <button
                    type="button" onClick={() => { setProductId(null); setResult(null); }}
                    className="lg:hidden inline-flex items-center h-11 px-2 -my-3 rounded-md text-xs font-medium text-red-700 hover:bg-red-50 cursor-pointer"
                  >
                    Ganti barang
                  </button>
                )}
              </div>
              <p className="text-sm font-medium text-slate-900 mt-0.5 min-h-5 truncate" title={selected?.name}>{selected ? selected.name : 'Belum ada'}</p>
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
                  placeholder={selected ? priceInput(String(selected.sell_price)) : '0'}
                  className={inputCls}
                />
              </Field>
            </div>
            {selected && price !== '' && !priceOk(price) && (
              <p role="alert" className="-mt-2 text-xs text-red-700">Harga harus angka bulat, contoh 10.000. Titik ribuan terisi otomatis.</p>
            )}
            {selected && qtyOk(qty) && qtyNum > selected.stock && (
              <Notice kind="error">Jumlah melebihi stok ({selected.stock}).</Notice>
            )}

            <Field label="Catatan transaksi (opsional)">
              <textarea
                name="note" rows={2} maxLength={300} value={note} onChange={(e) => setNote(e.target.value)}
                placeholder="Contoh: pelanggan langganan, nomor HP, dll."
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 placeholder:text-slate-500 focus:border-red-500 focus:ring-2 focus:ring-red-500/20 outline-none transition resize-none"
              />
            </Field>

            {selected && (
              <div className="flex items-center justify-between rounded-lg bg-slate-50 border border-slate-200 px-3 py-2.5">
                <span className="text-sm text-slate-600">Total</span>
                <span className="text-lg font-semibold text-slate-900 tabular">{rupiah(priceNum * qtyNum)}</span>
              </div>
            )}

            {result && <Notice kind={result.ok ? 'ok' : 'error'}>{result.text}</Notice>}

            <div className="sticky bottom-0 z-10 bg-white pt-2 pb-1 lg:static lg:p-0">
              <button type="submit" disabled={pending || !canSubmit} className={`${btnPrimary} w-full`}>
                {pending ? <Loader2 className="w-4 h-4 animate-spin" aria-hidden /> : result?.ok ? <CheckCircle2 className="w-4 h-4" aria-hidden /> : <ReceiptText className="w-4 h-4" aria-hidden />}
                {pending ? 'Menyimpan...' : 'Simpan transaksi'}
              </button>
            </div>
          </div>
        </>
      ) : (
        <>
          <div className="lg:col-span-3">
            <div className="rounded-lg border border-sky-200 bg-sky-50/60 p-4">
              <p className="text-sm font-medium text-slate-900">Isi pulsa / kuota</p>
              <p className="mt-1 text-xs text-slate-600">
                Masukkan harga jual dan harga modal. Saldo pulsa berkurang sebesar harga modal, laba dari selisihnya.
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
                    <dt className="text-xs font-medium uppercase tracking-wide text-slate-600">Saldo pulsa</dt>
                    <dd className="text-sm font-medium text-slate-900 tabular">{rupiah(pulsa.saldo)}</dd>
                  </div>
                  <div>
                    <dt className="text-xs font-medium uppercase tracking-wide text-slate-600">Autofill modal</dt>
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
                placeholder="Contoh: 505.000"
                className={inputCls}
              />
            </Field>
            {price !== '' && !priceOk(price) && (
              <p role="alert" className="-mt-2 text-xs text-red-700">Harga harus angka bulat, contoh 505.000.</p>
            )}
            <Field label="Harga modal / potongan saldo (Rp)" hint={pulsa ? 'Terisi otomatis dari persen laba, bisa diubah.' : 'Nilai pulsa yang dipotong dari saldo.'}>
              <input
                name="unit_cost" type="text" inputMode="numeric"
                value={modal} onChange={(e) => setModal(e.target.value)}
                placeholder="Contoh: 500.000"
                className={inputCls}
              />
            </Field>
            {modal !== '' && !priceOk(modal) && (
              <p role="alert" className="-mt-2 text-xs text-red-700">Harga modal harus angka bulat, contoh 500.000.</p>
            )}

            <Field label="Catatan transaksi (opsional)">
              <textarea
                name="note" rows={2} maxLength={300} value={note} onChange={(e) => setNote(e.target.value)}
                placeholder="Contoh: nomor HP pelanggan, operator, dll."
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 placeholder:text-slate-500 focus:border-red-500 focus:ring-2 focus:ring-red-500/20 outline-none transition resize-none"
              />
            </Field>

            {pulsaFieldsOk && (
              <div className="rounded-lg bg-slate-50 border border-slate-200 px-3 py-2.5 space-y-1.5">
                <div className="flex items-center justify-between text-sm">
                  <span className="text-slate-600">Total</span>
                  <span className="font-semibold text-slate-900 tabular">{rupiah(priceNum)}</span>
                </div>
                {pulsa && pulsaPreview && (
                  <>
                    <div className="flex items-center justify-between text-xs text-slate-700">
                      <span>Laba</span>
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
            {pulsaUnderModal && <Notice kind="error">Harga jual tidak boleh lebih kecil dari harga modal.</Notice>}
            {pulsaTooLow && <Notice kind="error">Saldo pulsa tidak cukup untuk harga modal ini.</Notice>}

            {result && <Notice kind={result.ok ? 'ok' : 'error'}>{result.text}</Notice>}

            <div className="sticky bottom-0 z-10 bg-white pt-2 pb-1 lg:static lg:p-0">
              <button type="submit" disabled={pending || !canSubmit} className={`${btnPrimary} w-full`}>
                {pending ? <Loader2 className="w-4 h-4 animate-spin" aria-hidden /> : result?.ok ? <CheckCircle2 className="w-4 h-4" aria-hidden /> : <ReceiptText className="w-4 h-4" aria-hidden />}
                {pending ? 'Menyimpan...' : 'Simpan transaksi'}
              </button>
            </div>
          </div>
        </>
      )}
    </form>
  );
}
