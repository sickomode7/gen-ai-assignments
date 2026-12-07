import test from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { createApp } from '../src/app.js';
import { extractFinalText } from '../src/agent.js';

const VALID_BODY = {
  targetRole: 'Backend Developer',
  currentSkills: ['JavaScript', 'Node.js', 'Express', 'MongoDB'],
  experienceLevel: 'Fresher',
  location: 'India',
};

const STUB = `1. Market requirements: postings asked for Node.js and SQL.
...
6. Sources:
- https://example.com/jobs/1`;

async function withServer(analyze, run) {
  const server = createApp({ analyze }).listen(0);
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
  return fetch(`${baseUrl}/career/analyze`, {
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
  assert.equal(called, false, 'agent must never be invoked for invalid input');
}

test('valid request returns only { response }', async () => {
  let received;
  await withServer(async (profile) => { received = profile; return STUB; }, async (baseUrl) => {
    const res = await post(baseUrl, VALID_BODY);
    assert.equal(res.status, 200);
    assert.deepEqual(await res.json(), { response: STUB });
    assert.deepEqual(received.currentSkills, VALID_BODY.currentSkills);
    assert.equal(received.experienceLevel, 'fresher');
  });
});

test('empty currentSkills is allowed and duplicates are removed', async () => {
  let received;
  await withServer(async (profile) => { received = profile; return STUB; }, async (baseUrl) => {
    let res = await post(baseUrl, { ...VALID_BODY, currentSkills: [] });
    assert.equal(res.status, 200);
    assert.deepEqual(received.currentSkills, []);

    res = await post(baseUrl, { ...VALID_BODY, currentSkills: ['Node.js', ' Node.js '] });
    assert.equal(res.status, 200);
    assert.deepEqual(received.currentSkills, ['Node.js']);
  });
});

test('weeksAvailable is validated and passed through', async () => {
  let received;
  await withServer(async (profile) => { received = profile; return STUB; }, async (baseUrl) => {
    const res = await post(baseUrl, { ...VALID_BODY, weeksAvailable: 6 });
    assert.equal(res.status, 200);
    assert.equal(received.weeksAvailable, 6);
  });
});

test('missing targetRole is rejected with 400', async () => {
  await expectInvalid({ ...VALID_BODY, targetRole: '' });
});

test('whitespace-only location is rejected with 400', async () => {
  await expectInvalid({ ...VALID_BODY, location: '  ' });
});

test('missing experienceLevel is rejected with 400', async () => {
  const body = { ...VALID_BODY };
  delete body.experienceLevel;
  await expectInvalid(body);
});

test('currentSkills must be an array', async () => {
  await expectInvalid({ ...VALID_BODY, currentSkills: 'JavaScript, Node.js' });
});

test('currentSkills entries must be non-empty strings', async () => {
  await expectInvalid({ ...VALID_BODY, currentSkills: ['JavaScript', 42] });
  await expectInvalid({ ...VALID_BODY, currentSkills: ['JavaScript', '  '] });
  await expectInvalid({ ...VALID_BODY, currentSkills: [null] });
});

test('weeksAvailable outside 1-12 is rejected', async () => {
  await expectInvalid({ ...VALID_BODY, weeksAvailable: 0 });
  await expectInvalid({ ...VALID_BODY, weeksAvailable: 13 });
  await expectInvalid({ ...VALID_BODY, weeksAvailable: 2.5 });
  await expectInvalid({ ...VALID_BODY, weeksAvailable: '4' });
});

test('malformed JSON is rejected with 400', async () => {
  await withServer(async () => 'unused', async (baseUrl) => {
    const res = await post(baseUrl, '{"targetRole":');
    assert.equal(res.status, 400);
  });
});

test('agent failure returns generic 502 with no fabricated evidence', async () => {
  await withServer(async () => { throw new Error('search unavailable'); }, async (baseUrl) => {
    const res = await post(baseUrl, VALID_BODY);
    assert.equal(res.status, 502);
    const json = await res.json();
    assert.match(json.error, /Research failed/);
    assert.equal(json.response, undefined);
  });
});

test('extractFinalText returns the last AI text, not tool messages', () => {
  const result = {
    messages: [
      { type: 'human', content: 'profile' },
      { type: 'ai', content: '', tool_calls: [{ name: 'tavily_search_results_json' }] },
      { type: 'tool', content: '[{ "url": "https://example.com" }]' },
      { type: 'ai', content: 'final answer' },
      { type: 'tool', content: 'ignored trailing tool data' },
    ],
  };
  assert.equal(extractFinalText(result), 'final answer');
});

test('extractFinalText joins content blocks', () => {
  const result = {
    messages: [{ type: 'ai', content: [{ type: 'text', text: 'part one ' }, { type: 'text', text: 'part two' }] }],
  };
  assert.equal(extractFinalText(result), 'part one part two');
});

test('extractFinalText returns empty string when there is no AI text', () => {
  assert.equal(extractFinalText({ messages: [{ type: 'human', content: 'x' }] }), '');
  assert.equal(extractFinalText({}), '');
});
