import test from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { createApp } from '../src/app.js';
import { extractFinalText, collectSourceUrls } from '../src/agent.js';
import { bundleTotal, checkStock, filterProducts, searchProduct } from '../src/catalog.js';
import { catalogTools } from '../src/tools.js';

const ANSWER = 'The ASUS Vivobook costs INR 55,000 and is in stock.';

test('lookup matches exact and partial names, misses unknown', () => {
  assert.equal(searchProduct('MacBook Air').price, 90000);
  assert.equal(searchProduct('  macbook air  ').price, 90000);
  assert.equal(searchProduct('vivobook').name, 'ASUS Vivobook');
  assert.equal(searchProduct('television'), null);
});

test('category filter is inclusive at the budget boundary', () => {
  const names = filterProducts({ category: 'laptop', maxPrice: 60000 }).map((p) => p.name);
  assert.deepEqual(names, ['Lenovo IdeaPad', 'ASUS Vivobook', 'Dell Inspiron']);
});

test('RAM filter compares the numeric part and returns stock', () => {
  const matches = filterProducts({ category: 'laptop', maxPrice: 60000, minRamGB: 16 });
  assert.deepEqual(matches.map((p) => p.name), ['ASUS Vivobook', 'Dell Inspiron']);
  assert.equal(matches.find((p) => p.name === 'Dell Inspiron').stock, 0);
});

test('RAM filter excludes products without RAM', () => {
  assert.deepEqual(filterProducts({ category: 'accessories', minRamGB: 8 }), []);
});

test('stock check distinguishes available and out of stock', () => {
  assert.equal(checkStock('ASUS Vivobook').available, true);
  assert.equal(checkStock('Dell Inspiron').available, false);
  assert.equal(checkStock('Nonexistent'), null);
});

test('bundle total multiplies quantities and compares to budget', () => {
  const result = bundleTotal([
    { productName: 'ASUS Vivobook' },
    { productName: 'Logitech Mouse', quantity: 2 },
  ]);
  assert.equal(result.total, 58000);
  assert.equal(result.lines[0].subtotal, 55000);
  assert.equal(result.lines[1].subtotal, 3000);
});

test('bundle reports unknown products without a total', () => {
  const result = bundleTotal([{ productName: 'ASUS Vivobook' }, { productName: 'Printer' }]);
  assert.deepEqual(result.unknown, ['Printer']);
  assert.equal(result.total, null);
});

test('all four catalog tools are registered', () => {
  assert.deepEqual(
    catalogTools.map((entry) => entry.name),
    ['search_product', 'filter_products', 'check_stock', 'calculate_bundle'],
  );
});

test('search_product tool returns price and stock', async () => {
  const output = await catalogTools[0].invoke({ productName: 'MacBook Air' });
  assert.match(output, /INR 90,000/);
  assert.match(output, /in stock \(3\)/);
});

test('filter tool discloses out-of-stock matches', async () => {
  const output = await catalogTools[1].invoke({ category: 'laptop', maxPrice: 60000 });
  assert.match(output, /Lenovo IdeaPad/);
  assert.match(output, /ASUS Vivobook/);
  assert.match(output, /Dell Inspiron.*out of stock/);
});

test('check_stock tool reports Dell as out of stock', async () => {
  const output = await catalogTools[2].invoke({ productName: 'Dell Inspiron' });
  assert.match(output, /out of stock/);
});

test('bundle tool calculates and checks the budget', async () => {
  const output = await catalogTools[3].invoke({
    items: [{ productName: 'ASUS Vivobook' }, { productName: 'Mechanical Keyboard' }],
    budget: 60000,
  });
  assert.match(output, /Combined total: INR 58,500/);
  assert.match(output, /within the INR 60,000 budget/);
});

test('tool schemas reject invalid arguments', async () => {
  await assert.rejects(() => catalogTools[1].invoke({ category: 'laptop', maxPrice: -1 }));
  await assert.rejects(() => catalogTools[1].invoke({ category: 'laptop', minRamGB: 0 }));
  await assert.rejects(() => catalogTools[3].invoke({ items: [] }));
  await assert.rejects(() => catalogTools[3].invoke({ items: [{ productName: 'ASUS Vivobook', quantity: 0 }] }));
});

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
  return fetch(`${baseUrl}/shopping/chat`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: typeof body === 'string' ? body : JSON.stringify(body),
  });
}

test('valid request returns only { response }', async () => {
  let received;
  await withServer(async (prompt) => { received = prompt; return ANSWER; }, async (baseUrl) => {
    const res = await post(baseUrl, { prompt: 'Price of MacBook Air?' });
    assert.equal(res.status, 200);
    assert.deepEqual(await res.json(), { response: ANSWER });
    assert.equal(received, 'Price of MacBook Air?');
  });
});

test('empty, missing and non-string prompts are rejected', async () => {
  await withServer(async () => 'unused', async (baseUrl) => {
    assert.equal((await post(baseUrl, {})).status, 400);
    assert.equal((await post(baseUrl, { prompt: '   ' })).status, 400);
    assert.equal((await post(baseUrl, { prompt: 7 })).status, 400);
  });
});

test('malformed JSON and agent failure are handled', async () => {
  await withServer(async () => 'unused', async (baseUrl) => {
    assert.equal((await post(baseUrl, '{"prompt":')).status, 400);
  });
  await withServer(async () => { throw new Error('model down'); }, async (baseUrl) => {
    assert.equal((await post(baseUrl, { prompt: 'total' })).status, 502);
  });
});

test('extractFinalText skips tool and search traffic', () => {
  const result = {
    messages: [
      { type: 'human', content: 'q' },
      { type: 'ai', content: '', tool_calls: [{ name: 'search_product' }] },
      { type: 'tool', content: 'ASUS Vivobook: INR 55,000' },
      { type: 'ai', content: '', tool_calls: [{ name: 'tavily_search_results_json' }] },
      { type: 'tool', content: '{"results":[{"url":"https://example.com"}]}' },
      { type: 'ai', content: ANSWER },
    ],
  };
  assert.equal(extractFinalText(result), ANSWER);
});

test('collectSourceUrls only reads tool results and dedupes', () => {
  const result = {
    messages: [
      { type: 'ai', content: 'see https://not-a-tool-result.example' },
      { type: 'tool', content: '{"results":[{"url":"https://shop.example/vivobook?x=1"},{"url":"https://shop.example/vivobook?x=1,"}]}' },
      { type: 'tool', content: '{"url":"https://other.example/macbook"}' },
    ],
  };
  assert.deepEqual(collectSourceUrls(result), [
    'https://shop.example/vivobook?x=1',
    'https://other.example/macbook',
  ]);
});
