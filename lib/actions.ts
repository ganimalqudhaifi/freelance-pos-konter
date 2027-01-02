'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { cookies } from 'next/headers';
import bcrypt from 'bcryptjs';
import {
  sql, requireUser, requireOwner, verifyLogin, createSession,
  allowEmployeeEditSales, getPulsaSettings, logActivity, rupiah, pendingCorrectionCount, pendingPulsaCorrectionCount, SessionUser,
} from './db';
import { parseQty, parseSaldo, parsePercent, parseSaleDate, pulsaSale } from './pos-rules';
import { safeNextPath } from './safe-next';

const TZ = 'Asia/Jakarta';
const todayJakarta = () => new Date().toLocaleDateString('en-CA', { timeZone: TZ });

type Result = { ok: true; message?: string } | { ok: false; error: string };

function fail(e: unknown): Result {
  const msg = e instanceof Error ? e.message : '';
  if (msg === 'UNAUTHENTICATED') redirect('/login');
  if (msg === 'FORBIDDEN') return { ok: false, error: 'Hanya owner yang bisa melakukan ini.' };
  console.error(e);
  return { ok: false, error: 'Terjadi kesalahan pada server. Coba lagi.' };
}

function refresh() {
  revalidatePath('/', 'layout');
}

/* ---------- auth ---------- */

export async function loginAction(_prev: Result | null, formData: FormData): Promise<Result> {
  const email = String(formData.get('email') || '');
  const password = String(formData.get('password') || '');
  if (!email || !password) return { ok: false, error: 'Email dan password wajib diisi.' };
  const user = await verifyLogin(email, password);
  if (!user) return { ok: false, error: 'Email atau password salah.' };
  await createSession(user.id);
  redirect(safeNextPath(String(formData.get('next') || '')));
}

export async function logoutAction() {
  const token = (await cookies()).get('pos_session')?.value;
  if (token) await sql`DELETE FROM sessions WHERE token = ${token}`;
  (await cookies()).delete('pos_session');
  redirect('/login');
}

/* ---------- settings ---------- */

export async function setEmployeeEditAction(enabled: boolean): Promise<Result> {
  try {
    const u = await requireOwner();
    await sql`
      INSERT INTO settings (key, value, updated_at) VALUES ('allow_employee_edit_sales', ${String(enabled)}, now())
      ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_at = now()`;
    await logActivity(u, 'ubah_izin', `Izin karyawan mengubah transaksi: ${enabled ? 'AKTIF' : 'NONAKTIF'}`);
    refresh();
    return { ok: true, message: enabled ? 'Karyawan sekarang bisa mengubah transaksi.' : 'Karyawan tidak bisa mengubah transaksi.' };
  } catch (e) { return fail(e); }
}

export async function createStaffAction(formData: FormData): Promise<Result> {
  try {
    const u = await requireOwner();
    const name = String(formData.get('name') || '').trim();
    const email = String(formData.get('email') || '').trim().toLowerCase();
    const password = String(formData.get('password') || '');
    const passwordConfirm = String(formData.get('password_confirm') || '');
    if (!name) return { ok: false, error: 'Nama wajib diisi.' };
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return { ok: false, error: 'Email tidak valid.' };
    if (password.length < 8) return { ok: false, error: 'Password minimal 8 karakter.' };
    if (password !== passwordConfirm) return { ok: false, error: 'Password dan konfirmasi tidak sama.' };
    const exists = (await sql`SELECT id FROM users WHERE lower(email) = ${email}`)[0];
    if (exists) return { ok: false, error: 'Email sudah terdaftar.' };
    await sql`
      INSERT INTO users (email, name, password_hash, role, active)
      VALUES (${email}, ${name}, ${bcrypt.hashSync(password, 10)}, 'employee', TRUE)`;
    await logActivity(u, 'tambah_akun', `Akun karyawan ${name} (${email})`);
    refresh();
    return { ok: true, message: `Akun ${name} dibuat.` };
  } catch (e) { return fail(e); }
}

export async function resetStaffPasswordAction(formData: FormData): Promise<Result> {
  try {
    const u = await requireOwner();
    const id = Number(formData.get('id') || 0);
    const password = String(formData.get('password') || '');
    const passwordConfirm = String(formData.get('password_confirm') || '');
    if (!id) return { ok: false, error: 'Akun tidak valid.' };
    if (password.length < 8) return { ok: false, error: 'Password minimal 8 karakter.' };
    if (password !== passwordConfirm) return { ok: false, error: 'Password dan konfirmasi tidak sama.' };
    const target = (await sql`SELECT id, name FROM users WHERE id = ${id}`)[0];
    if (!target) return { ok: false, error: 'Akun tidak ditemukan.' };
    await sql`UPDATE users SET password_hash = ${bcrypt.hashSync(password, 10)} WHERE id = ${id}`;
    await sql`DELETE FROM sessions WHERE user_id = ${id} AND user_id <> ${u.id}`;
    await logActivity(u, 'reset_password', `Password akun ${target.name} direset`);
    refresh();
    return { ok: true, message: `Password ${target.name} diperbarui.` };
  } catch (e) { return fail(e); }
}

