import test from 'node:test';
import assert from 'node:assert/strict';

process.env.DB_PATH = ':memory:';
const { buildServer } = await import('../server.js');
const fastify = buildServer();

test('POST /api/student/register-local-profile creates a learner profile', async () => {
  const studentId = `test_student_${Date.now()}`;
  const response = await fastify.inject({
    method: 'POST',
    url: '/api/student/register-local-profile',
    payload: {
      studentId,
      studentName: 'Test Learner',
      grade: 7,
      preferredLang: 'hi',
      initialCoins: 25
    }
  });

  assert.equal(response.statusCode, 200);
  assert.deepEqual(response.json(), {
    status: 'ok',
    studentId,
    studentName: 'Test Learner',
    grade: 7,
    preferredLang: 'hi',
    coinsBalance: 25,
    lifetimeCoins: 25,
    session_isolated: true
  });

  const roster = await fastify.inject({
    method: 'GET',
    url: '/api/student/shared-tablet-profiles'
  });
  assert.equal(roster.statusCode, 200);
  assert.ok(roster.json().profiles.some((profile) => profile.studentId === studentId));
});

test('POST /api/sync/quiz-results stores mastery and awards coins once', async () => {
  const studentId = `quiz_student_${Date.now()}`;
  const eventId = `quiz_event_${Date.now()}`;
  const payload = {
    studentId,
    events: [{
      id: eventId,
      chapterId: 'test_chapter',
      nodeId: 'test_node',
      score: 90
    }]
  };

  const firstResponse = await fastify.inject({
    method: 'POST',
    url: '/api/sync/quiz-results',
    payload
  });
  assert.equal(firstResponse.statusCode, 200);
  assert.deepEqual(firstResponse.json(), {
    synced: 1,
    coinsAwarded: 100,
    balance: 100,
    lifetimeEarned: 100
  });

  const duplicateResponse = await fastify.inject({
    method: 'POST',
    url: '/api/sync/quiz-results',
    payload
  });
  assert.equal(duplicateResponse.statusCode, 200);
  assert.deepEqual(duplicateResponse.json(), {
    synced: 0,
    coinsAwarded: 0,
    balance: 100,
    lifetimeEarned: 100
  });

  const tokenResponse = await fastify.inject({
    method: 'GET',
    url: `/api/student/${studentId}/tokens`
  });
  assert.equal(tokenResponse.statusCode, 200);
  assert.equal(tokenResponse.json().balance, 100);
});

test('POST /api/sync/quiz-results handles invalid event payloads without writing data', async () => {
  const response = await fastify.inject({
    method: 'POST',
    url: '/api/sync/quiz-results',
    payload: { studentId: '', events: {} }
  });

  assert.equal(response.statusCode, 200);
  assert.deepEqual(response.json(), { synced: 0, coinsAwarded: 0 });
});

test('POST /api/student/:id/redeem redeems an item and deducts coins', async () => {
  const studentId = `redeem_student_${Date.now()}`;
  const itemId = 'item_notebook_a4';
  const registerResponse = await fastify.inject({
    method: 'POST',
    url: '/api/student/register-local-profile',
    payload: { studentId, studentName: 'Redeem Learner', initialCoins: 250 }
  });
  assert.equal(registerResponse.statusCode, 200);

  const beforeItems = await fastify.inject({ method: 'GET', url: '/api/store/items' });
  const beforeItem = beforeItems.json().items.find((item) => item.item_id === itemId);
  assert.ok(beforeItem);

  const response = await fastify.inject({
    method: 'POST',
    url: `/api/student/${studentId}/redeem`,
    payload: { itemId, staffPin: '1080' }
  });
  assert.equal(response.statusCode, 200);
  const redemption = response.json();
  assert.equal(redemption.status, 'redeemed');
  assert.ok(redemption.redemptionId);
  assert.equal(redemption.item.item_id, itemId);
  assert.equal(redemption.balance, 150);

  const tokenResponse = await fastify.inject({
    method: 'GET',
    url: `/api/student/${studentId}/tokens`
  });
  assert.equal(tokenResponse.json().balance, 150);
  assert.equal(tokenResponse.json().redemptions.length, 1);

  const afterItems = await fastify.inject({ method: 'GET', url: '/api/store/items' });
  const afterItem = afterItems.json().items.find((item) => item.item_id === itemId);
  assert.equal(afterItem.stock_qty, beforeItem.stock_qty - 1);
});

