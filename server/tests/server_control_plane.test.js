import test from 'node:test';
import assert from 'node:assert/strict';

process.env.DB_PATH = ':memory:';
const { buildServer } = await import('../server.js');
const fastify = buildServer();

test('GET /healthz reports the service as healthy', async () => {
  const response = await fastify.inject({ method: 'GET', url: '/healthz' });

  assert.equal(response.statusCode, 200);
  assert.deepEqual(response.json(), {
    status: 'ok',
    service: 'aasha-centre-server'
  });
});

test('GET /api/health exposes service metadata', async () => {
  const response = await fastify.inject({ method: 'GET', url: '/api/health' });

  assert.equal(response.statusCode, 200);
  assert.equal(response.json().status, 'ok');
  assert.equal(response.json().service, 'aasha-centre-server');
  assert.ok(response.json().phase);
});

test('GET /api/catalogue/teas-sqlite-manifest returns offline catalogue metadata', async () => {
  const response = await fastify.inject({
    method: 'GET',
    url: '/api/catalogue/teas-sqlite-manifest'
  });

  assert.equal(response.statusCode, 200);
  const manifest = response.json();
  assert.equal(manifest.status, 'ok');
  assert.equal(manifest.zero_external_urls, true);
  assert.equal(manifest.under_20mib, true);
  assert.ok(manifest.chapters_count > 0);
});

test('GET /api/store/items returns the seeded store catalogue', async () => {
  const response = await fastify.inject({ method: 'GET', url: '/api/store/items' });

  assert.equal(response.statusCode, 200);
  const { items } = response.json();
  assert.ok(Array.isArray(items));
  assert.ok(items.length > 0);
  assert.ok(items.every((item) => item.item_id && Number(item.cost_coins) >= 0));
});

test('the Fastify test instance closes cleanly', async () => {
  await fastify.close();
});