export async function setStaffActiveAction(id: number, active: boolean): Promise<Result> {
  try {
    const u = await requireOwner();
    if (!id) return { ok: false, error: 'Akun tidak valid.' };
    if (id === u.id && !active) return { ok: false, error: 'Tidak bisa menonaktifkan akun sendiri.' };
    const rows = await sql`UPDATE users SET active = ${active} WHERE id = ${id} RETURNING name, role`;
    if (!rows[0]) return { ok: false, error: 'Akun tidak ditemukan.' };
    if (!active) await sql`DELETE FROM sessions WHERE user_id = ${id}`;
    await logActivity(u, 'ubah_status_akun', `Akun ${rows[0].name} (${rows[0].role}) ${active ? 'diaktifkan' : 'dinonaktifkan'}`);
    refresh();
    return { ok: true, message: active ? `Akun ${rows[0].name} diaktifkan.` : `Akun ${rows[0].name} dinonaktifkan.` };
  } catch (e) { return fail(e); }
}

export async function setPulsaSettingsAction(formData: FormData): Promise<Result> {
  try {
    const u = await requireOwner();
    const saldo = parseSaldo(formData.get('saldo'));
    const labaPercent = parsePercent(formData.get('laba_percent'));
    if (saldo === null) return { ok: false, error: 'Saldo pulsa harus rupiah bulat 0 atau lebih.' };
    if (labaPercent === null) return { ok: false, error: 'Laba harus 0 sampai 100 persen (maksimal 2 desimal).' };
    // Version check: a sale landing while the modal is open must not be overwritten by the stale saldo.
    const version = String(formData.get('version') || '');
    if (!version) return { ok: false, error: 'Muat ulang halaman lalu coba lagi.' };
    const row = (await sql`
      UPDATE pulsa_settings SET saldo = ${saldo}::bigint, laba_percent = ${labaPercent}, updated_at = now(),
        correction_saldo = NULL, correction_laba_percent = NULL, correction_note = NULL,
        correction_base_updated_at = NULL, correction_requested_by_name = NULL, correction_requested_at = NULL
      WHERE id = 1 AND updated_at = ${version}::timestamptz
      RETURNING id`)[0];
    if (!row) return { ok: false, error: 'Saldo pulsa sudah berubah (ada penjualan baru). Tutup lalu buka lagi pengaturan pulsa.' };
    await logActivity(u, 'ubah_pulsa', `Saldo pulsa ${rupiah(saldo)}, laba ${labaPercent.toLocaleString('id-ID', { maximumFractionDigits: 2 })}%`);
    refresh();
    return { ok: true, message: 'Pengaturan pulsa tersimpan.' };
  } catch (e) { return fail(e); }
}

/* ---------- products ---------- */

export async function upsertProductAction(formData: FormData): Promise<Result> {
  try {
    const u = await requireUser();
    const isOwner = u.role === 'owner';
    const id = Number(formData.get('id') || 0);
    const name = String(formData.get('name') || '').trim();
    const category = String(formData.get('category') || 'Lainnya').trim() || 'Lainnya';
    const inputCost = Math.max(0, Math.round(Number(formData.get('cost_price') || 0)));
    const sell = Math.max(0, Math.round(Number(formData.get('sell_price') || 0)));
    const stock = Math.max(0, Math.round(Number(formData.get('stock') || 0)));
    const minStock = Math.max(0, Math.round(Number(formData.get('min_stock') || 3)));
    if (!name) return { ok: false, error: 'Nama barang wajib diisi.' };
    if (sell < 0 || inputCost < 0) return { ok: false, error: 'Harga tidak valid.' };

    if (id > 0) {
      const old = (await sql`SELECT stock, name, cost_price FROM products WHERE id = ${id}`)[0];
      if (!old) return { ok: false, error: 'Barang tidak ditemukan.' };
      const cost = isOwner ? inputCost : Number(old.cost_price);
      await sql`
        UPDATE products SET name=${name}, category=${category},
          cost_price=${cost}, sell_price=${sell}, stock=${stock}, min_stock=${minStock}, updated_at=now()
        WHERE id=${id}`;
      if (old.stock !== stock) {
        await sql`
          INSERT INTO stock_movements (product_id, product_name, kind, qty, stock_before, stock_after, note, actor_id, actor_name)
          VALUES (${id}, ${name}, 'adjust', ${stock - Number(old.stock)}, ${old.stock}, ${stock}, ${`Edit barang (${isOwner ? 'owner' : u.name})`}, ${u.id}, ${u.name})`;
      }
      const marginLog = isOwner ? `modal ${cost}, ` : '';
      await logActivity(u, 'edit_barang', `${name}: ${marginLog}jual ${sell}, stok ${old.stock} -> ${stock}`);
    } else {
      const cost = isOwner ? inputCost : 0;
      const rows = await sql`
        INSERT INTO products (name, category, cost_price, sell_price, stock, min_stock)
        VALUES (${name}, ${category}, ${cost}, ${sell}, ${stock}, ${minStock})
        RETURNING id`;
      await sql`
        INSERT INTO stock_movements (product_id, product_name, kind, qty, stock_before, stock_after, note, actor_id, actor_name)
        VALUES (${rows[0].id}, ${name}, 'create', ${stock}, 0, ${stock}, 'Barang baru', ${u.id}, ${u.name})`;
      const marginLog = isOwner ? `modal ${cost}, ` : '';
      await logActivity(u, 'tambah_barang', `${name}: ${marginLog}jual ${sell}, stok ${stock}`);
    }
    refresh();
    return { ok: true, message: 'Barang tersimpan.' };
  } catch (e) { return fail(e); }
}