test('POST /api/student/:id/redeem rejects an invalid staff PIN', async () => {
  const response = await fastify.inject({
    method: 'POST',
    url: '/api/student/unknown_student/redeem',
    remoteAddress: '192.0.2.10',
    payload: { itemId: 'item_notebook_a4', staffPin: 'wrong' }
  });

  assert.equal(response.statusCode, 403);
  assert.equal(response.json().error, 'INVALID_STAFF_PIN');
});

test('POST /api/student/:id/redeem rate-limits repeated invalid PIN attempts', async () => {
  const url = '/api/student/rate_limited_student/redeem';
  for (let attempt = 1; attempt <= 4; attempt++) {
    const response = await fastify.inject({
      method: 'POST',
      url,
      remoteAddress: '192.0.2.11',
      payload: { itemId: 'item_notebook_a4', staffPin: 'wrong' }
    });
    assert.equal(response.statusCode, 403);
    assert.equal(response.json().error, 'INVALID_STAFF_PIN');
  }

  const limited = await fastify.inject({
    method: 'POST',
    url,
    remoteAddress: '192.0.2.11',
    payload: { itemId: 'item_notebook_a4', staffPin: 'wrong' }
  });
  assert.equal(limited.statusCode, 429);
  assert.equal(limited.json().error, 'AUTH_RATE_LIMITED');
  assert.ok(Number(limited.headers['retry-after']) > 0);

  const blockedEvenWithCorrectPin = await fastify.inject({
    method: 'POST',
    url,
    remoteAddress: '192.0.2.11',
    payload: { itemId: 'item_notebook_a4', staffPin: '1080' }
  });
  assert.equal(blockedEvenWithCorrectPin.statusCode, 429);
});

test('concurrent redemptions cannot spend the same balance twice', async () => {
  const studentId = `concurrent_redeem_student_${Date.now()}`;
  await fastify.inject({
    method: 'POST',
    url: '/api/student/register-local-profile',
    payload: { studentId, initialCoins: 150 }
  });

  const attempts = await Promise.all([
    fastify.inject({
      method: 'POST',
      url: `/api/student/${studentId}/redeem`,
      payload: { itemId: 'item_notebook_a4', staffPin: '1080' }
    }),
    fastify.inject({
      method: 'POST',
      url: `/api/student/${studentId}/redeem`,
      payload: { itemId: 'item_notebook_a4', staffPin: '1080' }
    })
  ]);

  assert.deepEqual(attempts.map((response) => response.statusCode).sort(), [200, 400]);
  const rejected = attempts.find((response) => response.statusCode === 400);
  assert.equal(rejected.json().error, 'INSUFFICIENT_COINS');

  const balance = await fastify.inject({
    method: 'GET',
    url: `/api/student/${studentId}/tokens`
  });
  assert.equal(balance.json().balance, 50);
  assert.equal(balance.json().redemptions.length, 1);
});

test('POST /api/student/:id/redeem rejects insufficient balance and unavailable items', async () => {
  const studentId = `poor_redeem_student_${Date.now()}`;
  await fastify.inject({
    method: 'POST',
    url: '/api/student/register-local-profile',
    payload: { studentId, initialCoins: 10 }
  });

  const insufficient = await fastify.inject({
    method: 'POST',
    url: `/api/student/${studentId}/redeem`,
    payload: { itemId: 'item_notebook_a4', staffPin: '1080' }
  });
  assert.equal(insufficient.statusCode, 400);
  assert.equal(insufficient.json().error, 'INSUFFICIENT_COINS');
  assert.equal(insufficient.json().required, 100);

  const unavailable = await fastify.inject({
    method: 'POST',
    url: `/api/student/${studentId}/redeem`,
    payload: { itemId: 'missing_item', staffPin: '1080' }
  });
  assert.equal(unavailable.statusCode, 400);
  assert.equal(unavailable.json().error, 'ITEM_UNAVAILABLE');
});

test('the Fastify test instance closes cleanly', async () => {
  await fastify.close();
});
