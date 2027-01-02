'use client';

import { useActionState, useState } from 'react';
import { loginAction } from '@/lib/actions';
import { Loader2, LockKeyhole, Mail, Store } from 'lucide-react';

const DEMO = [
  { role: 'Owner', email: 'owner@konter.test', password: 'owner123', desc: 'Akses penuh: stok, transaksi, modal, laba, izin karyawan' },
  { role: 'Karyawan', email: 'karyawan@konter.test', password: 'karyawan123', desc: 'Catat transaksi dan kelola stok barang' },
];

export default function LoginForm({ next }: { next?: string }) {
  const [state, action, pending] = useActionState(loginAction, null);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  return (
    <div className="min-h-screen grid lg:grid-cols-2">
      <section className="hidden lg:flex flex-col justify-between bg-slate-950 text-slate-100 p-12 relative overflow-hidden">
        <div className="absolute -top-32 -right-32 w-96 h-96 rounded-full bg-red-600/25 blur-3xl" />
        <div className="absolute bottom-0 -left-24 w-80 h-80 rounded-full bg-sky-500/10 blur-3xl" />
        <div className="relative flex items-center gap-3">
          <div className="w-11 h-11 rounded-xl bg-red-600 grid place-items-center text-white">
            <Store className="w-6 h-6" />
          </div>
          <div>
            <p className="font-semibold text-lg leading-tight">POS (Point of Sale) ADA CELL</p>
            <p className="text-xs text-slate-400">Point of Sale HP &amp; pulsa</p>
          </div>
        </div>

        <div className="relative max-w-md">
          <p className="text-3xl font-semibold leading-snug tracking-tight">
            Stok, transaksi, dan laba bersih dalam satu layar.
          </p>
          <ul className="mt-8 space-y-3 text-sm text-slate-300">
            <li className="flex gap-3"><span className="mt-2 w-1.5 h-1.5 rounded-full bg-red-500 shrink-0" />Catat penjualan satu baris, stok langsung berkurang.</li>
            <li className="flex gap-3"><span className="mt-2 w-1.5 h-1.5 rounded-full bg-red-500 shrink-0" />Harga modal hanya terlihat oleh owner, laba bersih otomatis.</li>
            <li className="flex gap-3"><span className="mt-2 w-1.5 h-1.5 rounded-full bg-red-500 shrink-0" />Owner mengatur izin edit transaksi karyawan dari mana saja.</li>
            <li className="flex gap-3"><span className="mt-2 w-1.5 h-1.5 rounded-full bg-red-500 shrink-0" />Riwayat perubahan stok &amp; transaksi tercatat lengkap.</li>
          </ul>
        </div>

        <p className="relative text-xs text-slate-400">Data toko tersimpan aman di database.</p>
      </section>

      <section className="flex items-center justify-center p-6 sm:p-10">
        <div className="w-full max-w-md">
          <div className="lg:hidden flex items-center gap-3 mb-8">
            <div className="w-10 h-10 rounded-xl bg-red-600 grid place-items-center text-white">
              <Store className="w-5 h-5" />
            </div>
            <p className="font-semibold text-lg">POS (Point of Sale) ADA CELL</p>
          </div>

          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">Masuk ke kasir</h1>
          <p className="text-sm text-slate-600 mt-1">Gunakan akun yang diberikan owner.</p>

          <form action={action} className="mt-8 space-y-5">
            {next && <input type="hidden" name="next" value={next} />}
            <div>
              <label htmlFor="email" className="block text-sm font-medium text-slate-700 mb-1.5">Email</label>
              <div className="relative">
                <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" aria-hidden />
                <input
                  id="email" name="email" type="email" autoComplete="username" required
                  value={email} onChange={(e) => setEmail(e.target.value)}
                  placeholder="nama@konter.test"
                  className="w-full h-11 rounded-lg border border-slate-300 bg-white pl-10 pr-3 text-sm text-slate-900 placeholder:text-slate-500 focus:border-red-500 focus:ring-2 focus:ring-red-500/20 outline-none transition"
                />
              </div>
            </div>
            <div>
              <label htmlFor="password" className="block text-sm font-medium text-slate-700 mb-1.5">Password</label>
              <div className="relative">
                <LockKeyhole className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" aria-hidden />
                <input
                  id="password" name="password" type="password" autoComplete="current-password" required
                  value={password} onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full h-11 rounded-lg border border-slate-300 bg-white pl-10 pr-3 text-sm text-slate-900 placeholder:text-slate-500 focus:border-red-500 focus:ring-2 focus:ring-red-500/20 outline-none transition"
                />
              </div>
            </div>

            {state && !state.ok && (
              <p role="alert" className="text-sm text-red-700 bg-red-50 border border-red-200 rounded-lg px-3 py-2.5">
                {state.error}
              </p>
            )}

            <button
              type="submit" disabled={pending}
              className="w-full h-11 rounded-lg bg-red-600 hover:bg-red-700 disabled:bg-red-100 disabled:text-red-800 disabled:cursor-not-allowed text-white font-medium text-sm cursor-pointer transition-colors inline-flex items-center justify-center gap-2"
            >
              {pending && <Loader2 className="w-4 h-4 animate-spin" aria-hidden />}
              {pending ? 'Memeriksa...' : 'Masuk'}
            </button>
          </form>
          <p className="mt-4 text-xs text-slate-600">
            Lupa password? Minta owner mereset password lewat menu <b className="font-medium">Pengaturan</b>.
          </p>

          <div className="mt-8 pt-6 border-t border-slate-200">
            <p className="text-xs font-medium uppercase tracking-wide text-slate-600 mb-3">Akun demo</p>
            <div className="space-y-2.5">
              {DEMO.map((d) => (
                <button
                  key={d.role} type="button"
                  onClick={() => { setEmail(d.email); setPassword(d.password); }}
                  className="w-full text-left rounded-lg border border-slate-200 bg-white hover:border-red-400 hover:bg-red-50/50 px-4 py-3 cursor-pointer transition-colors"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-medium text-slate-900">{d.role}</span>
                    <span className="text-xs font-medium text-red-700 bg-red-100 rounded-full px-2 py-0.5">Isi otomatis</span>
                  </div>
                  <p className="text-xs text-slate-600 mt-0.5 font-mono break-all">{d.email} / {d.password}</p>
                  <p className="text-xs text-slate-500 mt-1">{d.desc}</p>
                </button>
              ))}
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
