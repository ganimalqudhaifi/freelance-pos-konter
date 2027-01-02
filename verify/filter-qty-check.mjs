// 100x verify sibling of property-checks: the browser states of the stock filter and qty inputs,
// checked as pure functions of their inputs (the same functions StockManager.tsx and SaleForm.tsx import).
// Run: node verify/filter-qty-check.mjs
import { filterProducts, qtyInput, qtyOk, priceInput, priceOk, parseSaleDate, resolveCategory, NEW_CATEGORY } from '../lib/pos-rules.ts';

const assert = (cond, msg) => { if (!cond) { console.error('FAIL ' + msg); process.exitCode = 1; } };

// status filters and combination with search/category
const products = [
  { id: 1, name: 'Telkomsel 10 GB', category: 'VOCER', stock: 5, min_stock: 3 },
  { id: 2, name: 'Indosat 5 GB', category: 'VOCER', stock: 2, min_stock: 3 },
  { id: 3, name: 'XL 3 GB', category: 'VOCER', stock: 9, min_stock: 3 },
  { id: 4, name: 'Kabel USB', category: 'AKSESORIS', stock: 0, min_stock: 1 },
];
const ids = (list) => list.map((p) => p.id).join(',');
const run = (opts) => filterProducts(products, { query: '', category: 'Semua', status: 'Semua', ...opts });
assert(ids(run({})) === '1,2,3,4', 'Semua shows all');
assert(ids(run({ status: 'Aktif' })) === '1,3', 'Aktif shows stock above minimum');
assert(ids(run({ status: 'Menipis' })) === '2', 'Menipis shows low stock above zero');
assert(ids(run({ status: 'Habis' })) === '4', 'Habis shows zero stock');
assert(ids(run({ status: 'Habis', query: 'kabel' })) === '4', 'search combines with status');
assert(ids(run({ status: 'Aktif', category: 'VOCER' })) === '1,3', 'category combines with status');
assert(ids(run({ status: 'Menipis', category: 'AKSESORIS' })) === '', 'non-matching combo is empty');
assert(ids(run({ status: 'Menipis', query: 'kabel' })) === '', 'zero-stock item is Habis, not Menipis');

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

// price input groups thousands as typed and accepts whole rupiah only
assert(priceInput('1000') === '1.000', 'thousand grouped');
assert(priceInput('10000') === '10.000', 'ten thousand grouped');
assert(priceInput('105000') === '105.000', 'hundred thousand grouped');
assert(priceInput('1000000') === '1.000.000', 'million grouped');
assert(priceInput('1.000') === '1.000', 'already grouped stays');
assert(priceInput('Rp 5.000') === '5.000', 'pasted text keeps digits');
assert(priceInput('0005') === '5', 'leading zeros dropped');
assert(priceInput('0') === '0', 'zero stays');
assert(priceInput('') === '', 'empty stays empty');
assert(priceOk('0') === true, 'price 0 allowed');
assert(priceOk('1.5') === false, 'fraction price disables submit');
assert(priceOk('-5') === false, 'negative price disables submit');
assert(priceOk('5000') === true, 'plain price digits kept');
assert(priceOk('5.000') === true, 'grouped price allowed');
assert(priceOk('1.000.000') === true, 'grouped million allowed');
assert(priceOk('1.00') === false, 'bad grouping rejected');
assert(priceOk('01.000') === false, 'leading-zero grouping rejected');
assert(priceOk('') === false, 'empty price disabled');

// sale date: real calendar past/today only, future and invalid rejected
assert(parseSaleDate('2027-01-02', '2027-01-02') === '2027-01-02', 'today accepted');
assert(parseSaleDate('2026-12-26', '2027-01-02') === '2026-12-26', 'past date accepted');
assert(parseSaleDate('2027-01-03', '2027-01-02') === null, 'future date rejected');
assert(parseSaleDate('2026-02-30', '2027-01-02') === null, 'impossible date rejected');
assert(parseSaleDate('02/01/2027', '2027-01-02') === null, 'wrong format rejected');
assert(parseSaleDate('', '2027-01-02') === null, 'empty date rejected');

// category picker: existing category or new name, duplicate new name maps to existing
assert(resolveCategory(['VOCER', 'AKSESORIS'], 'VOCER', '') === 'VOCER', 'existing category picked');
assert(resolveCategory(['VOCER', 'AKSESORIS'], NEW_CATEGORY, '  VOUCHER  ') === 'VOUCHER', 'new category trimmed');
assert(resolveCategory(['VOCER', 'AKSESORIS'], NEW_CATEGORY, 'vocer') === 'VOCER', 'duplicate new category reuses existing');
assert(resolveCategory(['VOCER'], NEW_CATEGORY, '   ') === null, 'blank new category rejected');
assert(resolveCategory([], '', '') === null, 'missing category rejected');

console.log(process.exitCode ? 'FAILED' : 'OK: all filter/qty assertions pass');
