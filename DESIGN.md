---
name: POS (Point of Sale) ADA CELL
description: Red-and-midnight counter POS design system for owner and employee roles.
colors:
  brand-red: "oklch(57.7% 0.245 27.325)"
  brand-red-hover: "oklch(50.5% 0.213 27.518)"
  brand-red-deep: "oklch(44.4% 0.177 26.899)"
  brand-red-bright: "oklch(63.7% 0.237 25.331)"
  brand-red-tint: "oklch(97.1% 0.013 17.38)"
  brand-red-tint-strong: "oklch(93.6% 0.032 17.717)"
  brand-red-border: "oklch(88.5% 0.062 18.334)"
  brand-red-on-dark: "oklch(70.4% 0.191 22.216)"
  midnight: "oklch(12.9% 0.042 264.695)"
  midnight-raised: "oklch(27.9% 0.041 260.031)"
  ink: "#0f172a"
  ink-label: "oklch(37.2% 0.044 257.287)"
  ink-muted: "oklch(44.6% 0.043 257.281)"
  ink-soft: "oklch(55.4% 0.046 257.417)"
  canvas: "#f1f5f9"
  surface: "#ffffff"
  line: "#e2e8f0"
  line-strong: "oklch(86.9% 0.022 252.894)"
  focus-ring: "#dc2626"
  success: "oklch(50.8% 0.118 165.612)"
  success-tint: "oklch(95% 0.052 163.051)"
  success-text: "oklch(43.2% 0.095 166.913)"
  warning: "oklch(55.5% 0.163 48.998)"
  warning-tint: "oklch(98.7% 0.022 95.277)"
  warning-border: "oklch(92.4% 0.12 95.746)"
  warning-text: "oklch(47.3% 0.137 46.201)"
  info-tint: "oklch(95.1% 0.026 236.824)"
  info-text: "oklch(44.3% 0.11 240.79)"
typography:
  display:
    fontFamily: "Rubik, ui-sans-serif, system-ui, sans-serif"
    fontSize: "1.875rem"
    fontWeight: 600
    lineHeight: 1.375
    letterSpacing: "-0.025em"
  headline:
    fontFamily: "Rubik, ui-sans-serif, system-ui, sans-serif"
    fontSize: "1.5rem"
    fontWeight: 600
    lineHeight: "2rem"
    letterSpacing: "-0.025em"
  stat:
    fontFamily: "Rubik, ui-sans-serif, system-ui, sans-serif"
    fontSize: "1.5rem"
    fontWeight: 600
    lineHeight: "2rem"
    letterSpacing: "-0.025em"
  title:
    fontFamily: "Rubik, ui-sans-serif, system-ui, sans-serif"
    fontSize: "0.875rem"
    fontWeight: 600
    lineHeight: "1.25rem"
  body:
    fontFamily: "Rubik, ui-sans-serif, system-ui, sans-serif"
    fontSize: "0.875rem"
    fontWeight: 400
    lineHeight: "1.25rem"
  label:
    fontFamily: "Rubik, ui-sans-serif, system-ui, sans-serif"
    fontSize: "0.75rem"
    fontWeight: 500
    lineHeight: "1rem"
    letterSpacing: "0.025em"
  micro:
    fontFamily: "Rubik, ui-sans-serif, system-ui, sans-serif"
    fontSize: "0.6875rem"
    fontWeight: 500
    lineHeight: "1rem"
rounded:
  md: "0.375rem"
  lg: "0.5rem"
  xl: "0.75rem"
  2xl: "1rem"
  full: "9999px"
spacing:
  "1": "0.25rem"
  "2": "0.5rem"
  "3": "0.75rem"
  "4": "1rem"
  "5": "1.25rem"
  "6": "1.5rem"
  "8": "2rem"
