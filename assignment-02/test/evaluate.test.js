import test from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { createApp } from '../src/app.js';
import { extractText } from '../src/feedback.js';

const VALID_BODY = {
  topic: 'JavaScript',
  difficulty: 'beginner',
  question: 'What is a closure in JavaScript?',
  candidateAnswer: 'A closure is when a function is inside another function.',
};

const STUB = `Score: 4/10
Verdict: Partially correct
Strengths: You identified nested functions.
Missing concepts: Lexical scope and retained access to variables.
Improved answer: A closure is a function that retains access to its lexical environment.
Follow-up: Explain a practical use case of closures.`;

async function withServer(evaluate, run) {
  const server = createApp({ evaluate }).listen(0);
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
  return fetch(`${baseUrl}/interview/evaluate`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: typeof body === 'string' ? body : JSON.stringify(body),
  });
}

async function expectInvalid(body) {
  let called = false;
  await withServer(async () => { called = true; return 'unused'; }, async (baseUrl) => {
    const res = await post(baseUrl, body);
    assert.equal(res.status, 400);
    const json = await res.json();
    assert.equal(json.error, 'Invalid request.');
    assert.ok(json.details.length > 0);
  });
  assert.equal(called, false, 'model must never be called for invalid input');
}

test('valid request returns only { response }', async () => {
  let received;
  await withServer(async (input) => { received = input; return STUB; }, async (baseUrl) => {
    const res = await post(baseUrl, VALID_BODY);
    assert.equal(res.status, 200);
    assert.deepEqual(await res.json(), { response: STUB });
    assert.equal(received.topic, 'JavaScript');
    assert.equal(received.referenceAnswer, undefined);
  });
});

test('optional reference answer is passed through', async () => {
  let received;
  await withServer(async (input) => { received = input; return STUB; }, async (baseUrl) => {
    const res = await post(baseUrl, { ...VALID_BODY, referenceAnswer: 'A closure retains lexical scope.' });
    assert.equal(res.status, 200);
    assert.equal(received.referenceAnswer, 'A closure retains lexical scope.');
  });
});

test('whitespace-only reference answer is treated as absent', async () => {
  let received;
  await withServer(async (input) => { received = input; return STUB; }, async (baseUrl) => {
    await post(baseUrl, { ...VALID_BODY, referenceAnswer: '   ' });
    assert.equal(received.referenceAnswer, undefined);
  });
});

test('empty candidate answer is rejected with 400', async () => {
  await expectInvalid({ ...VALID_BODY, candidateAnswer: '' });
});

test('whitespace-only question is rejected with 400', async () => {
  await expectInvalid({ ...VALID_BODY, question: '  \n ' });
});

test('each missing field is rejected with 400', async () => {
  for (const field of ['topic', 'difficulty', 'question', 'candidateAnswer']) {
    const body = { ...VALID_BODY };
    delete body[field];
    await expectInvalid(body);
  }
});

test('non-string fields are rejected with 400', async () => {
  await expectInvalid({ ...VALID_BODY, topic: 7 });
  await expectInvalid({ ...VALID_BODY, referenceAnswer: { text: 'x' } });
});

test('malformed JSON is rejected with 400', async () => {
  await withServer(async () => 'unused', async (baseUrl) => {
    const res = await post(baseUrl, '{"topic":');
    assert.equal(res.status, 400);
  });
});

test('model failure returns generic 502', async () => {
  await withServer(async () => { throw new Error('upstream down'); }, async (baseUrl) => {
    const res = await post(baseUrl, VALID_BODY);
    assert.equal(res.status, 502);
    assert.deepEqual(await res.json(), { error: 'Evaluator is temporarily unavailable. Please try again.' });
  });
});

test('extractText handles string content', () => {
  assert.equal(extractText({ content: ' hello ' }), 'hello');
});

test('extractText handles content block arrays', () => {
  assert.equal(
    extractText({ content: [{ type: 'text', text: 'Score: 8/10' }, { type: 'text', text: '\nVerdict: Correct' }] }),
    'Score: 8/10\nVerdict: Correct',
  );
});

test('extractText returns empty string for unsupported content', () => {
  assert.equal(extractText({ content: [{ type: 'image', data: 'x' }] }), '');
  assert.equal(extractText(undefined), '');
});