export type ProductSnapshot = {
  name: string; category: string; cost_price: number; sell_price: number; stock: number; min_stock: number;
};

export async function restoreProductAction(snapshot: ProductSnapshot): Promise<Result> {
  try {
    const u = await requireOwner();
    const name = String(snapshot.name || '').trim();
    const category = String(snapshot.category || 'Lainnya').trim() || 'Lainnya';
    const cost = Math.max(0, Math.round(Number(snapshot.cost_price) || 0));
    const sell = Math.max(0, Math.round(Number(snapshot.sell_price) || 0));
    const stock = Math.max(0, Math.round(Number(snapshot.stock) || 0));
    const minStock = Math.max(0, Math.round(Number(snapshot.min_stock) || 0));
    if (!name) return { ok: false, error: 'Nama barang tidak valid.' };
    const rows = await sql`
      INSERT INTO products (name, category, cost_price, sell_price, stock, min_stock)
      VALUES (${name}, ${category}, ${cost}, ${sell}, ${stock}, ${minStock})
      RETURNING id`;
    await sql`
      INSERT INTO stock_movements (product_id, product_name, kind, qty, stock_before, stock_after, note, actor_id, actor_name)
      VALUES (${rows[0].id}, ${name}, 'create', ${stock}, 0, ${stock}, 'Pulihkan barang', ${u.id}, ${u.name})`;
    await logActivity(u, 'pulihkan_barang', `${name}: modal ${cost}, jual ${sell}, stok ${stock} dipulihkan`);
    refresh();
    return { ok: true, message: `Barang ${name} dipulihkan.` };
  } catch (e) { return fail(e); }
}

export async function deleteProductAction(id: number): Promise<Result> {
  try {
    const u = await requireUser();
    if (!id) return { ok: false, error: 'Barang tidak valid.' };
    const rows = await sql`DELETE FROM products WHERE id=${id} RETURNING name, stock`;
    if (!rows[0]) return { ok: false, error: 'Barang tidak ditemukan.' };
    await logActivity(u, 'hapus_barang', `${rows[0].name} dihapus (stok ${rows[0].stock})`);
    refresh();
    return { ok: true, message: `Barang ${rows[0].name} dihapus.` };
  } catch (e) { return fail(e); }
}

/* ---------- sales ---------- */

