import { redirect } from 'next/navigation';
import { currentUser, pendingCorrectionCount, pendingPulsaCorrectionCount } from '@/lib/db';
import Shell from '@/components/Shell';

export const dynamic = 'force-dynamic';

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const user = await currentUser();
  if (!user) redirect('/login');
  const isOwner = user.role === 'owner';
  const [pendingCorrections, pendingPulsaCorrections] = isOwner
    ? await Promise.all([pendingCorrectionCount(), pendingPulsaCorrectionCount()])
    : [0, 0];
  return <Shell user={user} pendingCorrections={pendingCorrections} pendingPulsaCorrections={pendingPulsaCorrections}>{children}</Shell>;
}