components:
  button-primary:
    backgroundColor: "{colors.brand-red}"
    textColor: "#ffffff"
    rounded: "{rounded.lg}"
    padding: "0 16px"
    height: "44px"
  button-primary-hover:
    backgroundColor: "{colors.brand-red-hover}"
  button-primary-disabled:
    backgroundColor: "{colors.brand-red-tint-strong}"
    textColor: "{colors.brand-red-deep}"
    rounded: "{rounded.lg}"
    padding: "0 16px"
    height: "44px"
  button-secondary:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.ink}"
    rounded: "{rounded.lg}"
    padding: "0 16px"
    height: "44px"
  input:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.ink}"
    rounded: "{rounded.lg}"
    padding: "0 12px"
    height: "44px"
  card:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.ink}"
    rounded: "{rounded.xl}"
  nav-item-active:
    backgroundColor: "{colors.brand-red}"
    textColor: "#ffffff"
    rounded: "{rounded.lg}"
    padding: "0 12px"
    height: "44px"
  badge-pulsa:
    backgroundColor: "{colors.info-tint}"
    textColor: "{colors.info-text}"
    rounded: "{rounded.full}"
    padding: "2px 8px"
  modal-surface:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.ink}"
    rounded: "{rounded.2xl}"
---

# Design System: POS (Point of Sale) ADA CELL

## Overview
**Creative North Star: "The Counter Ledger"**

POS ADA CELL is a counter tool first: a dark, fixed ledger rail frames a bright slate workbench where sales, stock, and money are read at a glance. The incumbent world pairs a midnight navy shell (`midnight`) with a soft grey canvas (`canvas`) and white paper-like cards (`surface`); there is no marketing chrome, illustration, or glassmorphism, only dense, legible operational information.

Red is the single brand accent and always means action or ownership: active destination, primary button, brand shop mark, focus ring. Status is spoken in tinted semantic colors instead of decorative color: emerald for profit and active stock, amber for pending corrections and low stock, sky for Pulsa / Kuota, red for destructive actions and warnings. Numbers are the hero: semibold, tight-tracked, and set in tabular numerals so rupiah columns and counts align.

Role boundaries are part of the visual language. Employee views strip owner-only money columns and pulsa settings entirely, replacing them with simpler permissions notes and correction requests; owner views add reports, history, cost price, and profit. Every screen is usable at the counter and on a phone: 44px controls, bottom-sheet modals, and list or card layouts below 1280px.

**Key Characteristics:**
- Midnight ledger rail (256px) with ADA Cell Red active state; light canvas with white surface cards.
- Rubik throughout with semibold tight-tracked headings and tabular numerals for money and counts.
- Flat hairline cards: 1px `line` border, 12px radius, `0 1px 2px rgba(15,23,42,0.04)` shadow.
- Semantic status tints: amber for pending and low stock, emerald for profit and active stock, sky for Pulsa, red for brand and danger.
- Touch-first mechanics: 44px minimum targets, visible red focus outlines, no horizontal page scroll at 390px or 1280px, and list or card views for tables below 1280px.

## Colors
A single vivid red carries brand and action over a disciplined slate neutral scale, with three semantic hues reserved for state.

