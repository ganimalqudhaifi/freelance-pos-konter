import { redirect } from 'next/navigation';
import { sql, currentUser, allowEmployeeEditSales } from '@/lib/db';
import { PageHeader } from '@/components/ui';
import SettingsClient from '@/components/SettingsClient';

export const dynamic = 'force-dynamic';

export default async function PengaturanPage() {
  const user = await currentUser();
  if (!user) redirect('/login');
  if (user.role !== 'owner') redirect('/dashboard');

  const allowEdit = await allowEmployeeEditSales();
  const staff = await sql`SELECT id, name, email, role, active FROM users ORDER BY role DESC, id ASC`;

  return (
    <>
      <PageHeader title="Pengaturan" subtitle="Kontrol izin karyawan dan kelola akun yang terdaftar." />
      <SettingsClient
        allowEdit={allowEdit}
        currentUserId={user.id}
        staff={staff.map((s) => ({ id: s.id as number, name: s.name as string, email: s.email as string, role: s.role as string, active: s.active as boolean }))}
      />
    </>
  );
}