export async function createSaleAction(formData: FormData): Promise<Result> {
  try {
    const u = await requireUser();
    const note = String(formData.get('note') || '').trim();
    const today = todayJakarta();
    const saleDate = parseSaleDate(formData.get('sale_date'), today);
    if (!saleDate) return { ok: false, error: 'Tanggal transaksi tidak valid atau berada di masa depan.' };
    const dateLog = saleDate === today ? '' : `, tanggal transaksi ${saleDate}`;
    const dateMessage = saleDate === today ? '' : ` untuk tanggal ${saleDate}`;
    if (String(formData.get('kind') || '') === 'pulsa') {
      const price = parseSaldo(formData.get('unit_price'));
      const modal = parseSaldo(formData.get('unit_cost'));
      if (price === null || price <= 0) return { ok: false, error: 'Harga jual pulsa harus rupiah bulat lebih dari 0.' };
      if (modal === null) return { ok: false, error: 'Harga modal pulsa harus rupiah bulat 0 atau lebih.' };
      if (price < modal) return { ok: false, error: 'Harga jual tidak boleh lebih kecil dari harga modal.' };
      const settings = await getPulsaSettings();
      const pulsa = pulsaSale(settings.saldo, price, modal);
      if (!pulsa) return { ok: false, error: 'Saldo pulsa tidak cukup.' };
      const rows = await sql`
        WITH upd AS (
          UPDATE pulsa_settings SET saldo = saldo - ${pulsa.modal}::bigint, updated_at = now()
          WHERE id = 1 AND saldo >= ${pulsa.modal}::bigint
          RETURNING saldo::bigint AS saldo_after
        ), ins AS (
          INSERT INTO sales (product_id, product_name, qty, unit_cost, unit_price, total, note, created_by, created_by_name, is_pulsa, pulsa_saldo_used, created_at)
          SELECT NULL, 'Pulsa / Kuota', 1, ${pulsa.modal}, ${price}, ${price}, ${note}, ${u.id}, ${u.name}, TRUE, ${pulsa.modal},
            (${saleDate}::date + (now() AT TIME ZONE ${TZ})::time) AT TIME ZONE ${TZ}
          FROM upd
          RETURNING id
        )
        SELECT ins.id, upd.saldo_after FROM ins, upd`;
      if (!rows[0]) return { ok: false, error: 'Saldo pulsa tidak cukup.' };
      await logActivity(u, 'catat_penjualan', `Pulsa / Kuota ${rupiah(price)} (modal ${rupiah(pulsa.modal)}, laba ${rupiah(pulsa.laba)}, saldo ${rupiah(Number(rows[0].saldo_after))}) (transaksi #${rows[0].id})${dateLog}${note ? `, catatan: ${note}` : ''}`);
      refresh();
      return { ok: true, message: `Transaksi #${rows[0].id} tersimpan${dateMessage}.` };
    }
    const productId = Number(formData.get('product_id') || 0);
    const qty = parseQty(formData.get('qty'));
    const priceRaw = formData.get('unit_price');
    if (!productId) return { ok: false, error: 'Pilih barang dulu.' };
    if (qty === null) return { ok: false, error: 'Jumlah harus lebih dari 0.' };

    const prod = (await sql`SELECT id, name, sell_price FROM products WHERE id=${productId}`)[0];
    if (!prod) return { ok: false, error: 'Barang tidak ditemukan.' };
    const price = priceRaw !== null && String(priceRaw).trim() !== ''
      ? Math.max(0, Math.round(Number(priceRaw))) : Number(prod.sell_price);
    if (Number.isNaN(price)) return { ok: false, error: 'Harga jual tidak valid.' };

    const rows = await sql`
      WITH upd AS (
        UPDATE products SET stock = stock - ${qty}, updated_at = now()
        WHERE id = ${productId} AND stock >= ${qty}
        RETURNING id, name, cost_price, stock AS stock_after
      ), ins AS (
        INSERT INTO sales (product_id, product_name, qty, unit_cost, unit_price, total, note, created_by, created_by_name, created_at)
        SELECT id, name, ${qty}, cost_price, ${price}, ${price * qty}, ${note}, ${u.id}, ${u.name},
          (${saleDate}::date + (now() AT TIME ZONE ${TZ})::time) AT TIME ZONE ${TZ} FROM upd
        RETURNING id, product_id, product_name, qty
      ), mv AS (
        INSERT INTO stock_movements (product_id, product_name, kind, qty, stock_before, stock_after, note, actor_id, actor_name)
        SELECT upd.id, upd.name, 'sale', ${-qty}, upd.stock_after + ${qty}, upd.stock_after, 'Penjualan #' || ins.id, ${u.id}, ${u.name} FROM upd, ins
      )
      SELECT ins.id FROM ins`;
    if (!rows[0]) return { ok: false, error: `Stok ${prod.name} tidak cukup.` };
    await logActivity(u, 'catat_penjualan', `${prod.name} x${qty} @ ${price} = ${price * qty} (transaksi #${rows[0].id})${dateLog}${note ? `, catatan: ${note}` : ''}`);
    refresh();
    return { ok: true, message: `Transaksi #${rows[0].id} tersimpan${dateMessage}.` };
  } catch (e) { return fail(e); }
}

async function canEditSales(user: SessionUser): Promise<boolean> {
  if (user.role === 'owner') return true;
  return allowEmployeeEditSales();
}

async function applySaleUpdate(
  u: SessionUser, input: { id: number; qty: number; price: number; note: string; saleDate: string },
) {
  const { id, qty, price, note, saleDate } = input;
  const sale = (await sql`
    SELECT id, product_id, product_name, qty, unit_price, total, note, is_pulsa,
           to_char((created_at AT TIME ZONE ${TZ})::date, 'YYYY-MM-DD') AS sale_date
    FROM sales WHERE id=${id}`)[0];
  if (!sale) return { ok: false as const, error: 'Transaksi tidak ditemukan.' };
  if (sale.is_pulsa) return { ok: false as const, error: 'Transaksi pulsa tidak bisa diedit. Hapus lalu catat ulang agar saldo kembali.' };
  if (!sale.product_id) return { ok: false as const, error: 'Barang sudah dihapus, transaksi ini tidak bisa diubah.' };
  const delta = Number(sale.qty) - qty; // positive = stock returns to shelf
  const rows = await sql`
    WITH upd AS (
      UPDATE products SET stock = stock + ${delta}, updated_at = now()
      WHERE id = ${sale.product_id} AND stock + ${delta} >= 0
      RETURNING id, name, stock AS stock_after
    ), s AS (
      UPDATE sales SET qty=${qty}, unit_price=${price}, total=${price * qty}, note=${note},
        created_at=((${saleDate}::date + (created_at AT TIME ZONE ${TZ})::time) AT TIME ZONE ${TZ}),
        edited_at=now(), edited_by=${u.id}, edited_by_name=${u.name},
        correction_note=NULL, correction_qty=NULL, correction_unit_price=NULL, correction_sale_date=NULL,
        correction_new_note=NULL, correction_requested_by_name=NULL, correction_requested_at=NULL
      WHERE id=${id} AND EXISTS (SELECT 1 FROM upd)
      RETURNING id
    ), mv AS (
      INSERT INTO stock_movements (product_id, product_name, kind, qty, stock_before, stock_after, note, actor_id, actor_name)
      SELECT upd.id, upd.name, 'sale_edit', ${delta}, upd.stock_after - ${delta}, upd.stock_after, 'Edit transaksi #' || s.id, ${u.id}, ${u.name} FROM upd, s
    )
    SELECT s.id FROM s`;
  if (!rows[0]) return { ok: false as const, error: 'Stok tidak cukup untuk perubahan jumlah ini.' };
  return { ok: true as const, sale };
}

