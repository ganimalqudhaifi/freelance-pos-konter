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
  { href: '/dashboard', label: 'Ringkasan', icon: LayoutDashboard, roles: ['owner', 'employee'], group: 'main' },
  { href: '/kasir', label: 'Kasir / Transaksi', icon: ReceiptText, roles: ['owner', 'employee'], group: 'main' },
  { href: '/stok', label: 'Stok Barang', icon: Package, roles: ['owner', 'employee'], group: 'main' },
  { href: '/laporan', label: 'Laporan', icon: BarChart3, roles: ['owner'], group: 'main' },
  { href: '/riwayat', label: 'Riwayat', icon: History, roles: ['owner'], group: 'secondary' },
  { href: '/pengaturan', label: 'Pengaturan', icon: Settings, roles: ['owner'], group: 'secondary' },
] as const;

export default function Shell({
  user, children, pendingCorrections: initialSales = 0, pendingPulsaCorrections: initialPulsa = 0,
}: {
  user: SessionUser; children: React.ReactNode; pendingCorrections?: number; pendingPulsaCorrections?: number;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const drawerRef = useRef<HTMLElement>(null);
  const menuButtonRef = useRef<HTMLButtonElement>(null);
  const [pending, setPending] = useState({ sales: initialSales, pulsa: initialPulsa });
  const lastPending = useRef({ sales: initialSales, pulsa: initialPulsa });
  const items = NAV.filter((n) => (n.roles as readonly string[]).includes(user.role));

  useEffect(() => {
    if (!open) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') { setOpen(false); return; }
      if (e.key !== 'Tab' || !drawerRef.current) return;
      const focusable = Array.from(drawerRef.current.querySelectorAll<HTMLElement>('a[href], button:not([disabled])'))
        .filter((el) => el.offsetParent !== null);
      if (!focusable.length) return;
      const first = focusable[0], last = focusable[focusable.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    };
    document.addEventListener('keydown', onKey);
    const t = window.setTimeout(() => {
      drawerRef.current?.querySelector<HTMLElement>('button[aria-label="Tutup menu"]')?.focus();
    }, 30);
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = prevOverflow;
      window.clearTimeout(t);
      menuButtonRef.current?.focus();
    };
  }, [open]);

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
  // Pending corrections live in the Kasir queue view, not the default "Hari ini" tab.
  const navHref = (n: (typeof NAV)[number]) => (n.href === '/kasir' && pending.sales > 0 ? '/kasir?view=koreksi' : n.href);

  const renderNavLink = (n: (typeof NAV)[number]) => {
    const active = pathname === n.href || pathname.startsWith(n.href + '/');
    const Icon = n.icon;
    return (
      <Link
        key={n.href} href={navHref(n)} onClick={() => setOpen(false)}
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
  };

  const mainItems = items.filter((n) => n.group === 'main');
  const secondaryItems = items.filter((n) => n.group === 'secondary');
  const panduanActive = pathname === '/panduan' || pathname.startsWith('/panduan/');

  const sidebarInner = (inDrawer: boolean) => (
    <>
      <div className={`min-h-16 px-5 py-4 flex items-center gap-3 border-b border-slate-800 ${inDrawer ? 'pr-16' : ''}`}>
        <div className="w-9 h-9 shrink-0 rounded-lg bg-red-600 grid place-items-center text-white">
          <Store className="w-5 h-5" aria-hidden />
        </div>
        <div className="min-w-0">
          <p className="text-sm font-semibold text-white leading-tight text-balance">POS (Point of Sale) ADA CELL</p>
          <p className="text-xs text-slate-400 mt-1">Kasir &amp; stok</p>
        </div>
      </div>
      <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto" aria-label="Navigasi utama">
        {mainItems.map(renderNavLink)}
        {secondaryItems.length > 0 && (
          <div className="pt-3 mt-3 border-t border-slate-800/80">
            <p className="px-3 pb-1.5 text-[11px] font-semibold uppercase tracking-wide text-slate-500">Audit &amp; pengaturan</p>
            <div className="space-y-1">{secondaryItems.map(renderNavLink)}</div>
          </div>
        )}
      </nav>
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
        <Link
          href="/panduan" onClick={() => setOpen(false)}
          aria-current={panduanActive ? 'page' : undefined}
          className={`mt-1 flex items-center gap-3 h-11 px-3 rounded-lg text-sm font-medium transition-colors ${
            panduanActive ? 'bg-red-600 text-white' : 'text-slate-300 hover:bg-slate-800 hover:text-white'
          }`}
        >
          <BookOpen className="w-4 h-4 shrink-0" aria-hidden /> Panduan
        </Link>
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
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-[100] focus:inline-flex focus:items-center focus:h-11 focus:px-4 focus:rounded-lg focus:bg-red-600 focus:text-white focus:text-sm focus:font-medium"
      >
        Lewati ke konten
      </a>
      {/* desktop sidebar */}
      <aside className="hidden lg:flex flex-col fixed inset-y-0 left-0 w-64 bg-slate-950 z-30">
        {sidebarInner(false)}
      </aside>

      {/* mobile drawer */}
      {open && (
        <div className="lg:hidden fixed inset-0 z-50">
          <div className="absolute inset-0 bg-slate-950/60" onClick={() => setOpen(false)} aria-hidden />
          <aside ref={drawerRef} id="mobile-nav" role="dialog" aria-modal="true" aria-label="Menu navigasi" className="absolute inset-y-0 left-0 w-72 bg-slate-950 flex flex-col shadow-xl">
            <button
              type="button" onClick={() => setOpen(false)} aria-label="Tutup menu"
              className="absolute top-4 right-3 w-11 h-11 grid place-items-center rounded-lg text-slate-300 hover:bg-slate-800 cursor-pointer"
            >
              <X className="w-5 h-5" aria-hidden />
            </button>
            {sidebarInner(true)}
          </aside>
        </div>
      )}

      <div className="lg:pl-64">
        <header className="lg:hidden sticky top-0 z-20 h-14 bg-slate-950 text-white flex items-center gap-3 px-4">
          <button
            ref={menuButtonRef} type="button" onClick={() => setOpen(true)} aria-label="Buka menu"
            aria-expanded={open} aria-controls={open ? 'mobile-nav' : undefined} aria-haspopup="dialog"
            className="w-11 h-11 shrink-0 grid place-items-center rounded-lg hover:bg-slate-800 cursor-pointer"
          >
            <Menu className="w-5 h-5" aria-hidden />
          </button>
          <div className="w-8 h-8 rounded-lg bg-red-600 grid place-items-center text-white">
            <Store className="w-4 h-4" aria-hidden />
          </div>
          <span className="text-sm font-semibold leading-tight">POS (Point of Sale) ADA CELL</span>
        </header>
        <main id="main" tabIndex={-1} className="p-4 sm:p-6 lg:p-8 max-w-[1400px] mx-auto outline-none">{children}</main>
      </div>
    </div>
  );
}
