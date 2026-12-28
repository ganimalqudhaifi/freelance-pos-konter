export type StockStatus = 'Semua' | 'Aktif' | 'Menipis' | 'Nonaktif';

export type StockProduct = {
  name: string; category: string; active: boolean; stock: number; min_stock: number;
};

export function matchesStatus(p: StockProduct, status: StockStatus): boolean {
  if (status === 'Aktif') return p.active;
  if (status === 'Nonaktif') return !p.active;
  if (status === 'Menipis') return p.active && p.stock <= p.min_stock;
  return true;
}

export function filterProducts<T extends StockProduct>(
  products: T[], { query, category, status }: { query: string; category: string; status: StockStatus },
): T[] {
  const q = query.trim().toLowerCase();
  return products.filter((p) => {
    if (category !== 'Semua' && p.category !== category) return false;
    if (!matchesStatus(p, status)) return false;
    if (q && !(p.name.toLowerCase().includes(q) || p.category.toLowerCase().includes(q))) return false;
    return true;
  });
}

// Raw text as typed; empty and zero allowed while editing, submit decides.
export function qtyInput(next: string): string | null {
  return /^\d*$/.test(next) ? next : null;
}

export function qtyOk(text: string, max?: number): boolean {
  if (!/^\d+$/.test(text)) return false;
  const n = Number(text);
  return n >= 1 && (max === undefined || n <= max);
}

export function priceInput(next: string): string | null {
  return /^\d*$/.test(next) ? next : null;
}

export function countOk(text: string): boolean {
  return /^\d+$/.test(text);
}

export function priceOk(text: string): boolean {
  return /^\d+$/.test(text);
}

export function nextStatus(current: StockStatus, clicked: StockStatus): StockStatus {
  if (clicked === 'Semua') return 'Semua';
  return current === clicked ? 'Semua' : clicked;
}

// Server-side quantity gate shared by sale and stock actions.
export function parseQty(raw: unknown): number | null {
  const n = Math.round(Number(raw || 0));
  return Number.isFinite(n) && n >= 1 ? n : null;
}
