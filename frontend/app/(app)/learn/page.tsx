import { Suspense } from 'react';
import { Learning } from '@/components/learning';
import { requireUser } from '@/lib/auth';
export default async function Page() {
  await requireUser();
  return (
    <Suspense fallback={<p className="loading">Loading learning…</p>}>
      <Learning />
    </Suspense>
  );
}
