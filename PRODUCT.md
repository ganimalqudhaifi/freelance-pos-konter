# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Two roles at ADA CELL, a mobile phone and pulsa/quota counter (konter) in Indonesia:

- **Owner** — runs the business; records sales, manages stock and staff accounts, sees cost price (harga modal), profit (laba), and pulsa saldo and laba percent, approves correction requests, and reviews reports and history.
- **Karyawan (employee)** — serves customers and records day-to-day sales and stock; never sees product cost price, pulsa saldo, or pulsa laba percent in the page or the data sent to the browser, and cannot delete transactions.

Inferred from the repository: the owner also works the counter alongside employees, and the same app is used both at a computer and on a phone.

## Product Purpose

Point of Sale for selling mobile phones, accessories, and pulsa/quota: record sales, track stock and stock history, track pulsa saldo and profit, and give the owner accurate daily and ranged reports of revenue and profit. Success means the owner trusts the numbers: stock and profit per sale, pulsa saldo balance, and staff permissions all stay correct.

## Positioning

A role-scoped counter POS where owner-only cost and profit data (product modal, pulsa saldo, pulsa laba percent) never reaches an employee's browser, and pulsa/quota is sold from a tracked saldo with percentage-based profit alongside physical product stock, with every correction and deletion logged.

## Operating Context

- Interface and terminology are in Indonesian (Kasir, Stok Barang, Laba, Harga modal, Pulsa / Kuota, Riwayat, Laporan, Panduan, Pengaturan); money is shown in whole rupiah (Rp).
- Calendar days and sales periods follow Asia/Jakarta.
- Used daily at the counter for both routine sales and back-filling forgotten transactions (past dates allowed, future dates refused).
- Runs against a live Neon Postgres database; demo accounts and seed products exist for setup.
- Responsive: sidebar becomes a drawer on phones, tables become cards below 1280px without horizontal page scroll, touch targets 44px.

## Capabilities and Constraints

- **Kasir**: single-line sale (product or Pulsa / Kuota mode, qty, editable selling price, note, transaction date); tabbed sales list for Hari ini, Kemarin, and 7 Hari Terakhir (today plus previous 6 Jakarta days) with matching unit/revenue/profit totals; sortable columns.
- **Pulsa / Kuota**: owner sets saldo (whole rupiah >= 0) and laba percent (0–100, up to 2 decimals); a pulsa sale takes explicit harga jual and harga modal (harga jual > 0, harga jual >= modal, modal <= saldo); the laba percent only autofills modal from harga jual for the owner and stays editable; saldo drops by modal and profit = harga jual - modal; saldo can never go negative; pulsa sales are delete-only and deleting (or undoing the delete) restores the saldo used by that sale (old rows restore harga jual).
- **Stok Barang**: summary cards filter by status (Aktif dijual, Stok menipis, Stok habis); add/edit/delete products; owner-only harga modal; sortable columns; pinned Pulsa / Kuota row; employees can request a correction to pulsa settings that the owner approves or rejects (rejected if saldo changed since request).
- **Employee permissions**: owner toggle (default off) allows employees to edit sale qty/price/date/note; delete stays owner-only; every edit records editor and time; when off, employees submit correction requests that the owner approves or rejects; all logged in Riwayat.
- **Pengaturan**: owner toggles employee edit permission, manages employee accounts, resets passwords (ends that account's sessions), activates/deactivates accounts (not own).
- **Dashboard, Laporan, Riwayat, Panduan**: owner dashboard (today's sales/profit, low/out of stock, stock value, 7-day chart), date-ranged reports with print/PDF page, stock and activity history with filters, role-aware help page.
- **Technical constraints**: Next.js 16 App Router with Server Actions, React 19, Tailwind CSS v4, Neon Postgres via `@neondatabase/serverless`, bcryptjs, lucide-react; existing stack and flows must keep working; no new dependency unless asked.

## Brand Commitments

- Product name: **POS (Point of Sale) ADA CELL**.
- Indonesian-language interface with familiar counter terminology (Barang, Pulsa / Kuota, Harga modal, Harga jual, Laba, Saldo).
- Binding constraint recorded from the project brief: keep the existing red ADA CELL look (not expanded here).

## Evidence on Hand

- `scripts/items.json`: 127 seed products with name, category, modal, and selling price.
- `README.md`: feature description, migration notes, demo accounts (`owner@konter.test`, `karyawan@konter.test`).
- `verify/`: rule checks for filters, qty/price input, sorting, and pulsa math.
- Live Neon Postgres database in `.env.local` (credentials must never be printed).
- No testimonials, press, benchmarks, marketing copy, or logo files beyond `app/icon.svg` — do not fabricate them.

## Product Principles

1. Owner-only money data stays owner-only: product cost, pulsa saldo, and pulsa laba percent never appear in employee HTML, payloads, or responses. Pulsa modal entered at Kasir is visible to both roles.
2. Money and stock reconcile exactly: saldo never goes negative, deleting a pulsa sale returns its exact modal, stock never goes minus, and the server recomputes money values instead of trusting the client.
3. One counter-ready tool on computer and phone: Indonesian labels, whole rupiah, Jakarta calendar days, touch-friendly and readable on small screens.
4. Every sensitive change is accountable: edits, deletions, corrections, and pulsa settings changes are logged with actor and time.
5. Preserve existing flows and stack; extend rather than redesign unless explicitly asked.

## Accessibility & Inclusion

- Existing commitments in code: 44px touch targets, no horizontal page scroll at 390px and 1280px, visible focus outlines, reduced-motion support, card layouts for tables on narrow screens, and `aria-sort` on sortable headers.
- No formal accessibility standard (e.g. WCAG level) has been stated — undecided.
