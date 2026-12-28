import { redirect } from 'next/navigation';
import { currentUser } from '@/lib/db';
import LoginForm from './LoginForm';

export const dynamic = 'force-dynamic';

export default async function LoginPage() {
  const u = await currentUser();
  if (u) redirect('/dashboard');
  return <LoginForm />;
}
