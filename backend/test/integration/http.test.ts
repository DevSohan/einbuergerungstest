import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createApplication } from '../../src/app.js';

if (!process.env.DATABASE_URL?.includes('ein_test'))
  throw new Error('A dedicated ein_test database is required.');
// A deliberately unusable key keeps this test independent of any real Clerk account.
process.env.CLERK_SECRET_KEY = 'sk_test_not_a_real_key';
process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY =
  'pk_test_' + Buffer.from('clerk.example.com$').toString('base64');
process.env.CLERK_AUTHORIZED_PARTIES = 'http://localhost:3000';

test('HTTP health, OpenAPI, and protected resources work through NestJS', async () => {
  const app = await createApplication();
  try {
    await app.listen(0, '127.0.0.1');
    const base = await app.getUrl();
    const health = await fetch(base + '/health');
    assert.equal(health.status, 200);
    assert.deepEqual(await health.json(), { status: 'ok' });
    const doc = await (await fetch(base + '/api/v1/openapi.json')).json();
    assert.equal(doc.openapi, '3.1.0');
    assert.ok(doc.paths['/exams/{id}/submit']);
    assert.equal(doc.components.securitySchemes.clerk.scheme, 'bearer');
    assert.deepEqual(doc.paths['/me'].get.security, [{ clerk: [] }]);
    const swagger = await fetch(base + '/docs/');
    assert.equal(swagger.status, 200);
    assert.match(await swagger.text(), /swagger-ui/);
    const swaggerScript = await fetch(base + '/docs/swagger-ui-init.js');
    assert.equal(swaggerScript.status, 200);
    assert.match(await swaggerScript.text(), /Einbürgerungstest API/);
    const missing = await fetch(base + '/api/v1/me');
    assert.equal(missing.status, 401);
    const malformed = await fetch(base + '/api/v1/me', {
      headers: { authorization: 'Bearer invalid' },
    });
    assert.equal(malformed.status, 401);
    const unknown = await fetch(base + '/does-not-exist');
    assert.equal(unknown.status, 404);
  } finally {
    await app.close();
  }
});
