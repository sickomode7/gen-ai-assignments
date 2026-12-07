import test from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { createApp } from '../src/app.js';

const VALID_BODY = {
  customerName: 'Rahul',
  complaint: 'I received a damaged product yesterday.',
  tone: 'professional',
};

async function withServer(generateReply, run) {
  const server = createApp({ generateReply }).listen(0);
  await once(server, 'listening');
  const { port } = server.address();
  try {
    await run(`http://127.0.0.1:${port}`);
  } finally {
    server.close();
    await once(server, 'close');
  }
}

function post(baseUrl, body) {
  return fetch(`${baseUrl}/support/reply`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: typeof body === 'string' ? body : JSON.stringify(body),
  });
}

async function expect400(generateReply, body) {
  let called = false;
  await withServer(async () => { called = true; return 'should not run'; }, async (baseUrl) => {
    const res = await post(baseUrl, body);
    assert.equal(res.status, 400);
    const json = await res.json();
    assert.equal(json.error, 'Invalid request.');
    assert.ok(Array.isArray(json.details) && json.details.length > 0);
  });
  assert.equal(called, false, 'model must never be called for invalid input');
  return generateReply;
}

test('valid request returns only { response } and never leaks the SDK object', async () => {
  const stub = 'Dear Rahul, damaged products are eligible for replacement after verification.';
  await withServer(async () => stub, async (baseUrl) => {
    const res = await post(baseUrl, VALID_BODY);
    assert.equal(res.status, 200);
    assert.deepEqual(await res.json(), { response: stub });
  });
});

test('empty complaint is rejected with 400', async () => {
  await expect400(null, { ...VALID_BODY, complaint: '' });
});

test('whitespace-only complaint is rejected with 400', async () => {
  await expect400(null, { ...VALID_BODY, complaint: '   ' });
});

test('missing fields are rejected with 400', async () => {
  await expect400(null, {});
});

test('unsupported tone is rejected with 400', async () => {
  await expect400(null, { ...VALID_BODY, tone: 'angry' });
});

test('non-string fields are rejected with 400', async () => {
  await expect400(null, { customerName: 42, complaint: ['x'], tone: 'friendly' });
});

test('malformed JSON is rejected with 400', async () => {
  await withServer(async () => 'unused', async (baseUrl) => {
    const res = await post(baseUrl, '{"customerName":');
    assert.equal(res.status, 400);
  });
});

test('model failure returns generic 502', async () => {
  await withServer(async () => { throw new Error('upstream down'); }, async (baseUrl) => {
    const res = await post(baseUrl, VALID_BODY);
    assert.equal(res.status, 502);
    assert.deepEqual(await res.json(), {
      error: 'Support assistant is temporarily unavailable. Please try again.',
    });
  });
});
