export default function AppLoading() {
  return (
    <div aria-busy="true" aria-live="polite">
      <span className="sr-only">Memuat halaman...</span>
      <div className="flex flex-wrap items-start justify-between gap-4 mb-6" aria-hidden>
        <div>
          <div className="h-8 w-48 rounded-lg bg-slate-200 animate-pulse" />
          <div className="h-4 w-64 max-w-full rounded bg-slate-200/80 animate-pulse mt-2" />
        </div>
        <div className="h-11 w-36 rounded-lg bg-slate-200 animate-pulse" />
      </div>
      <div className="rounded-xl bg-white border border-slate-200 p-4 sm:p-5 space-y-4" aria-hidden>
        <div className="h-5 w-40 rounded bg-slate-200 animate-pulse" />
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          {[0, 1, 2, 3].map((i) => <div key={i} className="h-24 rounded-xl border border-slate-200 bg-slate-50 animate-pulse" />)}
        </div>
        <div className="h-40 rounded-xl border border-slate-200 bg-slate-50 animate-pulse" />
      </div>
    </div>
  );
}
