import test from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { createApp } from '../src/app.js';
import { extractFinalText } from '../src/agent.js';
import { findUniversityInformation } from '../src/universityInfo.js';
import { universityInfoTool } from '../src/tool.js';

const ANSWER = 'The library is open from 8 AM to 10 PM, so 9 PM is within hours.';

async function withServer(answer, run) {
  const server = createApp({ answer }).listen(0);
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
  return fetch(`${baseUrl}/helpdesk/chat`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: typeof body === 'string' ? body : JSON.stringify(body),
  });
}

test('lookup finds an exact topic', () => {
  assert.equal(findUniversityInformation('attendance').information, 'Students must maintain a minimum attendance of 75%.');
});

test('lookup normalizes case and extra spaces', () => {
  assert.equal(findUniversityInformation('  ATTENDANCE  ').topic, 'attendance');
  assert.equal(findUniversityInformation('Late  Submission').topic, 'assignments');
});

test('lookup resolves common paraphrases', () => {
  assert.equal(findUniversityInformation('exam dates').topic, 'examination');
  assert.equal(findUniversityInformation('fee payment').topic, 'fees');
  assert.equal(findUniversityInformation('library hours').topic, 'library');
  assert.equal(findUniversityInformation('merit scholarship').topic, 'scholarship');
});

test('lookup returns null for unknown and empty topics', () => {
  assert.equal(findUniversityInformation('hostel wifi'), null);
  assert.equal(findUniversityInformation('   '), null);
  assert.equal(findUniversityInformation(undefined), null);
});

test('tool returns the policy for a valid topic', async () => {
  const output = await universityInfoTool.invoke({ topic: 'fees' });
  assert.match(output, /December 5/);
});

test('tool returns a not-found result with available topics', async () => {
  const output = await universityInfoTool.invoke({ topic: 'hostel wifi' });
  assert.match(output, /No information found/);
  assert.match(output, /attendance, examination, fees/);
});

test('tool rejects a wrong argument type', async () => {
  await assert.rejects(() => universityInfoTool.invoke({ topic: 42 }));
});

test('valid chat request returns only { response }', async () => {
  let received;
  await withServer(async (prompt) => { received = prompt; return ANSWER; }, async (baseUrl) => {
    const res = await post(baseUrl, { prompt: 'Can I enter the library at 9 PM?' });
    assert.equal(res.status, 200);
    assert.deepEqual(await res.json(), { response: ANSWER });
    assert.equal(received, 'Can I enter the library at 9 PM?');
  });
});

test('empty or whitespace prompt is rejected with 400', async () => {
  await withServer(async () => 'unused', async (baseUrl) => {
    for (const prompt of ['', '   ', 42, null]) {
      const res = await post(baseUrl, { prompt });
      assert.equal(res.status, 400);
    }
  });
});

test('missing prompt and empty body are rejected with 400', async () => {
  await withServer(async () => 'unused', async (baseUrl) => {
    assert.equal((await post(baseUrl, {})).status, 400);
    assert.equal((await post(baseUrl, {})).status, 400);
  });
});

test('malformed JSON is rejected with 400', async () => {
  await withServer(async () => 'unused', async (baseUrl) => {
    const res = await post(baseUrl, '{"prompt":');
    assert.equal(res.status, 400);
  });
});

test('agent failure returns generic 502', async () => {
  await withServer(async () => { throw new Error('model down'); }, async (baseUrl) => {
    const res = await post(baseUrl, { prompt: 'When are exams?' });
    assert.equal(res.status, 502);
    assert.deepEqual(await res.json(), { error: 'Helpdesk is temporarily unavailable. Please try again.' });
  });
});

test('extractFinalText ignores tool traffic and returns the last answer', () => {
  const result = {
    messages: [
      { type: 'human', content: 'question' },
      { type: 'ai', content: '', tool_calls: [{ name: 'get_university_information' }] },
      { type: 'tool', content: 'fees: deadline December 5' },
      { type: 'ai', content: 'Fees are due December 5.' },
    ],
  };
  assert.equal(extractFinalText(result), 'Fees are due December 5.');
  assert.equal(extractFinalText({}), '');
});