function parseSaleEditFields(formData: FormData):
  | { ok: false; error: string }
  | { ok: true; id: number; qty: number; price: number; note: string; saleDate: string } {
  const id = Number(formData.get('id') || 0);
  const qty = parseQty(formData.get('qty'));
  const price = Math.max(0, Math.round(Number(formData.get('unit_price') || 0)));
  const note = String(formData.get('note') || '').trim();
  if (!id || qty === null) return { ok: false, error: 'Jumlah harus lebih dari 0.' };
  const saleDate = parseSaleDate(formData.get('sale_date'), todayJakarta());
  if (!saleDate) return { ok: false, error: 'Tanggal transaksi tidak valid atau berada di masa depan.' };
  return { ok: true, id, qty, price, note, saleDate };
}

export async function updateSaleAction(formData: FormData): Promise<Result> {
  try {
    const u = await requireUser();
    if (!(await canEditSales(u))) {
      return { ok: false, error: 'Izin mengubah transaksi sedang dinonaktifkan oleh owner.' };
    }
    const fields = parseSaleEditFields(formData);
    if (!fields.ok) return { ok: false, error: fields.error };
    const { id, qty, price, note, saleDate } = fields;
    const res = await applySaleUpdate(u, { id, qty, price, note, saleDate });
    if (!res.ok) return { ok: false, error: res.error };
    const { sale } = res;
    const dateLog = sale.sale_date === saleDate ? '' : `, tanggal ${sale.sale_date} -> ${saleDate}`;
    await logActivity(u, 'edit_transaksi', `#${id} ${sale.product_name}: qty ${sale.qty} -> ${qty}, harga ${sale.unit_price} -> ${price}, total ${sale.total} -> ${price * qty}${dateLog}${note ? `, catatan: ${note}` : ''}`);
    refresh();
    return { ok: true, message: `Transaksi #${id} diperbarui.` };
  } catch (e) { return fail(e); }
}

export async function deleteSaleAction(id: number): Promise<Result> {
  try {
    const u = await requireOwner();
    const sale = (await sql`SELECT id, product_id, product_name, qty, unit_cost, unit_price, total, is_pulsa FROM sales WHERE id=${id}`)[0];
    if (!sale) return { ok: false, error: 'Transaksi tidak ditemukan.' };
    if (sale.is_pulsa) {
      // Old pulsa sales (before explicit modal) deducted unit_price; new ones record pulsa_saldo_used.
      const rows = await sql`
        WITH del AS (
          DELETE FROM sales WHERE id = ${id} AND is_pulsa = TRUE
          RETURNING id, product_name, unit_price, coalesce(pulsa_saldo_used, unit_price)::bigint AS saldo_used
        ), upd AS (
          UPDATE pulsa_settings SET saldo = saldo + (SELECT saldo_used FROM del), updated_at = now()
          WHERE id = 1 AND EXISTS (SELECT 1 FROM del)
          RETURNING saldo::bigint AS saldo_after
        )
        SELECT del.id, del.product_name, del.unit_price, del.saldo_used, upd.saldo_after FROM del LEFT JOIN upd ON TRUE`;
      if (!rows[0]) return { ok: false, error: 'Transaksi tidak ditemukan.' };
      const used = Number(rows[0].saldo_used);
      await logActivity(u, 'hapus_transaksi', `#${id} ${rows[0].product_name} ${rupiah(Number(rows[0].unit_price))} dihapus, saldo pulsa dikembalikan ${rupiah(used)} (saldo ${rows[0].saldo_after != null ? rupiah(Number(rows[0].saldo_after)) : '-'})`);
      refresh();
      return { ok: true, message: `Transaksi #${id} dihapus, saldo pulsa dikembalikan.` };
    }
    if (sale.product_id) {
      await sql`
        WITH upd AS (
          UPDATE products SET stock = stock + ${sale.qty}, updated_at = now()
          WHERE id = ${sale.product_id}
          RETURNING id, name, stock AS stock_after
        ), mv AS (
          INSERT INTO stock_movements (product_id, product_name, kind, qty, stock_before, stock_after, note, actor_id, actor_name)
          SELECT id, name, 'sale_void', ${sale.qty}, stock_after - ${sale.qty}, stock_after, 'Hapus transaksi #' || ${id}, ${u.id}, ${u.name} FROM upd
        )
        SELECT id FROM upd`;
    }
    await sql`DELETE FROM sales WHERE id=${id}`;
    await logActivity(u, 'hapus_transaksi', `#${id} ${sale.product_name} x${sale.qty} @ ${sale.unit_price} = ${sale.total} dihapus`);
    refresh();
    return { ok: true, message: `Transaksi #${id} dihapus${sale.product_id ? ', stok dikembalikan.' : '.'}` };
  } catch (e) { return fail(e); }
}

