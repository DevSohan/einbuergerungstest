import { Shell } from '@/components/shell';
import { requireUser } from '@/lib/auth';
export default async function Layout({ children }: { children: React.ReactNode }) {
  await requireUser();
  return <Shell>{children}</Shell>;
}
