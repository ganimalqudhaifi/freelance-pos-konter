import { neon } from '@neondatabase/serverless';
import { cookies } from 'next/headers';
import bcrypt from 'bcryptjs';

export const sql = neon(process.env.DATABASE_URL!);

export type Role = 'owner' | 'employee';
export type SessionUser = { id: number; email: string; name: string; role: Role };

export async function currentUser(): Promise<SessionUser | null> {
  const token = (await cookies()).get('pos_session')?.value;
  if (!token) return null;
  const rows = await sql`
    SELECT u.id, u.email, u.name, u.role
    FROM sessions s JOIN users u ON u.id = s.user_id
    WHERE s.token = ${token} AND s.expires_at > now() AND u.active = TRUE`;
  return (rows[0] as SessionUser) || null;
}

export async function requireUser(): Promise<SessionUser> {
  const u = await currentUser();
  if (!u) throw new Error('UNAUTHENTICATED');
  return u;
}

export async function requireOwner(): Promise<SessionUser> {
  const u = await requireUser();
  if (u.role !== 'owner') throw new Error('FORBIDDEN');
  return u;
}

export async function createSession(userId: number): Promise<string> {
  const token = crypto.randomUUID() + crypto.randomUUID().replaceAll('-', '');
  await sql`
    INSERT INTO sessions (token, user_id, expires_at)
    VALUES (${token}, ${userId}, now() + interval '30 days')`;
  (await cookies()).set('pos_session', token, {
    httpOnly: true,
    sameSite: 'lax',
    path: '/',
    maxAge: 60 * 60 * 24 * 30,
    secure: process.env.NODE_ENV === 'production',
  });
  return token;
}

export async function verifyLogin(email: string, password: string): Promise<SessionUser | null> {
  const rows = await sql`
    SELECT id, email, name, role, password_hash FROM users
    WHERE lower(email) = lower(${email.trim()}) AND active = TRUE`;
  const u = rows[0];
  if (!u || !bcrypt.compareSync(password, u.password_hash as string)) return null;
  return { id: u.id as number, email: u.email as string, name: u.name as string, role: u.role as Role };
}

export async function allowEmployeeEditSales(): Promise<boolean> {
  const rows = await sql`SELECT value FROM settings WHERE key = 'allow_employee_edit_sales'`;
  return rows[0]?.value === 'true';
}

export async function getPulsaSettings(): Promise<{ saldo: number; labaPercent: number; updatedAt: string }> {
  const rows = await sql`SELECT saldo::bigint AS saldo, laba_percent, updated_at::text AS updated_at FROM pulsa_settings WHERE id = 1`;
  return rows[0]
    ? { saldo: Number(rows[0].saldo), labaPercent: Number(rows[0].laba_percent), updatedAt: rows[0].updated_at as string }
    : { saldo: 0, labaPercent: 0, updatedAt: '' };
}

export async function pendingCorrectionCount(): Promise<number> {
  const rows = await sql`SELECT count(*)::int AS n FROM sales WHERE correction_requested_at IS NOT NULL`;
  return Number(rows[0]?.n || 0);
}

export async function pendingPulsaCorrectionCount(): Promise<number> {
  const rows = await sql`SELECT count(*)::int AS n FROM pulsa_settings WHERE id = 1 AND correction_requested_at IS NOT NULL`;
  return Number(rows[0]?.n || 0);
}

export async function logActivity(user: SessionUser, action: string, detail: string) {
  await sql`
    INSERT INTO activity_log (actor_id, actor_name, action, detail)
    VALUES (${user.id}, ${user.name}, ${action}, ${detail})`;
}

export const rupiah = (n: number) =>
  'Rp ' + Math.round(n).toLocaleString('id-ID');
