import { redirect } from 'next/navigation';
import { currentUser } from '@/lib/db';

export default async function Home() {
  const u = await currentUser();
  redirect(u ? '/dashboard' : '/login');
}
