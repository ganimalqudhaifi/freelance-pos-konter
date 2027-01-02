'use client';

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { Loader2, ShieldCheck, ShieldOff, UserCheck, UserX, Users, Info, UserPlus, KeyRound } from 'lucide-react';
import { setEmployeeEditAction, createStaffAction, resetStaffPasswordAction, setStaffActiveAction } from '@/lib/actions';
import { Card, Badge } from './ui';
import Modal, { Field, inputCls, btnPrimary, btnSecondary, btnDanger, Notice } from './Modal';

type Staff = { id: number; name: string; email: string; role: string; active: boolean };

export default function SettingsClient({ allowEdit, staff, currentUserId }: { allowEdit: boolean; staff: Staff[]; currentUserId: number }) {
  const router = useRouter();
  const [enabled, setEnabled] = useState(allowEdit);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [staffMsg, setStaffMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [pending, startTransition] = useTransition();

  const [addOpen, setAddOpen] = useState(false);
  const [addForm, setAddForm] = useState({ name: '', email: '', password: '', confirm: '' });
  const [addMsg, setAddMsg] = useState<string | null>(null);

  const [resetTarget, setResetTarget] = useState<Staff | null>(null);
  const [resetPw, setResetPw] = useState('');
  const [resetConfirm, setResetConfirm] = useState('');
  const [resetMsg, setResetMsg] = useState<string | null>(null);
  const [activeTarget, setActiveTarget] = useState<Staff | null>(null);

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

  const openAdd = () => {
    setAddForm({ name: '', email: '', password: '', confirm: '' }); setAddMsg(null); setAddOpen(true);
  };
  const addConfirmMismatch = addForm.confirm !== '' && addForm.confirm !== addForm.password;
  const addOk = addForm.name.trim() !== '' && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(addForm.email.trim())
    && addForm.password.length >= 8 && addForm.confirm === addForm.password;

  const submitAdd = (e: React.FormEvent) => {
    e.preventDefault();
    if (!addOk) return;
    const fd = new FormData();
    fd.set('name', addForm.name); fd.set('email', addForm.email);
    fd.set('password', addForm.password); fd.set('password_confirm', addForm.confirm);
    startTransition(async () => {
      const res = await createStaffAction(fd);
      if (res.ok) { setAddOpen(false); setStaffMsg({ ok: true, text: res.message || 'Akun dibuat.' }); router.refresh(); }
      else setAddMsg(res.error);
    });
  };

  const openReset = (s: Staff) => {
    setResetTarget(s); setResetPw(''); setResetConfirm(''); setResetMsg(null);
  };
  const resetConfirmMismatch = resetConfirm !== '' && resetConfirm !== resetPw;
  const resetOk = resetPw.length >= 8 && resetConfirm === resetPw;

  const submitReset = (e: React.FormEvent) => {
    e.preventDefault();
    if (!resetTarget || !resetOk) return;
    const fd = new FormData();
    fd.set('id', String(resetTarget.id)); fd.set('password', resetPw); fd.set('password_confirm', resetConfirm);
    startTransition(async () => {
      const res = await resetStaffPasswordAction(fd);
      if (res.ok) { setResetTarget(null); setStaffMsg({ ok: true, text: res.message || 'Password diperbarui.' }); router.refresh(); }
      else setResetMsg(res.error);
    });
  };

  const toggleActive = (s: Staff) => {
    setStaffMsg(null);
    startTransition(async () => {
      const res = await setStaffActiveAction(s.id, !s.active);
      if (res.ok) { setStaffMsg({ ok: true, text: res.message || 'Status akun diperbarui.' }); router.refresh(); }
      else setStaffMsg({ ok: false, text: res.error });
    });
  };

  const confirmDeactivate = () => {
    if (!activeTarget) return;
    const s = activeTarget;
    startTransition(async () => {
      const res = await setStaffActiveAction(s.id, false);
      setActiveTarget(null);
      if (res.ok) { setStaffMsg({ ok: true, text: res.message || `Akun ${s.name} dinonaktifkan.` }); router.refresh(); }
      else setStaffMsg({ ok: false, text: res.error });
    });
  };

  const requestToggleActive = (s: Staff) => {
    if (s.active) { setStaffMsg(null); setActiveTarget(s); }
    else toggleActive(s);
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
              className="-my-2 inline-flex h-11 w-12 shrink-0 items-center justify-center rounded-lg cursor-pointer disabled:cursor-not-allowed disabled:opacity-60"
            >
              <span className={`relative inline-flex h-7 w-12 items-center rounded-full transition-colors ${enabled ? 'bg-red-600' : 'bg-slate-300'}`}>
                <span className={`inline-block h-5 w-5 transform rounded-full bg-white shadow transition-transform ${enabled ? 'translate-x-6' : 'translate-x-1'}`} />
              </span>
            </button>
          </div>
          {pending && <p className="flex items-center gap-2 text-xs text-slate-500"><Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden /> Menyimpan pengaturan...</p>}
          {msg && <Notice kind={msg.ok ? 'ok' : 'error'}>{msg.text}</Notice>}
          <p className="flex items-start gap-2 text-xs text-slate-500">
            <Info className="w-4 h-4 shrink-0 mt-0.5" aria-hidden />
            Perubahan berlaku langsung untuk semua karyawan. Owner selalu bisa mengedit dan menghapus transaksi. Pulsa / kuota selalu lewat Minta koreksi, dan karyawan selalu bisa mengelola barang stok.
          </p>
        </div>
      </Card>

      <Card
        title="Akun Pengguna"
        subtitle="Tambah karyawan, reset password, atau nonaktifkan akses."
        actions={
          <button type="button" onClick={openAdd} className={btnPrimary}>
            <UserPlus className="w-4 h-4" aria-hidden /> Tambah akun
          </button>
        }
      >
        {staffMsg && <div className="px-4 sm:px-5 pt-3"><Notice kind={staffMsg.ok ? 'ok' : 'error'}>{staffMsg.text}</Notice></div>}
        <ul className="divide-y divide-slate-100">
          {staff.map((s) => (
            <li key={s.id} className="flex flex-wrap items-center justify-between gap-3 px-4 sm:px-5 py-3.5">
              <div className="flex items-center gap-3 min-w-0">
                <span className="w-9 h-9 rounded-full bg-slate-100 text-slate-700 grid place-items-center text-sm font-semibold shrink-0">
                  {s.name.slice(0, 1).toUpperCase()}
                </span>
                <div className="min-w-0">
                  <p className="text-sm font-medium text-slate-900 truncate">{s.name}</p>
                  <p className="text-xs text-slate-500 truncate font-mono">{s.email}</p>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto sm:shrink-0">
                <Badge tone={s.role === 'owner' ? 'amber' : 'sky'}>{s.role === 'owner' ? 'Owner' : 'Karyawan'}</Badge>
                <Badge tone={s.active ? 'green' : 'red'}>{s.active ? 'Aktif' : 'Nonaktif'}</Badge>
                <button
                  type="button" onClick={() => openReset(s)}
                  aria-label={`Reset password ${s.name}`} title="Reset password"
                  className="inline-flex items-center gap-1.5 h-11 px-2.5 rounded-lg text-xs font-medium text-slate-600 hover:bg-slate-100 cursor-pointer transition-colors"
                >
                  <KeyRound className="w-4 h-4" aria-hidden /> Reset password
                </button>
                {s.id !== currentUserId && (
                  <button
                    type="button" onClick={() => requestToggleActive(s)} disabled={pending}
                    aria-label={s.active ? `Nonaktifkan ${s.name}` : `Aktifkan ${s.name}`}
                    title={s.active ? 'Nonaktifkan akun' : 'Aktifkan akun'}
                    className={`inline-flex items-center gap-1.5 h-11 px-2.5 rounded-lg text-xs font-medium cursor-pointer transition-colors disabled:opacity-50 ${
                      s.active ? 'text-red-600 hover:bg-red-50' : 'text-emerald-700 hover:bg-emerald-50'
                    }`}
                  >
                    {s.active ? <UserX className="w-4 h-4" aria-hidden /> : <UserCheck className="w-4 h-4" aria-hidden />}
                    {s.active ? 'Nonaktifkan' : 'Aktifkan'}
                  </button>
                )}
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

      <Modal
        open={addOpen} onClose={() => setAddOpen(false)}
        title="Tambah akun karyawan"
        subtitle="Akun karyawan bisa masuk ke kasir dan stok barang."
      >
        <form onSubmit={submitAdd} noValidate className="space-y-4">
          <Field label="Nama">
            <input type="text" value={addForm.name} onChange={(e) => setAddForm({ ...addForm, name: e.target.value })} className={inputCls} placeholder="Contoh: Budi" />
          </Field>
          <Field label="Email">
            <input type="email" value={addForm.email} onChange={(e) => setAddForm({ ...addForm, email: e.target.value })} className={inputCls} placeholder="nama@konter.test" autoComplete="off" />
          </Field>
          <Field label="Password" hint="Minimal 8 karakter.">
            <input type="password" value={addForm.password} onChange={(e) => setAddForm({ ...addForm, password: e.target.value })} className={inputCls} autoComplete="new-password" />
          </Field>
          <Field label="Konfirmasi password">
            <input type="password" value={addForm.confirm} onChange={(e) => setAddForm({ ...addForm, confirm: e.target.value })} className={inputCls} autoComplete="new-password" />
          </Field>
          {addConfirmMismatch && <p role="alert" className="-mt-2 text-xs text-red-700">Password dan konfirmasi tidak sama.</p>}
          {addMsg && <Notice kind="error">{addMsg}</Notice>}
          <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2">
            <button type="button" onClick={() => setAddOpen(false)} className={btnSecondary}>Batal</button>
            <button type="submit" disabled={pending || !addOk} className={btnPrimary}>
              {pending && <Loader2 className="w-4 h-4 animate-spin" aria-hidden />} Simpan akun
            </button>
          </div>
        </form>
      </Modal>

      <Modal
        open={!!resetTarget} onClose={() => setResetTarget(null)}
        title={resetTarget ? `Reset password ${resetTarget.name}` : 'Reset password'}
        subtitle={resetTarget ? `${resetTarget.email} - sesi login akun ini akan dikeluarkan.` : undefined}
      >
        {resetTarget && (
          <form onSubmit={submitReset} noValidate className="space-y-4">
            <Field label="Password baru" hint="Minimal 8 karakter.">
              <input type="password" value={resetPw} onChange={(e) => setResetPw(e.target.value)} className={inputCls} autoComplete="new-password" />
            </Field>
            <Field label="Konfirmasi password baru">
              <input type="password" value={resetConfirm} onChange={(e) => setResetConfirm(e.target.value)} className={inputCls} autoComplete="new-password" />
            </Field>
            {resetConfirmMismatch && <p role="alert" className="-mt-2 text-xs text-red-700">Password dan konfirmasi tidak sama.</p>}
            {resetMsg && <Notice kind="error">{resetMsg}</Notice>}
            <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2">
              <button type="button" onClick={() => setResetTarget(null)} className={btnSecondary}>Batal</button>
              <button type="submit" disabled={pending || !resetOk} className={btnPrimary}>
                {pending && <Loader2 className="w-4 h-4 animate-spin" aria-hidden />} Simpan password
              </button>
            </div>
          </form>
        )}
      </Modal>

      <Modal
        open={!!activeTarget} onClose={() => setActiveTarget(null)}
        title={activeTarget ? `Nonaktifkan ${activeTarget.name}?` : 'Nonaktifkan akun?'}
        subtitle={activeTarget ? `${activeTarget.email} - sesi login aktifnya akan dikeluarkan.` : undefined}
      >
        {activeTarget && (
          <div className="space-y-4">
            <p className="text-sm text-slate-700">
              Karyawan ini tidak akan bisa masuk sampai akunnya diaktifkan lagi. Tindakan ini tercatat di Riwayat.
            </p>
            <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2">
              <button type="button" onClick={() => setActiveTarget(null)} className={btnSecondary}>Batal</button>
              <button type="button" onClick={confirmDeactivate} disabled={pending} className={btnDanger}>
                {pending && <Loader2 className="w-4 h-4 animate-spin" aria-hidden />} Ya, nonaktifkan
              </button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
