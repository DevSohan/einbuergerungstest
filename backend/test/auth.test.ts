import { test } from 'node:test';
import assert from 'node:assert/strict';
import { generateKeyPairSync, sign } from 'node:crypto';
import type { ExecutionContext } from '@nestjs/common';

test('the real Clerk guard accepts signed sessions and rejects expired or foreign-origin tokens', async () => {
  const { privateKey, publicKey } = generateKeyPairSync('rsa', { modulusLength: 2048 });
  const jwk = {
    ...publicKey.export({ format: 'jwk' }),
    kid: 'auth-regression',
    alg: 'RS256',
    use: 'sig',
  };
  const previousFetch = globalThis.fetch;
  const names = [
    'CLERK_SECRET_KEY',
    'NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY',
    'CLERK_AUTHORIZED_PARTIES',
  ] as const;
  const previous = names.map((name) => process.env[name]);
  process.env.CLERK_SECRET_KEY = 'sk_test_not_a_real_key';
  process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY =
    'pk_test_' + Buffer.from('clerk.example.com$').toString('base64');
  process.env.CLERK_AUTHORIZED_PARTIES = 'http://localhost:3000';
  globalThis.fetch = async (input) => {
    assert.match(String(input instanceof Request ? input.url : input), /\/jwks/);
    return Response.json({ keys: [jwk] });
  };
  try {
    const { AuthGuard } = await import('../src/auth.js');
    const guard = new AuthGuard();
    const now = Math.floor(Date.now() / 1000);
    const token = (overrides: Record<string, unknown> = {}) => {
      const header = Buffer.from(
        JSON.stringify({ alg: 'RS256', typ: 'JWT', kid: jwk.kid }),
      ).toString('base64url');
      const payload = Buffer.from(
        JSON.stringify({
          sub: 'user_regression',
          sid: 'sess_regression',
          iss: 'https://clerk.example.com',
          azp: 'http://localhost:3000',
          iat: now,
          nbf: now - 10,
          exp: now + 60,
          ...overrides,
        }),
      ).toString('base64url');
      const body = `${header}.${payload}`;
      return `${body}.${sign('RSA-SHA256', Buffer.from(body), privateKey).toString('base64url')}`;
    };
    const request = {
      headers: { authorization: 'Bearer ' + token() },
      originalUrl: '/api/v1/me',
      userId: '',
    };
    const context = {
      switchToHttp: () => ({ getRequest: () => request }),
    } as unknown as ExecutionContext;
    assert.equal(await guard.canActivate(context), true);
    assert.equal(request.userId, 'user_regression');
    for (const overrides of [{ exp: now - 120 }, { azp: 'https://untrusted.example' }]) {
      request.headers.authorization = 'Bearer ' + token(overrides);
      await assert.rejects(() => guard.canActivate(context), { status: 401 });
    }
  } finally {
    globalThis.fetch = previousFetch;
    names.forEach((name, index) => {
      if (previous[index] === undefined) delete process.env[name];
      else process.env[name] = previous[index];
    });
  }
});
