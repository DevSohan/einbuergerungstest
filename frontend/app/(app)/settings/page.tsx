import { ProfileForm } from '@/components/profile-form';
import { requireUser } from '@/lib/auth';
export default async function Page() {
  await requireUser();
  return <ProfileForm />;
}
