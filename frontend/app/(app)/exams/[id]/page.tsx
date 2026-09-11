import { ExamRunner } from '@/components/exams';
import { requireUser } from '@/lib/auth';
export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  await requireUser();
  const { id } = await params;
  return <ExamRunner id={id} />;
}
