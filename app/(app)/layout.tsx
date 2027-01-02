import { redirect } from 'next/navigation';
import { currentUser, pendingCorrectionCount } from '@/lib/db';
import Shell from '@/components/Shell';

export const dynamic = 'force-dynamic';

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const user = await currentUser();
  if (!user) redirect('/login');
  const pendingCorrections = user.role === 'owner' ? await pendingCorrectionCount() : 0;
  return <Shell user={user} pendingCorrections={pendingCorrections}>{children}</Shell>;
}
