import { cache } from 'react';
import { auth } from '@clerk/nextjs/server';
import { redirect } from 'next/navigation';
// Protect each resource; the proxy only initializes Clerk's request context.
export const requireUser = cache(async () => {
  if (!process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY) redirect('/sign-in');
  return auth.protect();
});
