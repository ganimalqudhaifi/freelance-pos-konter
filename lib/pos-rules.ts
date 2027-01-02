export type StockStatus = 'Semua' | 'Aktif' | 'Menipis' | 'Habis';

export type StockProduct = {
  name: string; category: string; stock: number; min_stock: number;
};

export function matchesStatus(p: StockProduct, status: StockStatus): boolean {
  if (status === 'Aktif') return p.stock > p.min_stock;
  if (status === 'Menipis') return p.stock > 0 && p.stock <= p.min_stock;
  if (status === 'Habis') return p.stock <= 0;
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

// Raw text as typed, including a typo; submit stays disabled until qtyOk passes.
export function qtyInput(next: string): string {
  return next;
}

export function qtyOk(text: string, max?: number): boolean {
  if (!/^\d+$/.test(text)) return false;
  const n = Number(text);
  return n >= 1 && (max === undefined || n <= max);
}

// Groups whole rupiah with dot thousands as typed: keeps digits only, drops leading zeros (1000 -> 1.000).
export function priceInput(next: string): string {
  const digits = next.replace(/\D/g, '');
  if (!digits) return '';
  return digits.replace(/^0+(?=\d)/, '').replace(/\B(?=(\d{3})+(?!\d))/g, '.');
}

export function countOk(text: string): boolean {
  return /^\d+$/.test(text);
}

// Accepts plain digits ("10000") or dot-grouped rupiah ("10.000"); rejects fractions, negatives and other text.
export function parseRupiah(raw: unknown): number | null {
  const text = String(raw ?? '').trim();
  if (!/^\d+$/.test(text) && !/^[1-9]\d{0,2}(\.\d{3})+$/.test(text)) return null;
  const n = Number(text.replace(/\./g, ''));
  return Number.isFinite(n) && n <= 1_000_000_000_000 ? n : null;
}

export function priceOk(text: string): boolean {
  return parseRupiah(text) !== null;
}

export function nextStatus(current: StockStatus, clicked: StockStatus): StockStatus {
  if (clicked === 'Semua') return 'Semua';
  return current === clicked ? 'Semua' : clicked;
}

// Server-side quantity gate shared by sale actions.
export function parseQty(raw: unknown): number | null {
  const n = Math.round(Number(raw || 0));
  return Number.isFinite(n) && n >= 1 ? n : null;
}

/* ---------- sorting ---------- */

export type SortDir = 'asc' | 'desc';
export type SortState<K extends string> = { key: K | null; dir: SortDir };

const collator = new Intl.Collator('id', { sensitivity: 'base', numeric: true });
const compareText = (a: string, b: string) => collator.compare(a, b);

export function nextSort<K extends string>(state: SortState<K>, clicked: K): SortState<K> {
  if (state.key === clicked) return { key: clicked, dir: state.dir === 'asc' ? 'desc' : 'asc' };
  return { key: clicked, dir: 'asc' };
}

export type ProductSortKey = 'name' | 'category' | 'cost_price' | 'sell_price' | 'margin' | 'stock' | 'status';
export type SortableProduct = StockProduct & { cost_price: number; sell_price: number };

export function marginPercent(cost: number, sell: number): number {
  return sell > 0 ? ((sell - cost) / sell) * 100 : 0;
}

export function stockStatusLabel(p: StockProduct): 'Habis' | 'Menipis' | 'Aktif' {
  if (p.stock <= 0) return 'Habis';
  if (p.stock <= p.min_stock) return 'Menipis';
  return 'Aktif';
}

const STATUS_RANK: Record<string, number> = { Habis: 0, Menipis: 1, Aktif: 2 };

export function sortProducts<T extends SortableProduct>(products: T[], sort: SortState<ProductSortKey>): T[] {
  const key = sort.key;
  if (!key) return products.slice();
  const sign = sort.dir === 'desc' ? -1 : 1;
  const value = (p: T): number | string => {
    switch (key) {
      case 'name': return p.name;
      case 'category': return p.category;
      case 'cost_price': return p.cost_price;
      case 'sell_price': return p.sell_price;
      case 'margin': return marginPercent(p.cost_price, p.sell_price);
      case 'stock': return p.stock;
      case 'status': return STATUS_RANK[stockStatusLabel(p)];
    }
  };
  return products.slice().sort((a, b) => {
    const va = value(a), vb = value(b);
    const primary = typeof va === 'string' && typeof vb === 'string'
      ? compareText(va, vb)
      : Number(va) - Number(vb);
    if (primary !== 0) return primary * sign;
    return compareText(a.name, b.name) || compareText(a.category, b.category);
  });
}

export type SaleSortKey = 'created_at' | 'product_name' | 'qty' | 'unit_price' | 'total' | 'profit';
export type SortableSale = { product_name: string; qty: number; unit_cost: number; unit_price: number; total: number; created_at: string };

export function saleProfit(s: SortableSale): number {
  return (s.unit_price - s.unit_cost) * s.qty;
}

export function sortSales<T extends SortableSale>(sales: T[], sort: SortState<SaleSortKey>): T[] {
  const key = sort.key;
  if (!key) return sales.slice();
  const sign = sort.dir === 'desc' ? -1 : 1;
  const value = (s: T): number | string => {
    switch (key) {
      case 'created_at': return Date.parse(s.created_at);
      case 'product_name': return s.product_name;
      case 'qty': return s.qty;
      case 'unit_price': return s.unit_price;
      case 'total': return s.total;
      case 'profit': return saleProfit(s);
    }
  };
  return sales.slice().sort((a, b) => {
    const va = value(a), vb = value(b);
    const primary = typeof va === 'string' && typeof vb === 'string'
      ? compareText(va, vb)
      : Number(va) - Number(vb);
    if (primary !== 0) return primary * sign;
    return compareText(a.product_name, b.product_name) || Date.parse(a.created_at) - Date.parse(b.created_at);
  });
}

/* ---------- pulsa ---------- */

export type PulsaMath = { laba: number; modal: number };

// Suggested modal from the owner's laba percent (percent of selling price); the clerk can overwrite it.
export function pulsaAutofillModal(hargaJual: number, labaPercent: number): number {
  const price = Math.max(0, Math.round(hargaJual));
  const pct = Number.isFinite(labaPercent) ? Math.min(100, Math.max(0, labaPercent)) : 0;
  // Integer hundredths of a percent avoid float slips like 1500 * 2.3% = 34.499999... rounding to 34.
  const laba = Math.round((price * Math.round(pct * 100)) / 10000);
  return price - laba;
}

export function pulsaMath(hargaJual: number, modal: number): PulsaMath {
  const price = Math.max(0, Math.round(hargaJual));
  const cost = Math.max(0, Math.round(modal));
  return { laba: price - cost, modal: cost };
}

export function pulsaSale(saldo: number, hargaJual: number, modal: number): (PulsaMath & { saldoAfter: number }) | null {
  if (!Number.isFinite(saldo) || !Number.isFinite(hargaJual) || !Number.isFinite(modal)) return null;
  const price = Math.max(0, Math.round(hargaJual));
  const cost = Math.max(0, Math.round(modal));
  // Saldo pulsa is what the provider deducts (modal), not what the buyer pays.
  if (saldo < 0 || price < cost || cost > saldo) return null;
  return { laba: price - cost, modal: cost, saldoAfter: saldo - cost };
}

export function percentInput(next: string): string {
  return next;
}

export function parsePercent(raw: unknown): number | null {
  const text = String(raw ?? '').trim().replace(',', '.');
  if (!/^\d{1,3}(\.\d{1,2})?$/.test(text)) return null;
  const n = Number(text);
  if (!Number.isFinite(n) || n < 0 || n > 100) return null;
  return Math.round(n * 100) / 100;
}

export function percentOk(text: string): boolean {
  return parsePercent(text) !== null;
}

export function parseSaldo(raw: unknown): number | null {
  return parseRupiah(raw);
}

export const NEW_CATEGORY = '__new__';

export function resolveCategory(existing: string[], picked: string, newName: string): string | null {
  if (picked !== NEW_CATEGORY) return picked.trim() || null;
  const name = newName.trim();
  if (!name) return null;
  return existing.find((c) => c.toLowerCase() === name.toLowerCase()) ?? name;
}

export function parseSaleDate(raw: unknown, today: string): string | null {
  const text = String(raw ?? '').trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(text) || text > today) return null;
  const [y, m, d] = text.split('-').map(Number);
  const date = new Date(Date.UTC(y, m - 1, d));
  return date.getUTCFullYear() === y && date.getUTCMonth() === m - 1 && date.getUTCDate() === d ? text : null;
}
