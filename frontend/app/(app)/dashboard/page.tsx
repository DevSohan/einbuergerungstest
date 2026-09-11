import { Dashboard } from '@/components/dashboard';
import { requireUser } from '@/lib/auth';
export default async function Page() {
  await requireUser();
  return <Dashboard />;
}
