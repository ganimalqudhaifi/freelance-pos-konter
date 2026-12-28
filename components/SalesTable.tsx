'use client';

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { Pencil, Trash2, Loader2, ShieldOff, ReceiptText } from 'lucide-react';
import { updateSaleAction, deleteSaleAction } from '@/lib/actions';
import { qtyInput, priceInput, qtyOk, priceOk } from '@/lib/pos-rules';
import Modal, { Field, inputCls, btnPrimary, btnSecondary, btnDanger, Notice } from './Modal';
import { EmptyState } from './ui';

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
};

const rupiah = (n: number) => 'Rp ' + Math.round(n).toLocaleString('id-ID');
const fmtTime = (iso: string) => new Date(iso).toLocaleString('id-ID', { timeZone: 'Asia/Jakarta', day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' });

export default function SalesTable({
  sales, canEdit, isOwner, currentUserName, caption,
}: {
  sales: SaleRow[]; canEdit: boolean; isOwner: boolean; currentUserName: string; caption?: string;
}) {
  const router = useRouter();
  const [editing, setEditing] = useState<SaleRow | null>(null);
  const [deleting, setDeleting] = useState<SaleRow | null>(null);
  const [qty, setQty] = useState('1');
  const [price, setPrice] = useState('0');
  const [note, setNote] = useState('');
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [pending, startTransition] = useTransition();

  const qtyNum = Number(qty) || 0;
  const priceNum = Number(price) || 0;
  const editOk = qtyOk(qty) && priceOk(price);

  const openEdit = (s: SaleRow) => {
    setEditing(s); setQty(String(s.qty)); setPrice(String(s.unit_price)); setNote(s.note); setMsg(null);
  };

  const saveEdit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing || !editOk) return;
    const fd = new FormData();
    fd.set('id', String(editing.id));
    fd.set('qty', String(qtyNum));
    fd.set('unit_price', String(priceNum));
    fd.set('note', note);
    startTransition(async () => {
      const res = await updateSaleAction(fd);
      if (res.ok) { setEditing(null); router.refresh(); }
      else setMsg({ ok: false, text: res.error });
    });
  };

  const confirmDelete = () => {
    if (!deleting) return;
    startTransition(async () => {
      const res = await deleteSaleAction(deleting.id);
      if (res.ok) { setDeleting(null); router.refresh(); }
      else setMsg({ ok: false, text: res.error });
    });
  };

  if (sales.length === 0) {
    return <EmptyState icon={<ReceiptText className="w-6 h-6" aria-hidden />} title="Belum ada transaksi" text={caption || 'Transaksi yang dicatat akan tampil di sini.'} />;
  }

  return (
    <>
      <div className="overflow-x-auto">
        <table className="w-full text-sm min-w-[860px]">
          <thead>
            <tr className="text-left text-xs uppercase tracking-wide text-slate-500 border-b border-slate-200 bg-slate-50/70">
              <th className="px-4 sm:px-5 py-3 font-medium">#</th>
              <th className="px-4 py-3 font-medium">Waktu</th>
              <th className="px-4 py-3 font-medium">Barang</th>
              <th className="px-4 py-3 font-medium text-right">Qty</th>
              <th className="px-4 py-3 font-medium text-right">Harga</th>
              <th className="px-4 py-3 font-medium text-right">Total</th>
              {isOwner && <th className="px-4 py-3 font-medium text-right">Laba</th>}
              <th className="px-4 py-3 font-medium">Petugas</th>
              <th className="px-4 py-3 font-medium">Catatan</th>
              {(canEdit || isOwner) && <th className="px-4 py-3 font-medium text-right">Aksi</th>}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {sales.map((s) => (
              <tr key={s.id} className="hover:bg-slate-50 transition-colors align-top">
                <td className="px-4 sm:px-5 py-3 text-slate-500 tabular">{s.id}</td>
                <td className="px-4 py-3 text-slate-600 whitespace-nowrap tabular">
                  {fmtTime(s.created_at)}
                  {s.edited_at && <span className="block text-[11px] text-amber-700 mt-0.5">diedit {s.edited_by_name}</span>}
                </td>
                <td className="px-4 py-3 text-slate-900 font-medium">{s.product_name}</td>
                <td className="px-4 py-3 text-right tabular text-slate-700">{s.qty}</td>
                <td className="px-4 py-3 text-right tabular text-slate-700">{rupiah(s.unit_price)}</td>
                <td className="px-4 py-3 text-right tabular font-medium text-slate-900">{rupiah(s.total)}</td>
                {isOwner && <td className="px-4 py-3 text-right tabular text-emerald-700 font-medium">{rupiah((s.unit_price - s.unit_cost) * s.qty)}</td>}
                <td className="px-4 py-3 text-slate-600 whitespace-nowrap">{s.created_by_name}</td>
                <td className="px-4 py-3 text-slate-600 max-w-[200px] truncate" title={s.note}>{s.note || '-'}</td>
                {(canEdit || isOwner) && (
                  <td className="px-4 py-3">
                    <div className="flex items-center justify-end gap-1">
                      {canEdit && s.product_id != null ? (
                        <button
                          type="button" onClick={() => openEdit(s)} aria-label={`Edit transaksi #${s.id}`} title="Edit"
                          className="w-11 h-11 grid place-items-center rounded-lg text-slate-600 hover:bg-slate-100 hover:text-slate-900 cursor-pointer transition-colors"
                        >
                          <Pencil className="w-4 h-4" aria-hidden />
                        </button>
                      ) : (
                        <span title={s.product_id == null ? 'Barang sudah dihapus, transaksi tidak bisa diubah' : 'Edit dinonaktifkan owner'} className="w-11 h-11 grid place-items-center text-slate-300"><ShieldOff className="w-4 h-4" aria-hidden /></span>
                      )}
                      {isOwner && (
                        <button
                          type="button" onClick={() => { setDeleting(s); setMsg(null); }} aria-label={`Hapus transaksi #${s.id}`} title="Hapus"
                          className="w-11 h-11 grid place-items-center rounded-lg text-red-600 hover:bg-red-50 cursor-pointer transition-colors"
                        >
                          <Trash2 className="w-4 h-4" aria-hidden />
                        </button>
                      )}
                    </div>
                  </td>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <Modal
        open={!!editing} onClose={() => setEditing(null)}
        title={editing ? `Edit transaksi #${editing.id}` : 'Edit transaksi'}
        subtitle={editing ? `${editing.product_name} - dicatat ${editing.created_by_name}` : undefined}
      >
        {editing && (
          <form onSubmit={saveEdit} noValidate className="space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <Field label="Jumlah">
                <input type="text" inputMode="numeric" value={qty} onChange={(e) => { const v = qtyInput(e.target.value); if (v !== null) setQty(v); }} className={inputCls} />
              </Field>
              <Field label="Harga jual / unit">
                <input type="text" inputMode="numeric" value={price} onChange={(e) => { const v = priceInput(e.target.value); if (v !== null) setPrice(v); }} className={inputCls} />
              </Field>
            </div>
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
        subtitle="Transaksi dihapus permanen dan stok barang dikembalikan."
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
    </>
  );
}
