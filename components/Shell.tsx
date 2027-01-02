'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  LayoutDashboard, ReceiptText, Package, BarChart3, Settings, History, LogOut, Menu, X, Store, ShieldCheck, BookOpen,
} from 'lucide-react';
import { logoutAction, pendingCorrectionCountAction } from '@/lib/actions';
import type { SessionUser } from '@/lib/db';

const NAV = [
  { href: '/dashboard', label: 'Dashboard', icon: LayoutDashboard, roles: ['owner', 'employee'] },
  { href: '/kasir', label: 'Kasir / Transaksi', icon: ReceiptText, roles: ['owner', 'employee'] },
  { href: '/stok', label: 'Stok Barang', icon: Package, roles: ['owner', 'employee'] },
  { href: '/laporan', label: 'Laporan', icon: BarChart3, roles: ['owner'] },
  { href: '/riwayat', label: 'Riwayat', icon: History, roles: ['owner'] },
  { href: '/pengaturan', label: 'Pengaturan', icon: Settings, roles: ['owner'] },
  { href: '/panduan', label: 'Panduan', icon: BookOpen, roles: ['owner', 'employee'] },
] as const;

export default function Shell({
  user, children, pendingCorrections: initialSales = 0, pendingPulsaCorrections: initialPulsa = 0,
}: {
  user: SessionUser; children: React.ReactNode; pendingCorrections?: number; pendingPulsaCorrections?: number;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [pending, setPending] = useState({ sales: initialSales, pulsa: initialPulsa });
  const lastPending = useRef({ sales: initialSales, pulsa: initialPulsa });
  const items = NAV.filter((n) => (n.roles as readonly string[]).includes(user.role));

  useEffect(() => {
    lastPending.current = { sales: initialSales, pulsa: initialPulsa };
    setPending({ sales: initialSales, pulsa: initialPulsa });
  }, [initialSales, initialPulsa]);

  // Owner badge updates without a reload; refresh the page only when a count actually changed.
  useEffect(() => {
    if (user.role !== 'owner') return;
    const timer = setInterval(() => {
      pendingCorrectionCountAction().then((counts) => {
        if (counts.sales !== lastPending.current.sales || counts.pulsa !== lastPending.current.pulsa) {
          lastPending.current = counts;
          setPending(counts);
          router.refresh();
        }
      }).catch(() => {});
    }, 30000);
    return () => clearInterval(timer);
  }, [user.role, router]);

  const badgeCount = (href: string) => (href === '/kasir' ? pending.sales : href === '/stok' ? pending.pulsa : 0);

  const nav = (
    <nav className="flex-1 px-3 py-4 space-y-1" aria-label="Navigasi utama">
      {items.map((n) => {
        const active = pathname === n.href || pathname.startsWith(n.href + '/');
        const Icon = n.icon;
        return (
          <Link
            key={n.href} href={n.href} onClick={() => setOpen(false)}
            aria-current={active ? 'page' : undefined}
            className={`flex items-center gap-3 h-11 px-3 rounded-lg text-sm font-medium transition-colors ${
              active ? 'bg-red-600 text-white' : 'text-slate-300 hover:bg-slate-800 hover:text-white'
            }`}
          >
            <Icon className="w-5 h-5 shrink-0" aria-hidden />
            {n.label}
            {badgeCount(n.href) > 0 && (
              <span
                aria-label={`${badgeCount(n.href)} permintaan koreksi menunggu`}
                className="ml-auto min-w-5 h-5 px-1.5 grid place-items-center rounded-full bg-amber-400 text-amber-950 text-xs font-semibold tabular"
              >
                {badgeCount(n.href)}
              </span>
            )}
          </Link>
        );
      })}
    </nav>
  );

  const sidebarInner = (
    <>
      <div className="h-16 px-5 pr-16 flex items-center gap-3 border-b border-slate-800">
        <div className="w-9 h-9 rounded-lg bg-red-600 grid place-items-center text-white">
          <Store className="w-5 h-5" aria-hidden />
        </div>
        <div className="min-w-0">
          <p className="text-sm font-semibold text-white leading-tight">POS (Point of Sale) ADA CELL</p>
          <p className="text-xs text-slate-400 mt-0.5">Kasir &amp; stok</p>
        </div>
      </div>
      {nav}
      <div className="p-3 border-t border-slate-800">
        <div className="flex items-center gap-3 px-2 py-2">
          <div className="w-9 h-9 rounded-full bg-slate-700 grid place-items-center text-sm font-semibold text-white shrink-0">
            {user.name.slice(0, 1).toUpperCase()}
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-sm font-medium text-white truncate">{user.name}</p>
            <p className="text-xs text-slate-400 flex items-center gap-1">
              {user.role === 'owner' ? <ShieldCheck className="w-3 h-3" aria-hidden /> : null}
              {user.role === 'owner' ? 'Owner' : 'Karyawan'}
            </p>
          </div>
        </div>
        <form action={logoutAction}>
          <button
            type="submit"
            className="mt-1 w-full flex items-center gap-3 h-11 px-3 rounded-lg text-sm font-medium text-slate-300 hover:bg-slate-800 hover:text-white cursor-pointer transition-colors"
          >
            <LogOut className="w-4 h-4" aria-hidden /> Keluar
          </button>
        </form>
      </div>
    </>
  );

  return (
    <div className="min-h-screen bg-slate-100">
      {/* desktop sidebar */}
      <aside className="hidden lg:flex flex-col fixed inset-y-0 left-0 w-64 bg-slate-950 z-30">
        {sidebarInner}
      </aside>

      {/* mobile drawer */}
      {open && (
        <div className="lg:hidden fixed inset-0 z-50">
          <div className="absolute inset-0 bg-slate-950/60" onClick={() => setOpen(false)} aria-hidden />
          <aside className="absolute inset-y-0 left-0 w-72 bg-slate-950 flex flex-col shadow-xl">
            <button
              type="button" onClick={() => setOpen(false)} aria-label="Tutup menu"
              className="absolute top-4 right-3 w-11 h-11 grid place-items-center rounded-lg text-slate-300 hover:bg-slate-800 cursor-pointer"
            >
              <X className="w-5 h-5" aria-hidden />
            </button>
            {sidebarInner}
          </aside>
        </div>
      )}

      <div className="lg:pl-64">
        <header className="lg:hidden sticky top-0 z-20 h-14 bg-slate-950 text-white flex items-center gap-3 px-4">
          <button
            type="button" onClick={() => setOpen(true)} aria-label="Buka menu"
            className="w-11 h-11 shrink-0 grid place-items-center rounded-lg hover:bg-slate-800 cursor-pointer"
          >
            <Menu className="w-5 h-5" aria-hidden />
          </button>
          <div className="w-8 h-8 rounded-lg bg-red-600 grid place-items-center text-white">
            <Store className="w-4 h-4" aria-hidden />
          </div>
          <span className="text-sm font-semibold leading-tight">POS (Point of Sale) ADA CELL</span>
        </header>
        <main className="p-4 sm:p-6 lg:p-8 max-w-[1400px] mx-auto">{children}</main>
      </div>
    </div>
  );
}
