'use client';

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { Loader2, ShieldCheck, ShieldOff, UserCheck, UserX, Users, Info } from 'lucide-react';
import { setEmployeeEditAction } from '@/lib/actions';
import { Card, Badge } from './ui';
import { Notice } from './Modal';

type Staff = { id: number; name: string; email: string; role: string; active: boolean };

export default function SettingsClient({ allowEdit, staff }: { allowEdit: boolean; staff: Staff[] }) {
  const router = useRouter();
  const [enabled, setEnabled] = useState(allowEdit);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [pending, startTransition] = useTransition();

  const toggle = () => {
    const next = !enabled;
    setEnabled(next);
    setMsg(null);
    startTransition(async () => {
      const res = await setEmployeeEditAction(next);
      if (res.ok) {
        setMsg({ ok: true, text: res.message || 'Izin diperbarui.' });
        router.refresh();
      } else {
        setEnabled(!next);
        setMsg({ ok: false, text: res.error });
      }
    });
  };

  return (
    <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
      <Card title="Izin Edit Transaksi Karyawan" subtitle="Default: nonaktif. Karyawan tetap bisa mengirim Minta koreksi; edit dan hapus hanya owner.">
        <div className="p-4 sm:p-5 space-y-4">
          <div className={`rounded-xl border p-4 flex items-start justify-between gap-4 transition-colors ${enabled ? 'border-red-300 bg-red-50' : 'border-slate-200 bg-slate-50'}`}>
            <div className="flex items-start gap-3">
              <span className={`w-10 h-10 rounded-lg grid place-items-center shrink-0 ${enabled ? 'bg-red-100 text-red-700' : 'bg-slate-200 text-slate-600'}`}>
                {enabled ? <ShieldCheck className="w-5 h-5" aria-hidden /> : <ShieldOff className="w-5 h-5" aria-hidden />}
              </span>
              <div>
                <p className="text-sm font-semibold text-slate-900">{enabled ? 'Karyawan boleh mengubah transaksi' : 'Karyawan tidak bisa mengubah transaksi'}</p>
                <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                  {enabled
                    ? 'Semua karyawan bisa mengedit jumlah, harga, dan catatan transaksi. Setiap edit tercatat di riwayat.'
                    : 'Karyawan bisa mencatat transaksi baru, melihat daftar transaksi, dan mengajukan Minta koreksi (usulan perubahan yang tinggal disetujui owner). Hanya owner yang bisa mengedit dan menghapus.'}
                </p>
              </div>
            </div>
            <button
              type="button" role="switch" aria-checked={enabled} aria-label="Izin karyawan mengubah transaksi"
              onClick={toggle} disabled={pending}
              className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-full cursor-pointer transition-colors disabled:opacity-60 ${enabled ? 'bg-red-600' : 'bg-slate-300'}`}
            >
              <span className={`inline-block h-5 w-5 transform rounded-full bg-white shadow transition-transform ${enabled ? 'translate-x-6' : 'translate-x-1'}`} />
            </button>
          </div>
          {pending && <p className="flex items-center gap-2 text-xs text-slate-500"><Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden /> Menyimpan pengaturan...</p>}
          {msg && <Notice kind={msg.ok ? 'ok' : 'error'}>{msg.text}</Notice>}
          <p className="flex items-start gap-2 text-xs text-slate-500">
            <Info className="w-4 h-4 shrink-0 mt-0.5" aria-hidden />
            Perubahan berlaku langsung untuk semua karyawan. Owner selalu bisa mengedit dan menghapus transaksi.
          </p>
        </div>
      </Card>

      <Card title="Akun Pengguna" subtitle="Akun yang bisa masuk ke kasir">
        <ul className="divide-y divide-slate-100">
          {staff.map((s) => (
            <li key={s.id} className="flex items-center justify-between gap-3 px-4 sm:px-5 py-3.5">
              <div className="flex items-center gap-3 min-w-0">
                <span className="w-9 h-9 rounded-full bg-slate-100 text-slate-700 grid place-items-center text-sm font-semibold shrink-0">
                  {s.name.slice(0, 1).toUpperCase()}
                </span>
                <div className="min-w-0">
                  <p className="text-sm font-medium text-slate-900 truncate">{s.name}</p>
                  <p className="text-xs text-slate-500 truncate font-mono">{s.email}</p>
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <Badge tone={s.role === 'owner' ? 'amber' : 'sky'}>{s.role === 'owner' ? 'Owner' : 'Karyawan'}</Badge>
                <Badge tone={s.active ? 'green' : 'red'}>{s.active ? 'Aktif' : 'Nonaktif'}</Badge>
              </div>
            </li>
          ))}
        </ul>
        <div className="px-4 sm:px-5 py-3 border-t border-slate-100 flex flex-wrap gap-4 text-xs text-slate-500">
          <span className="inline-flex items-center gap-1.5"><Users className="w-3.5 h-3.5" aria-hidden /> {staff.length} akun</span>
          <span className="inline-flex items-center gap-1.5"><UserCheck className="w-3.5 h-3.5" aria-hidden /> {staff.filter((s) => s.active).length} aktif</span>
          <span className="inline-flex items-center gap-1.5"><UserX className="w-3.5 h-3.5" aria-hidden /> {staff.filter((s) => !s.active).length} nonaktif</span>
        </div>
      </Card>
    </div>
  );
}
