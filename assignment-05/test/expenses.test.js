import test from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { createApp } from '../src/app.js';
import { extractFinalText } from '../src/agent.js';
import {
  budgetStatus,
  categoryTotal,
  groupByCategory,
  listExpenses,
  monthlyBudget,
  resetExpenses,
  sumExpenses,
} from '../src/expenses.js';
import { addExpenseTool, expenseTools } from '../src/tools.js';

const ANSWER = 'You have spent INR 13,500 and INR 6,500 remains.';

test.beforeEach(() => resetExpenses());

test('reference totals match the assignment table', () => {
  const expenses = listExpenses();
  assert.equal(sumExpenses(expenses), 13500);
  assert.equal(categoryTotal(expenses, 'food').amount, 2200);
  assert.equal(categoryTotal(expenses, 'travel').amount, 1800);
  assert.equal(categoryTotal(expenses, 'shopping').amount, 5500);
  assert.equal(categoryTotal(expenses, 'entertainment').amount, 2200);
  assert.equal(categoryTotal(expenses, 'utilities').amount, 1800);
});

test('breakdown is grouped, not counted, and sorted by amount', () => {
  const groups = groupByCategory(listExpenses());
  assert.equal(groups.length, 5);
  assert.deepEqual(groups[0], { category: 'shopping', amount: 5500, count: 2 });
  assert.equal(groups.find((g) => g.category === 'food').count, 3);
});

test('budget status handles remaining and overspend', () => {
  assert.deepEqual(budgetStatus(listExpenses(), monthlyBudget), {
    budget: 20000,
    total: 13500,
    remaining: 6500,
    proposedExpense: 0,
  });

  const over = budgetStatus(listExpenses(), monthlyBudget, 8000);
  assert.equal(over.withinBudget, false);
  assert.equal(over.shortfall, 1500);

  const fits = budgetStatus(listExpenses(), monthlyBudget, 1000);
  assert.equal(fits.withinBudget, true);
  assert.equal(fits.remainingAfter, 5500);
});

test('empty data gives zero totals and full budget', () => {
  assert.equal(sumExpenses([]), 0);
  assert.deepEqual(categoryTotal([], 'rent'), { category: 'rent', amount: 0, count: 0 });
  assert.equal(budgetStatus([], monthlyBudget).remaining, 20000);
});

test('four read-only tools plus add_expense are registered', () => {
  const names = expenseTools.map((entry) => entry.name).sort();
  assert.deepEqual(names, [
    'add_expense',
    'get_budget_status',
    'get_category_expenses',
    'get_expense_breakdown',
    'get_total_expenses',
  ]);
});

test('total and breakdown tools return deterministic numbers', async () => {
  assert.match(await expenseTools[0].invoke({}), /INR 13,500/);
  assert.match(await expenseTools[2].invoke({}), /shopping: INR 5,500/);
});

test('category tool reports known and unknown categories', async () => {
  assert.match(await expenseTools[1].invoke({ category: 'food' }), /INR 2,200/);
  const unknown = await expenseTools[1].invoke({ category: 'rent' });
  assert.match(unknown, /No recorded expenses for "rent"/);
  assert.match(unknown, /Known categories: food/);
});

test('budget tool reports the 8,000 overspend', async () => {
  const output = await expenseTools[3].invoke({ proposedExpense: 8000 });
  assert.match(output, /exceeds the remaining budget by INR 1,500/);
});

test('add_expense refuses without explicit authorization', async () => {
  const output = await addExpenseTool.invoke({ category: 'food', amount: 500 });
  assert.match(output, /Not authorized/);
  assert.equal(sumExpenses(listExpenses()), 13500);
});

test('add_expense writes when authorized and updates totals', async () => {
  const output = await addExpenseTool.invoke(
    { category: 'Food', amount: 500 },
    { configurable: { authorizeExpenseChanges: true } },
  );
  assert.match(output, /Added INR 500 to food/);
  assert.match(output, /New total: INR 14,000/);
  assert.equal(sumExpenses(listExpenses()), 14000);
});

test('add_expense rejects non-positive and non-finite amounts', async () => {
  const config = { configurable: { authorizeExpenseChanges: true } };
  await assert.rejects(() => addExpenseTool.invoke({ category: 'food', amount: 0 }, config));
  await assert.rejects(() => addExpenseTool.invoke({ category: 'food', amount: -50 }, config));
  await assert.rejects(() => addExpenseTool.invoke({ category: 'food', amount: Infinity }, config));
  assert.equal(sumExpenses(listExpenses()), 13500);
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
  return fetch(`${baseUrl}/expenses/chat`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: typeof body === 'string' ? body : JSON.stringify(body),
  });
}

test('valid request returns only { response } and passes authorization', async () => {
  let received;
  await withServer(async (prompt, options) => {
    received = { prompt, options };
    return ANSWER;
  }, async (baseUrl) => {
    const res = await post(baseUrl, { prompt: 'How much budget is left?', authorizeExpenseChanges: true });
    assert.equal(res.status, 200);
    assert.deepEqual(await res.json(), { response: ANSWER });
    assert.deepEqual(received, {
      prompt: 'How much budget is left?',
      options: { authorizeExpenseChanges: true },
    });
  });
});

test('authorization defaults to false', async () => {
  let received;
  await withServer(async (prompt, options) => { received = options; return ANSWER; }, async (baseUrl) => {
    await post(baseUrl, { prompt: 'Total so far?' });
    assert.deepEqual(received, { authorizeExpenseChanges: false });
  });
});

test('empty prompt and bad authorization are rejected with 400', async () => {
  await withServer(async () => 'unused', async (baseUrl) => {
    assert.equal((await post(baseUrl, {})).status, 400);
    assert.equal((await post(baseUrl, { prompt: '   ' })).status, 400);
    assert.equal((await post(baseUrl, { prompt: 'total', authorizeExpenseChanges: 'yes' })).status, 400);
  });
});

test('malformed JSON and agent failure are handled', async () => {
  await withServer(async () => 'unused', async (baseUrl) => {
    assert.equal((await post(baseUrl, '{"prompt":')).status, 400);
  });
  await withServer(async () => { throw new Error('model down'); }, async (baseUrl) => {
    const res = await post(baseUrl, { prompt: 'total' });
    assert.equal(res.status, 502);
  });
});

test('extractFinalText skips tool traffic', () => {
  const result = {
    messages: [
      { type: 'human', content: 'q' },
      { type: 'ai', content: '', tool_calls: [{ name: 'get_total_expenses' }] },
      { type: 'tool', content: 'Total expenses: INR 13,500.' },
      { type: 'ai', content: ANSWER },
    ],
  };
  assert.equal(extractFinalText(result), ANSWER);
});