export type SaleSnapshot = {
  product_id: number | null; product_name: string; qty: number; unit_cost: number;
  unit_price: number; total: number; note: string; created_by_name: string; created_at: string; is_pulsa: boolean;
  pulsa_saldo_used?: number | null;
};

export async function restoreSaleAction(snapshot: SaleSnapshot): Promise<Result> {
  try {
    const u = await requireOwner();
    const name = String(snapshot.product_name || '').trim();
    const qty = Math.max(1, Math.round(Number(snapshot.qty) || 0));
    const cost = Math.max(0, Math.round(Number(snapshot.unit_cost) || 0));
    const price = Math.max(0, Math.round(Number(snapshot.unit_price) || 0));
    const total = Math.max(0, Math.round(Number(snapshot.total) || price * qty));
    const note = String(snapshot.note || '').trim();
    const creator = String(snapshot.created_by_name || '').trim() || u.name;
    const when = new Date(snapshot.created_at);
    if (!name || !qty || !price || Number.isNaN(when.getTime())) return { ok: false, error: 'Data transaksi tidak valid.' };
    const iso = when.toISOString();
    if (snapshot.is_pulsa) {
      const used = snapshot.pulsa_saldo_used != null ? Math.max(0, Math.round(Number(snapshot.pulsa_saldo_used))) : price;
      const rows = await sql`
        WITH upd AS (
          UPDATE pulsa_settings SET saldo = saldo - ${used}::bigint, updated_at = now()
          WHERE id = 1 AND saldo >= ${used}::bigint
          RETURNING id
        ), ins AS (
          INSERT INTO sales (product_id, product_name, qty, unit_cost, unit_price, total, note, created_by, created_by_name, is_pulsa, pulsa_saldo_used, created_at)
          SELECT NULL, 'Pulsa / Kuota', ${qty}, ${cost}, ${price}, ${total}, ${note}, ${u.id}, ${creator}, TRUE, ${used}, ${iso}::timestamptz
          FROM upd
          RETURNING id
        )
        SELECT ins.id FROM ins`;
      if (!rows[0]) return { ok: false, error: 'Saldo pulsa tidak cukup untuk memulihkan transaksi ini.' };
      await logActivity(u, 'pulihkan_transaksi', `#${rows[0].id} Pulsa / Kuota ${rupiah(price)} dipulihkan`);
      refresh();
      return { ok: true, message: `Transaksi #${rows[0].id} dipulihkan.` };
    }
    const productId = snapshot.product_id ? Number(snapshot.product_id) : null;
    if (productId) {
      const rows = await sql`
        WITH upd AS (
          UPDATE products SET stock = stock - ${qty}, updated_at = now()
          WHERE id = ${productId} AND stock >= ${qty}
          RETURNING id, name, stock AS stock_after
        ), ins AS (
          INSERT INTO sales (product_id, product_name, qty, unit_cost, unit_price, total, note, created_by, created_by_name, created_at)
          SELECT upd.id, ${name}, ${qty}, ${cost}, ${price}, ${total}, ${note}, ${u.id}, ${creator}, ${iso}::timestamptz FROM upd
          RETURNING id
        ), mv AS (
          INSERT INTO stock_movements (product_id, product_name, kind, qty, stock_before, stock_after, note, actor_id, actor_name)
          SELECT upd.id, upd.name, 'sale_restore', ${-qty}, upd.stock_after + ${qty}, upd.stock_after, 'Pulihkan transaksi #' || ins.id, ${u.id}, ${u.name} FROM upd, ins
        )
        SELECT ins.id FROM ins`;
      if (!rows[0]) return { ok: false, error: 'Stok barang tidak cukup atau barang sudah dihapus, transaksi tidak bisa dipulihkan.' };
      await logActivity(u, 'pulihkan_transaksi', `#${rows[0].id} ${name} x${qty} @ ${price} = ${total} dipulihkan`);
      refresh();
      return { ok: true, message: `Transaksi #${rows[0].id} dipulihkan.` };
    }
    const rows = await sql`
      INSERT INTO sales (product_id, product_name, qty, unit_cost, unit_price, total, note, created_by, created_by_name, created_at)
      VALUES (NULL, ${name}, ${qty}, ${cost}, ${price}, ${total}, ${note}, ${u.id}, ${creator}, ${iso}::timestamptz)
      RETURNING id`;
    await logActivity(u, 'pulihkan_transaksi', `#${rows[0].id} ${name} x${qty} @ ${price} = ${total} dipulihkan`);
    refresh();
    return { ok: true, message: `Transaksi #${rows[0].id} dipulihkan.` };
  } catch (e) { return fail(e); }
}

