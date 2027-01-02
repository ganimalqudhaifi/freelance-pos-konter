import { redirect } from 'next/navigation';
import { currentUser } from '@/lib/db';
import { safeNextPath } from '@/lib/safe-next';
import LoginForm from './LoginForm';

export const dynamic = 'force-dynamic';

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const sp = await searchParams;
  const next = safeNextPath(sp.next || '');
  const u = await currentUser();
  if (u) redirect(next);
  return <LoginForm next={next === '/dashboard' ? '' : next} />;
}
