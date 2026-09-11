import Link from 'next/link';
export default function Page() {
  return (
    <main className="empty-state">
      <h1>This page took a wrong turn.</h1>
      <Link className="button" href="/dashboard">
        Back to your overview
      </Link>
    </main>
  );
}
