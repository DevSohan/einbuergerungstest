export async function api<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch('/api/v1' + path, {
    ...init,
    headers: { 'content-type': 'application/json', ...init?.headers },
    cache: 'no-store',
  });
  const text = await res.text();
  let body;
  try {
    // Nest sends an empty body for null results, including a missing saved session.
    body = text.trim() ? JSON.parse(text) : null;
  } catch {
    throw new Error('The service returned an invalid response. Please retry.');
  }
  if (!res.ok) throw new Error(body?.message ?? 'Something went wrong. Please retry.');
  return body as T;
}
export const json = (method: string, body: unknown): RequestInit => ({
  method,
  body: JSON.stringify(body),
});