export async function requestSaleCorrectionAction(formData: FormData): Promise<Result> {
  try {
    const u = await requireUser();
    if (u.role === 'owner') return { ok: false, error: 'Owner bisa langsung mengedit atau menghapus transaksi.' };
    if (await canEditSales(u)) return { ok: false, error: 'Izin edit transaksi sedang aktif, edit langsung transaksinya.' };
    const fields = parseSaleEditFields(formData);
    if (!fields.ok) return { ok: false, error: fields.error };
    const { id, qty, price, note, saleDate } = fields;
    const reason = String(formData.get('reason') || '').trim().slice(0, 200);
    const sale = (await sql`SELECT id, product_name, is_pulsa, product_id FROM sales WHERE id=${id}`)[0];
    if (!sale) return { ok: false, error: 'Transaksi tidak ditemukan.' };
    if (sale.is_pulsa) return { ok: false, error: 'Transaksi pulsa tidak bisa dikoreksi. Minta owner menghapus lalu mencatat ulang.' };
    if (!sale.product_id) return { ok: false, error: 'Barang sudah dihapus, transaksi ini tidak bisa diubah.' };
    await sql`
      UPDATE sales SET correction_qty=${qty}, correction_unit_price=${price}, correction_sale_date=${saleDate}::date,
        correction_new_note=${note}, correction_note=${reason || null},
        correction_requested_by_name=${u.name}, correction_requested_at=now()
      WHERE id=${id}`;
    await logActivity(u, 'minta_koreksi', `#${id} ${sale.product_name}: usulan qty ${qty}, harga ${price}, tanggal ${saleDate}${reason ? `, alasan: ${reason}` : ''}`);
    refresh();
    return { ok: true, message: `Permintaan koreksi transaksi #${id} dikirim ke owner.` };
  } catch (e) { return fail(e); }
}

export async function approveSaleCorrectionAction(id: number): Promise<Result> {
  try {
    const u = await requireOwner();
    if (!id) return { ok: false, error: 'Transaksi tidak valid.' };
    const req = (await sql`
      SELECT product_name, correction_qty, correction_unit_price::bigint AS correction_unit_price,
             to_char(correction_sale_date, 'YYYY-MM-DD') AS correction_sale_date, correction_new_note,
             correction_requested_by_name
      FROM sales WHERE id=${id} AND correction_requested_at IS NOT NULL`)[0];
    if (!req) return { ok: false, error: 'Tidak ada permintaan koreksi pada transaksi ini.' };
    if (req.correction_qty == null || req.correction_unit_price == null || !req.correction_sale_date) {
      return { ok: false, error: 'Permintaan koreksi ini tidak berisi usulan perubahan. Tolak lalu minta karyawan mengirim ulang.' };
    }
    const qty = Number(req.correction_qty);
    const price = Number(req.correction_unit_price);
    const saleDate = String(req.correction_sale_date);
    const note = String(req.correction_new_note || '');
    const res = await applySaleUpdate(u, { id, qty, price, note, saleDate });
    if (!res.ok) return { ok: false, error: res.error };
    const { sale } = res;
    const dateLog = sale.sale_date === saleDate ? '' : `, tanggal ${sale.sale_date} -> ${saleDate}`;
    await logActivity(u, 'setujui_koreksi', `#${id} ${sale.product_name}: usulan ${req.correction_requested_by_name || 'karyawan'} disetujui, qty ${sale.qty} -> ${qty}, harga ${sale.unit_price} -> ${price}, total ${sale.total} -> ${price * qty}${dateLog}${note ? `, catatan: ${note}` : ''}`);
    refresh();
    return { ok: true, message: `Koreksi transaksi #${id} disetujui dan diterapkan.` };
  } catch (e) { return fail(e); }
}

export async function rejectSaleCorrectionAction(id: number): Promise<Result> {
  try {
    const u = await requireOwner();
    if (!id) return { ok: false, error: 'Transaksi tidak valid.' };
    const rows = await sql`
      UPDATE sales SET correction_note=NULL, correction_qty=NULL, correction_unit_price=NULL,
        correction_sale_date=NULL, correction_new_note=NULL,
        correction_requested_by_name=NULL, correction_requested_at=NULL
      WHERE id=${id} AND correction_requested_at IS NOT NULL
      RETURNING id, product_name`;
    if (!rows[0]) return { ok: false, error: 'Tidak ada permintaan koreksi pada transaksi ini.' };
    await logActivity(u, 'tolak_koreksi', `#${id} ${rows[0].product_name}: permintaan koreksi ditolak`);
    refresh();
    return { ok: true, message: `Permintaan koreksi transaksi #${id} ditolak.` };
  } catch (e) { return fail(e); }
}

