import { Exams } from '@/components/exams';
import { requireUser } from '@/lib/auth';
export default async function Page() {
  await requireUser();
  return <Exams />;
}
