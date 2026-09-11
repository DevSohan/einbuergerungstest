import { SignUp } from '@clerk/nextjs';
export default function Page() {
  if (!process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY)
    return (
      <main className="auth-page">
        <div className="panel empty-state">
          <h1>Sign-up will be available soon.</h1>
          <p>Please try again later.</p>
          <a className="button secondary" href="/">
            Back to home
          </a>
        </div>
      </main>
    );
  return (
    <main className="auth-page">
      <SignUp />
    </main>
  );
}