export async function requestPulsaCorrectionAction(formData: FormData): Promise<Result> {
  try {
    const u = await requireUser();
    if (u.role === 'owner') return { ok: false, error: 'Owner bisa langsung mengatur pulsa.' };
    const saldo = parseSaldo(formData.get('saldo'));
    const labaPercent = parsePercent(formData.get('laba_percent'));
    if (saldo === null) return { ok: false, error: 'Saldo pulsa harus rupiah bulat 0 atau lebih.' };
    if (labaPercent === null) return { ok: false, error: 'Laba harus 0 sampai 100 persen (maksimal 2 desimal).' };
    const reason = String(formData.get('reason') || '').trim().slice(0, 200);
    const row = (await sql`SELECT updated_at::text AS updated_at FROM pulsa_settings WHERE id = 1`)[0];
    if (!row) return { ok: false, error: 'Pengaturan pulsa tidak ditemukan.' };
    await sql`
      UPDATE pulsa_settings SET
        correction_saldo = ${saldo}::bigint, correction_laba_percent = ${labaPercent},
        correction_note = ${reason || null}, correction_base_updated_at = ${row.updated_at}::timestamptz,
        correction_requested_by_name = ${u.name}, correction_requested_at = now()
      WHERE id = 1`;
    await logActivity(u, 'minta_koreksi_pulsa', `Usulan saldo ${rupiah(saldo)}, laba ${labaPercent.toLocaleString('id-ID', { maximumFractionDigits: 2 })}%${reason ? `, alasan: ${reason}` : ''}`);
    refresh();
    return { ok: true, message: 'Permintaan koreksi pulsa dikirim ke owner.' };
  } catch (e) { return fail(e); }
}

export async function approvePulsaCorrectionAction(): Promise<Result> {
  try {
    const u = await requireOwner();
    const req = (await sql`
      SELECT correction_saldo::bigint AS correction_saldo, correction_laba_percent,
             correction_base_updated_at::text AS correction_base_updated_at, correction_requested_by_name
      FROM pulsa_settings WHERE id = 1 AND correction_requested_at IS NOT NULL`)[0];
    if (!req) return { ok: false, error: 'Tidak ada permintaan koreksi pulsa.' };
    if (req.correction_saldo == null || req.correction_laba_percent == null || !req.correction_base_updated_at) {
      return { ok: false, error: 'Permintaan koreksi pulsa tidak lengkap. Tolak lalu minta karyawan mengirim ulang.' };
    }
    const saldo = Number(req.correction_saldo);
    const labaPercent = Number(req.correction_laba_percent);
    const rows = await sql`
      UPDATE pulsa_settings SET saldo = ${saldo}::bigint, laba_percent = ${labaPercent}, updated_at = now(),
        correction_saldo = NULL, correction_laba_percent = NULL, correction_note = NULL,
        correction_base_updated_at = NULL, correction_requested_by_name = NULL, correction_requested_at = NULL
      WHERE id = 1 AND correction_requested_at IS NOT NULL
        AND updated_at = ${req.correction_base_updated_at}::timestamptz
      RETURNING id`;
    if (!rows[0]) return { ok: false, error: 'Saldo pulsa sudah berubah sejak permintaan dibuat. Tolak lalu minta karyawan mengirim ulang.' };
    await logActivity(u, 'setujui_koreksi_pulsa', `Usulan ${req.correction_requested_by_name || 'karyawan'} disetujui: saldo ${rupiah(saldo)}, laba ${labaPercent.toLocaleString('id-ID', { maximumFractionDigits: 2 })}%`);
    refresh();
    return { ok: true, message: 'Koreksi pulsa disetujui dan diterapkan.' };
  } catch (e) { return fail(e); }
}

export async function rejectPulsaCorrectionAction(): Promise<Result> {
  try {
    const u = await requireOwner();
    const rows = await sql`
      UPDATE pulsa_settings SET
        correction_saldo = NULL, correction_laba_percent = NULL, correction_note = NULL,
        correction_base_updated_at = NULL, correction_requested_by_name = NULL, correction_requested_at = NULL
      WHERE id = 1 AND correction_requested_at IS NOT NULL
      RETURNING id`;
    if (!rows[0]) return { ok: false, error: 'Tidak ada permintaan koreksi pulsa.' };
    await logActivity(u, 'tolak_koreksi_pulsa', 'Permintaan koreksi pulsa ditolak');
    refresh();
    return { ok: true, message: 'Permintaan koreksi pulsa ditolak.' };
  } catch (e) { return fail(e); }
}

export async function pendingCorrectionCountAction(): Promise<{ sales: number; pulsa: number }> {
  try {
    await requireOwner();
    const [sales, pulsa] = await Promise.all([pendingCorrectionCount(), pendingPulsaCorrectionCount()]);
    return { sales, pulsa };
  } catch { return { sales: 0, pulsa: 0 }; }
}
