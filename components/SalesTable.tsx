'use client';

import { useEffect, useMemo, useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { Pencil, Trash2, Loader2, ShieldOff, ReceiptText, Flag, Check, X, ArrowUpDown, ArrowUp, ArrowDown, RotateCcw } from 'lucide-react';
import { updateSaleAction, deleteSaleAction, requestSaleCorrectionAction, approveSaleCorrectionAction, rejectSaleCorrectionAction, restoreSaleAction } from '@/lib/actions';
import { qtyInput, priceInput, qtyOk, priceOk, parseRupiah, parseSaleDate, sortSales, nextSort, type SaleSortKey, type SortState } from '@/lib/pos-rules';
import Modal, { Field, inputCls, btnPrimary, btnSecondary, btnDanger, Notice } from './Modal';
import { EmptyState, Badge } from './ui';

export type SaleRow = {
  id: number;
  product_id: number | null;
  product_name: string;
  qty: number;
  unit_cost: number;
  unit_price: number;
  total: number;
  note: string;
  created_by_name: string;
  created_at: string;
  edited_by_name: string | null;
  edited_at: string | null;
  correction_note: string | null;
  correction_qty: number | null;
  correction_unit_price: number | null;
  correction_sale_date: string | null;
  correction_new_note: string | null;
  correction_requested_by_name: string | null;
  correction_requested_at: string | null;
  is_pulsa: boolean;
  pulsa_saldo_used: number | null;
};

const rupiah = (n: number) => 'Rp ' + Math.round(n).toLocaleString('id-ID');
const fmtTime = (iso: string) => new Date(iso).toLocaleString('id-ID', { timeZone: 'Asia/Jakarta', day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' });
const jakartaDay = (iso: string) => new Date(iso).toLocaleDateString('en-CA', { timeZone: 'Asia/Jakarta' });
const correctionChanges = (s: SaleRow) => {
  const out: string[] = [];
  if (s.correction_qty !== null && s.correction_qty !== s.qty) out.push(`Qty ${s.qty} -> ${s.correction_qty}`);
  if (s.correction_unit_price !== null && Number(s.correction_unit_price) !== Number(s.unit_price)) {
    out.push(`Harga ${rupiah(Number(s.unit_price))} -> ${rupiah(Number(s.correction_unit_price))}`);
  }
  const oldDate = jakartaDay(s.created_at);
  if (s.correction_sale_date && s.correction_sale_date !== oldDate) out.push(`Tanggal ${oldDate} -> ${s.correction_sale_date}`);
  if (s.correction_new_note !== null && s.correction_new_note !== s.note) out.push(`Catatan: ${s.correction_new_note || '(kosong)'}`);
  return out;
};

function SortTh({
  label, sortKey, sort, onSort, right,
}: {
  label: string; sortKey: SaleSortKey; sort: SortState<SaleSortKey>; onSort: (k: SaleSortKey) => void; right?: boolean;
}) {
  const active = sort.key === sortKey;
  const Icon = !active ? ArrowUpDown : sort.dir === 'asc' ? ArrowUp : ArrowDown;
  return (
    <th
      scope="col"
      aria-sort={active ? (sort.dir === 'asc' ? 'ascending' : 'descending') : 'none'}
      className={`px-1.5 py-0 font-medium ${right ? 'text-right' : 'text-left'}`}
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

export default function SalesTable({
  sales, canEdit, isOwner, currentUserName, caption, today,
}: {
  sales: SaleRow[]; canEdit: boolean; isOwner: boolean; currentUserName: string; caption?: string; today: string;
}) {
  const router = useRouter();
  const [sort, setSort] = useState<SortState<SaleSortKey>>({ key: null, dir: 'asc' });
  const sorted = useMemo(() => sortSales(sales, sort), [sales, sort]);
  const canEditSale = (s: SaleRow) => s.product_id != null && !s.is_pulsa;
  const lockTitle = (s: SaleRow) => s.is_pulsa
    ? 'Transaksi pulsa tidak bisa diedit; hapus untuk membatalkan'
    : 'Barang sudah dihapus, transaksi tidak bisa diubah';
  const [editing, setEditing] = useState<SaleRow | null>(null);
  const [deleting, setDeleting] = useState<SaleRow | null>(null);
  const [qty, setQty] = useState('1');
  const [price, setPrice] = useState('0');
  const [note, setNote] = useState('');
  const [saleDate, setSaleDate] = useState(today);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [requesting, setRequesting] = useState<SaleRow | null>(null);
  const [corrQty, setCorrQty] = useState('1');
  const [corrPrice, setCorrPrice] = useState('0');
  const [corrDate, setCorrDate] = useState(today);
  const [corrNewNote, setCorrNewNote] = useState('');
  const [corrReason, setCorrReason] = useState('');
  const [corrMsg, setCorrMsg] = useState<string | null>(null);
  const [rowErr, setRowErr] = useState<{ id: number; text: string } | null>(null);
  const [rowPending, setRowPending] = useState<{ id: number; kind: 'approve' | 'reject' } | null>(null);
  const [flash, setFlash] = useState<{ ok: boolean; text: string } | null>(null);
  const [undoSale, setUndoSale] = useState<SaleRow | null>(null);
  const [pending, startTransition] = useTransition();

  useEffect(() => {
    if (!undoSale) return;
    const t = window.setTimeout(() => setUndoSale(null), 60000);
    return () => window.clearTimeout(t);
  }, [undoSale]);

  const qtyNum = Number(qty) || 0;
  const priceNum = parseRupiah(price) ?? 0;
  const dateOk = parseSaleDate(saleDate, today) !== null;
  const editOk = qtyOk(qty) && priceOk(price) && dateOk;
  const corrQtyNum = Number(corrQty) || 0;
  const corrPriceNum = parseRupiah(corrPrice) ?? 0;
  const corrOk = qtyOk(corrQty) && priceOk(corrPrice) && parseSaleDate(corrDate, today) !== null;

  const openEdit = (s: SaleRow) => {
    setEditing(s); setQty(String(s.qty)); setPrice(priceInput(String(s.unit_price))); setNote(s.note); setSaleDate(jakartaDay(s.created_at)); setMsg(null);
  };

  const saveEdit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing || !editOk) return;
    const fd = new FormData();
    fd.set('id', String(editing.id));
    fd.set('qty', String(qtyNum));
    fd.set('unit_price', String(priceNum));
    fd.set('note', note);
    fd.set('sale_date', saleDate);
    startTransition(async () => {
      const res = await updateSaleAction(fd);
      if (res.ok) { setEditing(null); setFlash({ ok: true, text: res.message || `Transaksi #${editing.id} diperbarui.` }); router.refresh(); }
      else setMsg({ ok: false, text: res.error });
    });
  };

  const confirmDelete = () => {
    if (!deleting) return;
    const snapshot = deleting;
    setMsg(null);
    startTransition(async () => {
      const res = await deleteSaleAction(snapshot.id);
      if (res.ok) {
        setDeleting(null);
        setUndoSale(snapshot);
        setFlash({ ok: true, text: res.message || `Transaksi #${snapshot.id} dihapus.` });
        router.refresh();
      } else setMsg({ ok: false, text: res.error });
    });
  };

  const undoDelete = () => {
    if (!undoSale) return;
    const s = undoSale;
    startTransition(async () => {
      const res = await restoreSaleAction({
        product_id: s.product_id != null ? Number(s.product_id) : null,
        product_name: s.product_name,
        qty: Number(s.qty),
        unit_cost: Number(s.unit_cost),
        unit_price: Number(s.unit_price),
        total: Number(s.total),
        note: s.note,
        created_by_name: s.created_by_name,
        created_at: s.created_at,
        is_pulsa: s.is_pulsa,
        pulsa_saldo_used: s.pulsa_saldo_used != null ? Number(s.pulsa_saldo_used) : null,
      });
      if (res.ok) {
        setUndoSale(null);
        setFlash({ ok: true, text: res.message || 'Transaksi dipulihkan.' });
        router.refresh();
      } else {
        setFlash({ ok: false, text: res.error });
      }
    });
  };

  const openRequest = (s: SaleRow) => {
    setRequesting(s);
    setCorrQty(String(s.qty)); setCorrPrice(priceInput(String(s.unit_price))); setCorrDate(jakartaDay(s.created_at));
    setCorrNewNote(s.note); setCorrReason(''); setCorrMsg(null); setRowErr(null);
  };

  const submitRequest = (e: React.FormEvent) => {
    e.preventDefault();
    if (!requesting || !corrOk) return;
    const fd = new FormData();
    fd.set('id', String(requesting.id));
    fd.set('qty', String(corrQtyNum));
    fd.set('unit_price', String(corrPriceNum));
    fd.set('sale_date', corrDate);
    fd.set('note', corrNewNote);
    fd.set('reason', corrReason);
    startTransition(async () => {
      const res = await requestSaleCorrectionAction(fd);
      if (res.ok) { setRequesting(null); setFlash({ ok: true, text: res.message || 'Permintaan koreksi dikirim.' }); router.refresh(); }
      else setCorrMsg(res.error);
    });
  };

  const approveCorrection = (s: SaleRow) => {
    setRowErr(null);
    setRowPending({ id: s.id, kind: 'approve' });
    startTransition(async () => {
      const res = await approveSaleCorrectionAction(s.id);
      setRowPending(null);
      if (res.ok) { setFlash({ ok: true, text: res.message || `Koreksi transaksi #${s.id} disetujui.` }); router.refresh(); }
      else setRowErr({ id: s.id, text: res.error });
    });
  };

  const rejectCorrection = (s: SaleRow) => {
    setRowErr(null);
    setRowPending({ id: s.id, kind: 'reject' });
    startTransition(async () => {
      const res = await rejectSaleCorrectionAction(s.id);
      setRowPending(null);
      if (res.ok) { setFlash({ ok: true, text: res.message || `Permintaan koreksi transaksi #${s.id} ditolak.` }); router.refresh(); }
      else setRowErr({ id: s.id, text: res.error });
    });
  };

  const flashBar = flash ? (
    <div className="mb-3 flex flex-wrap items-center gap-2">
      <div className="flex-1 min-w-[220px]"><Notice kind={flash.ok ? 'ok' : 'error'}>{flash.text}</Notice></div>
      {undoSale && (
        <button
          type="button" onClick={undoDelete} disabled={pending}
          className="inline-flex items-center gap-1.5 h-11 px-3 rounded-lg border border-slate-300 bg-white text-sm font-medium text-slate-800 hover:bg-slate-50 cursor-pointer transition-colors disabled:opacity-50"
        >
          {pending ? <Loader2 className="w-4 h-4 animate-spin" aria-hidden /> : <RotateCcw className="w-4 h-4" aria-hidden />} Urungkan hapus
        </button>
      )}
    </div>
  ) : null;

  if (sales.length === 0) {
    return (
      <>
        {flashBar}
        <EmptyState icon={<ReceiptText className="w-6 h-6" aria-hidden />} title="Belum ada transaksi" text={caption || 'Transaksi yang dicatat akan tampil di sini.'} />
      </>
    );
  }

  return (
    <>
      {flashBar}
      <div className="hidden xl:block overflow-x-auto">
        <table className="w-full text-sm min-w-[880px]">
          <thead>
            <tr className="text-left text-xs uppercase tracking-wide text-slate-500 border-b border-slate-200 bg-slate-50/70">
              <th scope="col" className="px-1.5 py-3 font-medium">#</th>
              <SortTh label="Waktu" sortKey="created_at" sort={sort} onSort={(k) => setSort((s) => nextSort(s, k))} />
              <SortTh label="Barang" sortKey="product_name" sort={sort} onSort={(k) => setSort((s) => nextSort(s, k))} />
              <SortTh label="Qty" sortKey="qty" sort={sort} onSort={(k) => setSort((s) => nextSort(s, k))} right />
              <SortTh label="Harga" sortKey="unit_price" sort={sort} onSort={(k) => setSort((s) => nextSort(s, k))} right />
              <SortTh label="Total" sortKey="total" sort={sort} onSort={(k) => setSort((s) => nextSort(s, k))} right />
              {isOwner && <SortTh label="Laba" sortKey="profit" sort={sort} onSort={(k) => setSort((s) => nextSort(s, k))} right />}
              <th scope="col" className="px-1.5 py-3 font-medium">Petugas</th>
              <th scope="col" className="px-1.5 py-3 font-medium">Catatan</th>
              <th scope="col" className="px-1.5 py-3 font-medium text-right">Aksi</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {sorted.map((s) => (
              <tr key={s.id} className="hover:bg-slate-50 transition-colors align-top">
                <td className="px-1.5 py-3 text-slate-500 tabular">{s.id}</td>
                <td className="px-1.5 py-3 text-slate-600 whitespace-nowrap tabular">
                  {fmtTime(s.created_at)}
                  {s.edited_at && <span className="block text-xs text-amber-700 mt-0.5">diedit {s.edited_by_name}</span>}
                </td>
                <td className="px-1.5 py-3 min-w-[110px]">
                  <p className="text-slate-900 font-medium flex flex-wrap items-center gap-1.5">
                    {s.product_name}
                    {s.is_pulsa && <Badge tone="sky">Pulsa</Badge>}
                  </p>
                  {s.correction_requested_at && (
                    <div className="mt-1.5 rounded-lg bg-amber-50 border border-amber-200 px-2.5 py-2 text-xs text-amber-800">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <Badge tone="amber">Minta koreksi</Badge>
                        <span className="text-amber-700">{s.correction_requested_by_name}</span>
                      </div>
                      {correctionChanges(s).length > 0 && (
                        <ul className="mt-1 space-y-0.5">
                          {correctionChanges(s).map((c) => <li key={c}>{c}</li>)}
                        </ul>
                      )}
                      {s.correction_note && <p className="mt-1 break-words">Alasan: {s.correction_note}</p>}
                      {isOwner && (
                        <div className="mt-1.5 flex flex-wrap gap-1.5">
                          {s.correction_qty !== null && (
                            <button
                              type="button" onClick={() => approveCorrection(s)} disabled={pending}
                              aria-label={`Setujui koreksi transaksi #${s.id}`}
                              className="inline-flex items-center gap-1 h-11 px-3 rounded-md bg-white border border-amber-200 text-xs font-medium text-emerald-700 hover:bg-emerald-50 cursor-pointer transition-colors disabled:opacity-50"
                            >
                              {rowPending?.id === s.id && rowPending.kind === 'approve' ? <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden /> : <Check className="w-3.5 h-3.5" aria-hidden />} Setujui
                            </button>
                          )}
                          <button
                            type="button" onClick={() => rejectCorrection(s)} disabled={pending}
                            aria-label={`Tolak koreksi transaksi #${s.id}`}
                            className="inline-flex items-center gap-1 h-11 px-3 rounded-md bg-white border border-amber-200 text-xs font-medium text-red-700 hover:bg-red-50 cursor-pointer transition-colors disabled:opacity-50"
                          >
                            {rowPending?.id === s.id && rowPending.kind === 'reject' ? <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden /> : <X className="w-3.5 h-3.5" aria-hidden />} Tolak
                          </button>
                        </div>
                      )}
                      {rowErr?.id === s.id && <p role="alert" className="mt-1.5 text-xs font-medium text-red-700">{rowErr.text}</p>}
                    </div>
                  )}
                </td>
                <td className="px-1.5 py-3 text-right tabular text-slate-700 whitespace-nowrap">{s.qty}</td>
                <td className="px-1.5 py-3 text-right tabular text-slate-700 whitespace-nowrap">{rupiah(s.unit_price)}</td>
                <td className="px-1.5 py-3 text-right tabular font-medium text-slate-900 whitespace-nowrap">{rupiah(s.total)}</td>
                {isOwner && <td className="px-1.5 py-3 text-right tabular text-emerald-700 font-medium whitespace-nowrap">{rupiah((s.unit_price - s.unit_cost) * s.qty)}</td>}
                <td className="px-1.5 py-3 text-slate-600">{s.created_by_name}</td>
                <td className="px-1.5 py-3 text-slate-600 max-w-[140px] truncate" title={s.note}>{s.note || '-'}</td>
                <td className="px-1.5 py-3">
                  <div className="flex items-center justify-end gap-1">
                    {isOwner ? (
                      <>
                        {canEdit && canEditSale(s) ? (
                          <button
                            type="button" onClick={() => openEdit(s)} aria-label={`Edit transaksi #${s.id}`} title="Edit"
                            className="inline-flex items-center gap-1.5 h-11 px-2.5 rounded-lg text-xs font-medium text-slate-600 hover:bg-slate-100 hover:text-slate-900 cursor-pointer transition-colors"
                          >
                            <Pencil className="w-4 h-4" aria-hidden /> Edit
                          </button>
                        ) : (
                          <span title={canEditSale(s) ? 'Edit dinonaktifkan owner' : lockTitle(s)} aria-label={canEditSale(s) ? 'Edit dinonaktifkan owner' : lockTitle(s)} role="img" className="w-11 h-11 grid place-items-center text-slate-400"><ShieldOff className="w-4 h-4" aria-hidden /></span>
                        )}
                        <button
                          type="button" onClick={() => { setDeleting(s); setMsg(null); }} aria-label={`Hapus transaksi #${s.id}`} title="Hapus"
                          className="inline-flex items-center gap-1.5 h-11 px-2.5 rounded-lg text-xs font-medium text-red-600 hover:bg-red-50 cursor-pointer transition-colors"
                        >
                          <Trash2 className="w-4 h-4" aria-hidden /> Hapus
                        </button>
                      </>
                    ) : canEdit && canEditSale(s) ? (
                      <button
                        type="button" onClick={() => openEdit(s)} aria-label={`Edit transaksi #${s.id}`} title="Edit"
                        className="inline-flex items-center gap-1.5 h-11 px-2.5 rounded-lg text-xs font-medium text-slate-600 hover:bg-slate-100 hover:text-slate-900 cursor-pointer transition-colors"
                      >
                        <Pencil className="w-4 h-4" aria-hidden /> Edit
                      </button>
                    ) : canEdit ? (
                      <span title={lockTitle(s)} aria-label={lockTitle(s)} role="img" className="w-11 h-11 grid place-items-center text-slate-400"><ShieldOff className="w-4 h-4" aria-hidden /></span>
                    ) : s.correction_requested_at ? (
                      <span title="Menunggu persetujuan owner" className="inline-flex items-center gap-1.5 h-11 px-2 text-xs font-medium text-amber-700 whitespace-nowrap"><Flag className="w-4 h-4" aria-hidden /> Menunggu</span>
                    ) : !canEditSale(s) ? (
                      <span title={lockTitle(s)} aria-label={lockTitle(s)} role="img" className="w-11 h-11 grid place-items-center text-slate-400"><ShieldOff className="w-4 h-4" aria-hidden /></span>
                    ) : (
                      <button
                        type="button" onClick={() => openRequest(s)} aria-label={`Minta koreksi transaksi #${s.id}`} title="Minta koreksi"
                        className="inline-flex items-center gap-1.5 h-11 px-2.5 rounded-lg text-xs font-medium text-amber-700 hover:bg-amber-50 cursor-pointer transition-colors"
                      >
                        <Flag className="w-4 h-4" aria-hidden /> Minta koreksi
                      </button>
                    )}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="xl:hidden flex items-center gap-2 px-4 sm:px-5 py-3 border-b border-slate-100">
        <select
          value={sort.key ?? ''}
          onChange={(e) => {
            const k = e.target.value as SaleSortKey | '';
            setSort((s) => (k === '' ? { key: null, dir: 'asc' } : nextSort(s, k)));
          }}
          aria-label="Urutkan transaksi" className={`${inputCls} flex-1`}
        >
          <option value="">Urutan terbaru</option>
          <option value="created_at">Waktu</option>
          <option value="product_name">Barang</option>
          <option value="qty">Qty</option>
          <option value="unit_price">Harga</option>
          <option value="total">Total</option>
          {isOwner && <option value="profit">Laba</option>}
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

      <ul className="xl:hidden divide-y divide-slate-100">
        {sorted.map((s) => (
          <li key={s.id} className="p-4">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="text-xs text-slate-500 tabular">#{s.id} &middot; {fmtTime(s.created_at)}</p>
                <p className="mt-1 text-sm font-medium text-slate-900 break-words">
                  {s.product_name} {s.is_pulsa && <Badge tone="sky">Pulsa</Badge>}
                </p>
                {s.edited_at && <p className="text-xs text-amber-700 mt-0.5">diedit {s.edited_by_name}</p>}
              </div>
              <p className="shrink-0 text-sm font-semibold text-slate-900 tabular">{rupiah(s.total)}</p>
            </div>
            {s.correction_requested_at && (
              <div className="mt-2.5 rounded-lg bg-amber-50 border border-amber-200 px-3 py-2 text-xs text-amber-800">
                <p className="font-medium">Minta koreksi &middot; {s.correction_requested_by_name}</p>
                {correctionChanges(s).length > 0 && (
                  <ul className="mt-1 space-y-0.5">
                    {correctionChanges(s).map((c) => <li key={c}>{c}</li>)}
                  </ul>
                )}
                {s.correction_note && <p className="mt-1 break-words">Alasan: {s.correction_note}</p>}
                {rowErr?.id === s.id && <p role="alert" className="mt-1.5 text-xs font-medium text-red-700">{rowErr.text}</p>}
              </div>
            )}
            <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-2">
              <div>
                <dt className="text-xs font-medium uppercase tracking-wide text-slate-500">Jumlah</dt>
                <dd className="text-sm text-slate-700 tabular">{s.qty}</dd>
              </div>
              <div>
                <dt className="text-xs font-medium uppercase tracking-wide text-slate-500">Harga</dt>
                <dd className="text-sm text-slate-700 tabular break-words">{rupiah(s.unit_price)}</dd>
              </div>
              <div>
                <dt className="text-xs font-medium uppercase tracking-wide text-slate-500">Petugas</dt>
                <dd className="text-sm text-slate-600 break-words">{s.created_by_name}</dd>
              </div>
              {isOwner && (
                <div>
                  <dt className="text-xs font-medium uppercase tracking-wide text-slate-500">Laba</dt>
                  <dd className="text-sm font-medium text-emerald-700 tabular break-words">{rupiah((s.unit_price - s.unit_cost) * s.qty)}</dd>
                </div>
              )}
              <div className="col-span-2">
                <dt className="text-xs font-medium uppercase tracking-wide text-slate-500">Catatan</dt>
                <dd className="text-sm text-slate-600 break-words">{s.note || '-'}</dd>
              </div>
            </dl>
            <div className="mt-3 pt-2 border-t border-slate-100 flex flex-wrap items-center justify-end gap-1">
              {isOwner ? (
                <>
                  {s.correction_requested_at && (
                    <>
                      {s.correction_qty !== null && (
                        <button
                          type="button" onClick={() => approveCorrection(s)} disabled={pending}
                          aria-label={`Setujui koreksi transaksi #${s.id}`}
                          className="inline-flex items-center gap-1.5 h-11 px-3 rounded-lg text-xs font-medium text-emerald-700 hover:bg-emerald-50 cursor-pointer transition-colors disabled:opacity-50"
                        >
                          {rowPending?.id === s.id && rowPending.kind === 'approve' ? <Loader2 className="w-4 h-4 animate-spin" aria-hidden /> : <Check className="w-4 h-4" aria-hidden />} Setujui
                        </button>
                      )}
                      <button
                        type="button" onClick={() => rejectCorrection(s)} disabled={pending}
                        aria-label={`Tolak koreksi transaksi #${s.id}`}
                        className="inline-flex items-center gap-1.5 h-11 px-3 rounded-lg text-xs font-medium text-red-700 hover:bg-red-50 cursor-pointer transition-colors disabled:opacity-50"
                      >
                        {rowPending?.id === s.id && rowPending.kind === 'reject' ? <Loader2 className="w-4 h-4 animate-spin" aria-hidden /> : <X className="w-4 h-4" aria-hidden />} Tolak
                      </button>
                    </>
                  )}
                  {canEdit && canEditSale(s) ? (
                    <button
                      type="button" onClick={() => openEdit(s)} aria-label={`Edit transaksi #${s.id}`}
                      className="inline-flex items-center gap-1.5 h-11 px-3 rounded-lg text-xs font-medium text-slate-600 hover:bg-slate-100 hover:text-slate-900 cursor-pointer transition-colors"
                    >
                      <Pencil className="w-4 h-4" aria-hidden /> Edit
                    </button>
                  ) : (
                    <span title={canEditSale(s) ? 'Edit dinonaktifkan owner' : lockTitle(s)} className="inline-flex items-center gap-1.5 h-11 px-3 text-xs font-medium text-slate-500">
                      <ShieldOff className="w-4 h-4" aria-hidden /> {s.is_pulsa ? 'Pulsa: hapus untuk koreksi' : 'Terkunci'}
                    </span>
                  )}
                  <button
                    type="button" onClick={() => { setDeleting(s); setMsg(null); }} aria-label={`Hapus transaksi #${s.id}`}
                    className="inline-flex items-center gap-1.5 h-11 px-3 rounded-lg text-xs font-medium text-red-600 hover:bg-red-50 cursor-pointer transition-colors"
                  >
                    <Trash2 className="w-4 h-4" aria-hidden /> Hapus
                  </button>
                </>
              ) : canEdit && canEditSale(s) ? (
                <button
                  type="button" onClick={() => openEdit(s)} aria-label={`Edit transaksi #${s.id}`}
                  className="inline-flex items-center gap-1.5 h-11 px-3 rounded-lg text-xs font-medium text-slate-600 hover:bg-slate-100 hover:text-slate-900 cursor-pointer transition-colors"
                >
                  <Pencil className="w-4 h-4" aria-hidden /> Edit
                </button>
              ) : canEdit ? (
                <span title={lockTitle(s)} className="inline-flex items-center gap-1.5 h-11 px-3 text-xs font-medium text-slate-500">
                      <ShieldOff className="w-4 h-4" aria-hidden /> {s.is_pulsa ? 'Pulsa: hapus untuk koreksi' : 'Terkunci'}
                </span>
              ) : s.correction_requested_at ? (
                <span title="Menunggu persetujuan owner" className="inline-flex items-center gap-1.5 h-11 px-3 text-xs font-medium text-amber-700">
                  <Flag className="w-4 h-4" aria-hidden /> Menunggu koreksi
                </span>
              ) : !canEditSale(s) ? (
                <span title={lockTitle(s)} className="inline-flex items-center gap-1.5 h-11 px-3 text-xs font-medium text-slate-500">
                  <ShieldOff className="w-4 h-4" aria-hidden /> {s.is_pulsa ? 'Pulsa: hapus untuk koreksi' : 'Terkunci'}
                </span>
              ) : (
                <button
                  type="button" onClick={() => openRequest(s)} aria-label={`Minta koreksi transaksi #${s.id}`}
                  className="inline-flex items-center gap-1.5 h-11 px-3 rounded-lg text-xs font-medium text-amber-700 hover:bg-amber-50 cursor-pointer transition-colors"
                >
                  <Flag className="w-4 h-4" aria-hidden /> Minta koreksi
                </button>
              )}
            </div>
          </li>
        ))}
      </ul>

      <Modal
        open={!!editing} onClose={() => setEditing(null)}
        title={editing ? `Edit transaksi #${editing.id}` : 'Edit transaksi'}
        subtitle={editing ? `${editing.product_name} - dicatat ${editing.created_by_name}` : undefined}
      >
        {editing && (
          <form onSubmit={saveEdit} noValidate className="space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <Field label="Jumlah">
                <input type="text" inputMode="numeric" value={qty} onChange={(e) => setQty(qtyInput(e.target.value))} className={inputCls} />
              </Field>
              <Field label="Harga jual / unit">
                <input type="text" inputMode="numeric" value={price} onChange={(e) => setPrice(priceInput(e.target.value))} className={inputCls} />
              </Field>
            </div>
            <Field label="Tanggal transaksi">
              <input
                type="date" value={saleDate} max={today} required
                onChange={(e) => setSaleDate(e.target.value)}
                className={inputCls}
              />
            </Field>
            <Field label="Catatan transaksi">
              <textarea rows={3} maxLength={300} value={note} onChange={(e) => setNote(e.target.value)} className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 focus:border-red-500 focus:ring-2 focus:ring-red-500/20 outline-none transition resize-none" />
            </Field>
            <div className="flex items-center justify-between rounded-lg bg-slate-50 border border-slate-200 px-3 py-2.5">
              <span className="text-sm text-slate-600">Total baru</span>
              <span className="text-lg font-semibold text-slate-900 tabular">{rupiah(priceNum * qtyNum)}</span>
            </div>
            <p className="text-xs text-slate-500">{editing.product_id ? 'Stok barang menyesuaikan otomatis.' : 'Barang sudah dihapus, stok tidak berubah.'} Perubahan tercatat atas nama {currentUserName}.</p>
            {msg && <Notice kind={msg.ok ? 'ok' : 'error'}>{msg.text}</Notice>}
            <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2">
              <button type="button" onClick={() => setEditing(null)} className={btnSecondary}>Batal</button>
              <button type="submit" disabled={pending || !editOk} className={btnPrimary}>
                {pending && <Loader2 className="w-4 h-4 animate-spin" aria-hidden />} Simpan perubahan
              </button>
            </div>
          </form>
        )}
      </Modal>

      <Modal
        open={!!deleting} onClose={() => setDeleting(null)}
        title={deleting ? `Hapus transaksi #${deleting.id}?` : 'Hapus transaksi?'}
        subtitle={deleting?.is_pulsa ? 'Transaksi dihapus permanen dan saldo pulsa dikembalikan.' : 'Transaksi dihapus permanen dan stok barang dikembalikan.'}
      >
        {deleting && (
          <div className="space-y-4">
            <p className="text-sm text-slate-700">
              <span className="font-medium">{deleting.product_name}</span> x{deleting.qty} - {rupiah(deleting.total)} oleh {deleting.created_by_name}.
            </p>
            {msg && <Notice kind={msg.ok ? 'ok' : 'error'}>{msg.text}</Notice>}
            <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2">
              <button type="button" onClick={() => setDeleting(null)} className={btnSecondary}>Batal</button>
              <button type="button" onClick={confirmDelete} disabled={pending} className={btnDanger}>
                {pending && <Loader2 className="w-4 h-4 animate-spin" aria-hidden />} Ya, hapus
              </button>
            </div>
          </div>
        )}
      </Modal>

      <Modal
        open={!!requesting} onClose={() => setRequesting(null)}
        title={requesting ? `Minta koreksi transaksi #${requesting.id}` : 'Minta koreksi transaksi'}
        subtitle={requesting ? `${requesting.product_name} x${requesting.qty} - ${rupiah(requesting.total)} oleh ${requesting.created_by_name}` : undefined}
      >
        {requesting && (
          <form onSubmit={submitRequest} noValidate className="space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <Field label="Jumlah">
                <input type="text" inputMode="numeric" value={corrQty} onChange={(e) => setCorrQty(qtyInput(e.target.value))} className={inputCls} />
              </Field>
              <Field label="Harga jual / unit">
                <input type="text" inputMode="numeric" value={corrPrice} onChange={(e) => setCorrPrice(priceInput(e.target.value))} className={inputCls} />
              </Field>
            </div>
            <Field label="Tanggal transaksi">
              <input
                type="date" value={corrDate} max={today} required
                onChange={(e) => setCorrDate(e.target.value)}
                className={inputCls}
              />
            </Field>
            <Field label="Catatan transaksi">
              <textarea rows={3} maxLength={300} value={corrNewNote} onChange={(e) => setCorrNewNote(e.target.value)} className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 focus:border-red-500 focus:ring-2 focus:ring-red-500/20 outline-none transition resize-none" />
            </Field>
            <div className="flex items-center justify-between rounded-lg bg-slate-50 border border-slate-200 px-3 py-2.5">
              <span className="text-sm text-slate-600">Total usulan</span>
              <span className="text-lg font-semibold text-slate-900 tabular">{rupiah(corrPriceNum * corrQtyNum)}</span>
            </div>
            <Field label="Alasan koreksi (opsional)" hint="Transaksi belum berubah. Owner cukup menyetujui atau menolak usulan ini.">
              <textarea
                rows={2} maxLength={200} value={corrReason} onChange={(e) => setCorrReason(e.target.value)}
                placeholder="Contoh: qty seharusnya 1, harga salah, salah pilih barang"
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 focus:border-red-500 focus:ring-2 focus:ring-red-500/20 outline-none transition resize-none"
              />
            </Field>
            {corrMsg && <Notice kind="error">{corrMsg}</Notice>}
            <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2">
              <button type="button" onClick={() => setRequesting(null)} className={btnSecondary}>Batal</button>
              <button type="submit" disabled={pending || !corrOk} className={btnPrimary}>
                {pending && <Loader2 className="w-4 h-4 animate-spin" aria-hidden />} Kirim permintaan
              </button>
            </div>
          </form>
        )}
      </Modal>
    </>
  );
}
