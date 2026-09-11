import { test } from 'node:test';
import assert from 'node:assert/strict';
import { databaseUrl } from '../src/environment.js';

test('local database connection encodes reserved password characters', () => {
  const url = new URL(
    databaseUrl({
      POSTGRES_USER: 'ein',
      POSTGRES_PASSWORD: 'a@b:c/#?',
      POSTGRES_PORT: '55432',
      POSTGRES_DB: 'ein',
    }),
  );
  assert.equal(decodeURIComponent(url.password), 'a@b:c/#?');
  assert.equal(url.hostname, '127.0.0.1');
  assert.equal(url.port, '55432');
});

test('local database connection rejects invalid ports', () => {
  assert.throws(() => databaseUrl({ POSTGRES_PORT: '5432/other' }));
  assert.throws(() => databaseUrl({ POSTGRES_PORT: '65536' }));
});