### Primary
- **ADA Cell Red** (`brand-red`, oklch(57.7% 0.245 27.325)): primary buttons, active navigation destination, brand shop mark, and selected stock filter states.
- **Pressed Red** (`brand-red-hover`, oklch(50.5% 0.213 27.518)): hover and pressed state for primary buttons and active links.
- **Deep Red** (`brand-red-deep`, oklch(44.4% 0.177 26.899)): labels on disabled red-tinted buttons and high-emphasis danger text.
- **Signal Red** (`brand-red-bright`, oklch(63.7% 0.237 25.331)): 7-day revenue bars, form focus borders, and the soft glow on the login brand panel.
- **Red Wash** (`brand-red-tint`, oklch(97.1% 0.013 17.38)): selected summary cards and soft danger surfaces.
- **Red Chip** (`brand-red-tint-strong`, oklch(93.6% 0.032 17.717)) and **Red Border** (`brand-red-border`, oklch(88.5% 0.062 18.334)): icon-chip fills, demo badges, and alert or correction borders.
- **Red on Midnight** (`brand-red-on-dark`, oklch(70.4% 0.191 22.216)): potential revenue and accent icons on the midnight stock-value band.
- **Focus Red** (`focus-ring`, #dc2626): 2px keyboard focus outline with 2px offset on controls and links.

### Secondary
- **Profit Emerald** (`success`, oklch(50.8% 0.118 165.612); `success-tint`; `success-text`): net profit amounts and active stock badges.
- **Pending Amber** (`warning`, oklch(55.5% 0.163 48.998); `warning-tint`; `warning-border`; `warning-text`): pending corrections, low-stock badges, back-dated sale notices, and approval boxes.
- **Pulsa Sky** (`info-tint` and a soft `sky-50/60` wash with `sky-200` border; `info-text`): the Pulsa / Kuota badge, the pinned Pulsa / Kuota row in Stok Barang, and the pulsa mode panel in Kasir. Totals stay on neutral slate surfaces.

### Neutral
- **Midnight** (`midnight`, oklch(12.9% 0.042 264.695)): sidebar, mobile top bar, and the owner stock-value band. **Midnight Raised** (`midnight-raised`) handles sidebar hover, dividers, and avatar surfaces.
- **Ink** (`ink`, #0f172a): headings, primary copy, table totals, and button labels. **Ink Label** (`ink-label`) carries form labels and field-adjacent text; **Ink Muted** (`ink-muted`) carries secondary copy and supporting labels; **Ink Soft** (`ink-soft`) carries field captions, placeholder text, hints, and uppercase metadata.
- **Canvas** (`canvas`, #f1f5f9): app background. **Surface** (`surface`, #ffffff): cards, modals, inputs, and tables. **Line** (`line`) and **Line Strong** (`line-strong`) handle dividers, card borders, and input outlines.

### Named Rules
**The Red Is a Verb Rule.** Red marks what you can do, where you are, or what needs attention; never use it as a decorative wash without an action, selection, or warning behind it.
**The Semantic Tint Rule.** Profit is emerald, pending or low stock is amber, Pulsa is sky, and red is brand action or destructive warning; never swap these roles.

## Typography
**Display / Headline / Stat / Title / Body / Label Fonts:** Rubik, loaded through `next/font/google` as `--font-rubik` with `ui-sans-serif, system-ui, sans-serif` fallback. Rubik carries every interface role: headings are semibold and tightly tracked, body copy stays at 14px for counter density, and monospace is reserved for emails and demo credentials.

### Hierarchy
- **Display** (Rubik, 1.875rem, weight 600, line-height 1.375, tracking -0.025em): the login brand statement only.
- **Headline** (Rubik, 1.5rem, weight 600, line-height 2rem, tracking -0.025em): page titles such as `Halo, Owner`, `Kasir`, and `Laporan Penjualan`.
- **Stat** (Rubik, 1.5rem, weight 600, line-height 2rem, tracking -0.025em): KPI and stat-card values.
- **Title** (Rubik, 0.875rem, weight 600, line-height 1.25rem): card headers, modal titles, and section headings.
- **Body** (Rubik, 0.875rem, weight 400, line-height 1.25rem): table cells, form values, and explanatory copy; long-form guide copy relaxes to 1.625 line-height.
- **Label** (Rubik, 0.75rem, weight 500, line-height 1rem, tracking 0.025em): field labels, uppercase table headers and metric captions, badges, hints, and helper text.
- **Micro** (Rubik, 0.6875rem, weight 500, line-height 1rem): compact chart annotations, tab count bubbles, stat hints, and print summary labels.

### Named Rules
**The Tabular Numeral Rule.** Every rupiah amount, quantity, count, percentage, and time uses tabular numerals so columns and totals align down the page.
**The Tight Title Rule.** Negative tracking (-0.025em) belongs to display, headline, and stat values only; never apply it to body copy or labels.

## Layout
The app is a two-layer shell: a fixed 256px midnight sidebar from the `lg` breakpoint (1024px) upward, and a light main area capped at 1400px with 16px, 24px, then 32px padding across small, large, and extra-large screens. On phones the sidebar becomes a 288px left drawer behind a 56px midnight top bar; the drawer closes on link selection, Escape, or backdrop click. A hidden-until-focus "Lewati ke konten" skip link precedes the shell and targets `<main id="main" tabIndex={-1}>`. Route changes render a slate skeleton (`app/(app)/loading.tsx`) and pending links show a small spinner next to the link text.

Breakpoints follow Tailwind defaults: `sm` 640px, `md` 768px, `lg` 1024px, `xl` 1280px, and `2xl` 1536px. The `xl` breakpoint is the table boundary: at 1280px and wider, sales, stock, report, history, and dashboard data render as tables; below 1280px they render as divided lists or standalone cards with no horizontal page scroll. Stat cards use one column on phones and two columns from `sm`; dashboard and report sections open to two or three columns at `xl`. The login screen splits into two equal columns at `lg`, with a midnight brand panel on the left and a 448px-max form on the right.

Spacing follows a 4px base scale: 8px between closely related controls, 12px between form fields and compact grid gaps, 16px between page sections and stat cards, 20px for card bodies on larger screens, and 32px for main page padding at `lg`. At 1440px the shell is a 256px rail plus a 1120px content area with 16px gaps. Touchable controls are 44px high or keep a 44px hit area. Long-form guide text uses a two-column grid at `xl` with 64–70ch effective measure per card; guide sections carry `scroll-mt-20` so anchor links clear the 56px mobile bar. Long lists are bounded: Riwayat pages 50 rows, Kasir "Semua" pages 100 sales, and Stok Barang reveals 24 items per "Tampilkan lagi" step with a running count; Laporan has no implicit row cap, and its screen and print views run the same uncapped queries. On mobile, Riwayat collapses its filters behind a "Filter" disclosure showing the active-filter count; on desktop the filters are always visible. On mobile the dashboard owner view orders low-stock before the chart and stock-value band.

### Named Rules
**The 1280 Table Rule.** Tables are for wide screens only; below 1280px the same data becomes divided list rows or cards, never a horizontally scrolling page.
**The 44px Counter Rule.** Buttons, links styled as actions, inputs, selects, and switches are 44px tall or have a 44px hit area.

## Elevation & Depth
The system is flat and paper-like: surfaces sit on the canvas through tonal contrast, a 1px `line` border, and a barely visible hairline shadow. Only overlays carry substantial depth.

**Shadow Vocabulary**
- **Card hairline** (`0 1px 2px rgba(15,23,42,0.04)`): white cards, stat cards, stand-alone phone cards.
- **Drawer** (`0 20px 25px -5px rgb(0 0 0 / 0.1), 0 8px 10px -6px rgb(0 0 0 / 0.1)`): mobile navigation drawer.
- **Modal** (`0 25px 50px -12px rgb(0 0 0 / 0.25)`): modal panels over a 55% midnight scrim; the drawer scrim is 60%.

**The Border Lifts Rule.** On flat surfaces the 1px border and tonal step do the lifting; card shadows stay at or below 2px blur, and stronger shadows are reserved for overlays. No colored halos or hard offset shadows.

## Shapes
Corners are soft and functional, growing with the size of the surface: 6px (`rounded.md`) for compact approve or reject chips, 8px (`rounded.lg`) for buttons, inputs, nav items, selects, and icon buttons, 12px (`rounded.xl`) for cards, stat cards, notices, and standalone phone cards, 16px (`rounded.2xl`) for modals, and fully rounded (`rounded.full`) for badges, avatars, count bubbles, and toggle tracks. On phones modals become bottom sheets with 16px top corners only.

Borders are always full 1px outlines in `line`, `line-strong`, or a semantic tint border; there are no one-sided accent bars. Icons are Lucide line icons at 16–20px with a consistent stroke; filled or emoji icons never stand in for interface icons. The brand mark is a white store glyph in an 8px-rounded red square, 36px in the rail and 40–44px on login.

## Components
**Buttons.** Direct, confident, and always 44px tall. Primary buttons use `brand-red`, white labels, 8px corners, 16px horizontal padding, 14px medium text, and a 16–20px leading icon; hover is `brand-red-hover`, and disabled switches to `brand-red-tint-strong` with a `brand-red-deep` label and not-allowed cursor. Secondary buttons use a `surface` fill, `line-strong` border, `ink` label, and a soft canvas hover. Danger confirmation buttons share the primary red treatment. Row actions are 44px ghost buttons with a 16px icon plus a visible text label (`Edit`, `Hapus`, `Minta koreksi`, `Reset password`, `Nonaktifkan`, `Aktifkan`) in `ink-muted`, amber, or red with soft tint hovers; destructive confirms that end sessions or delete records always open a confirmation modal that restates the consequence, and deletes offer a 60-second `Urungkan hapus` re-insert on the success notice. Approve and reject chips inside correction boxes are 44px high, white on an amber-tinted border with emerald or red text, and show a spinner in the clicked row while pending; row errors render inside that row's amber box.

**Inputs and Fields.** Quiet, full-width, and 44px tall: `surface` background, 1px `line-strong` border, 8px corners, 12px horizontal padding, 14px `ink` text, and `ink-soft` placeholders. Textareas use 10px vertical padding and disable manual resize. Labels are 14px medium `ink-label`; helper text is 12px `ink-soft`; inline errors are 12px red text directly beneath the field. Focus swaps the border to `brand-red-bright` and adds a 2px red ring at 20% opacity without the browser's default outline. Error notices use a `brand-red-tint` surface with a `brand-red-border`; success notices use a soft emerald-tint surface with an emerald border. Date fields use the native picker.

**Cards.** Flat white sheets with 12px corners, a 1px `line` border, and the card hairline shadow. Card headers use 16–20px horizontal and 16px vertical padding with a bottom divider: 14px semibold title, 12px `ink-muted` subtitle, and optional right-aligned 44px actions. Card bodies use 16–20px padding. Cards never nest: phone list rows stay as divided rows inside their parent card, while the stock screen shows stand-alone 12px cards below a desktop-only table.

**Navigation and Shell.** The 256px midnight rail holds a brand block with `min-h-16 py-4` padding (the 64px close-button clearance applies only inside the mobile drawer), 44px navigation items with 8px corners and 12px horizontal padding, and a footer with avatar, name, role, a 44px `Panduan` link, and a 44px `Keluar` button. Primary destinations (`Ringkasan`, `Kasir / Transaksi`, `Stok Barang`, `Laporan`) sit above a labelled "Audit & pengaturan" divider holding `Riwayat` and `Pengaturan` for owners; `Panduan` lives in the footer so the rail stays at most five action rows per group. The `Kasir / Transaksi` link targets `/kasir?view=koreksi` while corrections are pending. Active items fill `brand-red` with white text; inactive items sit in muted slate text over `midnight-raised` hover. Pending counts use an amber pill with an accessible label. On phones the 56px midnight header carries a 44px menu button, the red shop tile, and the wordmark. The drawer traps focus, locks body scroll, closes on Escape or backdrop click, and returns focus to the menu button; `aria-controls` is present only while the drawer exists.

**Stat Cards and Data Bands.** Stat cards pair a 12px uppercase `ink-soft` label with a 36px tone icon chip, a 24px semibold tabular value, and a 12px `ink-muted` supporting line. Neutral chips use canvas grey, positive profit uses `success-tint` with emerald icon, and warnings use `brand-red-tint-strong` with red icon. The owner dashboard adds a midnight stock-value band with 20px padding, white modal value, and `brand-red-on-dark` potential revenue.

**Badges, Notices, and Correction Boxes.** Badges are fully rounded pills with 2px/8px padding and 12px medium text in neutral, emerald, amber, red, or sky pairs; status labels stay short and exact (`Aktif`, `Menipis`, `Habis`, `Pulsa`, `Owner`, `Karyawan`). Inline notices use 8px corners, 12px padding, and a 1px tint border. Pending corrections are amber-tinted boxes with an amber border, a badge, change lines, an optional reason, and 44px approve/reject actions that stack cleanly inside mobile rows.

**Modals.** Overlays are reserved for focused edit, delete, correction, product, and account tasks. On larger screens they are centered dialogs (448px default, 672px wide variant) with 16px corners; on phones they are bottom sheets with 16px top corners only. The sticky header uses translucent white with backdrop blur, a 14px semibold title, 12px subtitle, and a 44px close button. The scrim is midnight at 55%, body scroll is locked, focus moves to the first field and is trapped, Escape closes, and focus returns to the trigger. Destructive confirmations repeat the item, quantity, total, actor, and permanence of the action.

**Tables and Mobile Lists.** From 1280px data uses flat tables inside cards: 12px uppercase `ink-soft` headers on a soft slate header band, 12px vertical cell padding, hairline row dividers, soft row hover, right-aligned tabular money, and 44px sort buttons with arrow icons and `aria-sort`. Wide tables keep a minimum width and scroll horizontally inside their card container, never the page. Below 1280px dashboard, report, and history rows become divided list items inside the same card, while sales and stock use stacked rows or cards with two-column definition lists. Action buttons keep their 44px targets and visible labels, and no view requires horizontal page scrolling, including the print report wrapped in an overflow container at narrow widths. Period and history tabs are links, not incomplete ARIA tabs: the active one fills `brand-red` with white text and carries `aria-current="page"`; card and row summaries that belong to the active filter show filtered counts next to `Total` tab counters. Success notices use `role="status"` and sit next to the affected table or card.

**Forms and Validation.** The Kasir product picker is a combobox/listbox: rows are a fixed 64px so the 256px list ends on a row boundary, long names keep a `title`, a count line reads "Menampilkan N dari M barang", and keyboard arrows plus Enter choose a product before Enter can submit. Per-mode price and note drafts survive switching between Barang and Pulsa / Kuota. On phones the list collapses once a product is chosen, revealing a 44px "Ganti barang" control, and the submit button sticks to the bottom of the viewport. Placeholders use `ink-soft` or darker (at least `slate-500` on white) to hold 4.5:1 contrast. Unexpected server failures return a plain Indonesian fallback while the raw error is logged server-side; expired sessions redirect to `/login`, and `/login?next=<local path>` returns the user to the original page after sign-in.

## Do's and Don'ts
### Do:
- **Do** use `brand-red` only for primary action, active state, brand mark, focus ring, and destructive confirmation.
- **Do** keep every button, action link, input, select, and switch at a 44px height or hit area.
- **Do** use 8px corners for controls and 12px corners for surfaces; keep modal corners at 16px.
- **Do** set every rupiah amount, quantity, count, percentage, and time in tabular numerals.
- **Do** switch tables to divided lists or cards below 1280px and verify no horizontal page scroll at 390px and 1280px.
- **Do** show owner-only cost, pulsa saldo, and profit data only in owner views; employee views never receive those fields or columns.
- **Do** keep body and placeholder contrast at 4.5:1 or better, using `ink-soft` on white and `ink-muted` on tinted surfaces.
- **Do** keep headings semibold and tightly tracked while body copy stays regular at 14px.
### Don't:
- **Don't** use red as a decorative wash or swap the emerald, amber, and sky semantic roles.
- **Don't** nest cards inside cards or use one-sided colored accent bars.
- **Don't** add decorative colored halos or gradients outside the login brand panel.
- **Don't** use glassmorphism, hard offset shadows, pill-shaped primary buttons, or a second primary accent color.
- **Don't** use monospace as decoration, display serif faces, or a dark theme outside the midnight shell and data band.
- **Don't** reveal required data on hover only or use icon-only buttons without an accessible name.
