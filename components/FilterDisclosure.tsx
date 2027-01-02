'use client';

import { useState, type ReactNode } from 'react';
import { SlidersHorizontal, ChevronDown } from 'lucide-react';

export default function FilterDisclosure({ count, children }: { count: number; children: ReactNode }) {
  const [open, setOpen] = useState(count > 0);
  return (
    <div className="mb-4 rounded-xl bg-white border border-slate-200">
      <button
        type="button" onClick={() => setOpen((o) => !o)} aria-expanded={open}
        className="sm:hidden flex w-full items-center justify-between gap-2 px-4 h-12 cursor-pointer text-sm font-medium text-slate-700"
      >
        <span className="inline-flex items-center gap-2">
          <SlidersHorizontal className="w-4 h-4 text-slate-500" aria-hidden />
          Filter
          {count > 0 && (
            <span className="rounded-full bg-red-100 text-red-800 px-2 py-0.5 text-[11px] font-semibold tabular">{count} aktif</span>
          )}
        </span>
        <ChevronDown className={`w-4 h-4 text-slate-500 transition-transform ${open ? 'rotate-180' : ''}`} aria-hidden />
      </button>
      <div className={`${open ? 'block' : 'hidden'} sm:block p-4 sm:p-5`}>{children}</div>
    </div>
  );
}
