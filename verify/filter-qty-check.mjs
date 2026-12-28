// 100x verify sibling of property-checks: the browser states of the stock filter and qty inputs,
// checked as pure functions of their inputs (the same functions StockManager.tsx and SaleForm.tsx import).
// Run: node verify/filter-qty-check.mjs
import { filterProducts, qtyInput, qtyOk, priceOk } from '../lib/pos-rules.ts';

const assert = (cond, msg) => { if (!cond) { console.error('FAIL ' + msg); process.exitCode = 1; } };

// status filters and combination with search/category
const products = [
  { id: 1, name: 'Telkomsel 10 GB', category: 'VOCER', active: true, stock: 5, min_stock: 3 },
  { id: 2, name: 'Indosat 5 GB', category: 'VOCER', active: true, stock: 2, min_stock: 3 },
  { id: 3, name: 'XL 3 GB', category: 'VOCER', active: false, stock: 9, min_stock: 3 },
  { id: 4, name: 'Kabel USB', category: 'AKSESORIS', active: true, stock: 0, min_stock: 1 },
];
const ids = (list) => list.map((p) => p.id).join(',');
const run = (opts) => filterProducts(products, { query: '', category: 'Semua', status: 'Semua', ...opts });
assert(ids(run({})) === '1,2,3,4', 'Semua shows all');
assert(ids(run({ status: 'Aktif' })) === '1,2,4', 'Aktif shows active rows');
assert(ids(run({ status: 'Nonaktif' })) === '3', 'Nonaktif shows inactive rows');
assert(ids(run({ status: 'Menipis' })) === '2,4', 'Menipis shows active low stock rows only');
assert(ids(run({ status: 'Menipis', query: 'kabel' })) === '4', 'search combines with status');
assert(ids(run({ status: 'Aktif', category: 'VOCER' })) === '1,2', 'category combines with status');
assert(ids(run({ status: 'Nonaktif', category: 'AKSESORIS' })) === '', 'non-matching combo is empty');
assert(ids(run({ status: 'Menipis', query: 'xl' })) === '', 'inactive low item is not Menipis');

// qty input accepts typed text, including clearing and first digit 2
assert(qtyInput('') === '', 'clearing qty keeps empty');
assert(qtyInput('2') === '2', 'typing 2 yields 2, not 12');
assert(qtyInput('0') === '0', 'typing 0 yields 0');
assert(qtyInput('12') === '12', 'typing 12 yields 12');
assert(qtyInput('-1') === '-1', 'negative text kept raw for editing');
assert(qtyInput('1.5') === '1.5', 'fraction text kept raw for editing');
assert(qtyInput('abc') === 'abc', 'text kept raw for editing');
assert(qtyOk('', undefined) === false, 'empty submit disabled');
assert(qtyOk('0', undefined) === false, 'zero submit disabled');
assert(qtyOk('2', undefined) === true, 'two allowed');
assert(qtyOk('2', 1) === false, 'over stock disallowed');
assert(qtyOk('12', undefined) === true, '12 allowed');

// price input accepts clearing and 0
assert(priceOk('0') === true, 'price 0 allowed');
assert(priceOk('1.5') === false, 'fraction price disables submit');
assert(priceOk('-5') === false, 'negative price disables submit');
assert(priceOk('5000') === true, 'price digits kept');
assert(priceOk('-5') === false, 'negative price rejected');
assert(priceOk('') === false, 'empty price disabled');

console.log(process.exitCode ? 'FAILED' : 'OK: all filter/qty assertions pass');
