import { tool } from '@langchain/core/tools';
import { z } from 'zod';
import {
  addExpense,
  budgetStatus,
  categoryTotal,
  groupByCategory,
  listExpenses,
  monthlyBudget,
  sumExpenses,
} from './expenses.js';

const inr = (value) => `INR ${value.toLocaleString('en-IN')}`;

function logTool(name, input, result) {
  console.log(`[tool] ${name}(${JSON.stringify(input)}) -> ${result}`);
}

const emptyInput = z.object({});

export const getTotalExpenses = tool(
  () => {
    const total = sumExpenses(listExpenses());
    logTool('get_total_expenses', {}, inr(total));
    return `Total expenses: ${inr(total)}.`;
  },
  {
    name: 'get_total_expenses',
    description: 'Get the total of all recorded expenses for the month.',
    schema: emptyInput,
  },
);

export const getCategoryExpenses = tool(
  ({ category }) => {
    const result = categoryTotal(listExpenses(), category);
    const answer =
      result.count > 0
        ? `${result.category}: ${inr(result.amount)} across ${result.count} expense${result.count === 1 ? '' : 's'}.`
        : `No recorded expenses for "${result.category}". Known categories: ${[...new Set(listExpenses().map((e) => e.category))].join(', ')}.`;
    logTool('get_category_expenses', { category }, answer);
    return answer;
  },
  {
    name: 'get_category_expenses',
    description:
      'Get spending for one category, such as food, travel, shopping, entertainment or utilities. Returns a not-found message for categories with no records.',
    schema: z.object({
      category: z.string().min(1).describe('Expense category to total, for example "food".'),
    }),
  },
);

export const getExpenseBreakdown = tool(
  () => {
    const groups = groupByCategory(listExpenses());
    const total = sumExpenses(listExpenses());
    const body = groups
      .map((group) => `${group.category}: ${inr(group.amount)} (${group.count})`)
      .join('; ');
    const answer = `Spending by category: ${body}. Total: ${inr(total)}.`;
    logTool('get_expense_breakdown', {}, answer);
    return answer;
  },
  {
    name: 'get_expense_breakdown',
    description: 'Get every category total for the month, sorted from highest to lowest, with the overall total.',
    schema: emptyInput,
  },
);

export const getBudgetStatus = tool(
  ({ proposedExpense }) => {
    const status = budgetStatus(listExpenses(), monthlyBudget, proposedExpense ?? 0);
    let answer = `Budget: ${inr(status.budget)}. Spent: ${inr(status.total)}. Remaining: ${inr(status.remaining)}.`;
    if (proposedExpense) {
      answer += status.withinBudget
        ? ` A further ${inr(proposedExpense)} fits within the budget, leaving ${inr(status.remainingAfter)}.`
        : ` A further ${inr(proposedExpense)} exceeds the remaining budget by ${inr(status.shortfall)}.`;
    }
    logTool('get_budget_status', { proposedExpense }, answer);
    return answer;
  },
  {
    name: 'get_budget_status',
    description:
      'Get the monthly budget, total spent, remaining balance, and whether a proposed expense fits. Pass proposedExpense whenever the user asks if they can afford something.',
    schema: z.object({
      proposedExpense: z
        .number()
        .finite()
        .positive()
        .optional()
        .describe('Optional additional amount in INR to test against the remaining budget.'),
    }),
  },
);

export const addExpenseTool = tool(
  ({ category, amount }, config) => {
    if (config?.configurable?.authorizeExpenseChanges !== true) {
      const answer = `Not authorized: adding an expense requires explicit confirmation in this request. ${inr(amount)} for "${category}" was not recorded.`;
      logTool('add_expense', { category, amount }, 'refused (no authorization)');
      return answer;
    }

    const entry = addExpense({ category, amount });
    const status = budgetStatus(listExpenses(), monthlyBudget);
    const answer = `Added ${inr(entry.amount)} to ${entry.category}. New total: ${inr(status.total)}. Remaining budget: ${inr(status.remaining)}. This change is in memory only and resets when the server restarts.`;
    logTool('add_expense', { category, amount }, answer);
    return answer;
  },
  {
    name: 'add_expense',
    description:
      'Record a new expense. Only use this when the user explicitly asks to add an expense and the request is authorized. Amount must be a positive number of INR.',
    schema: z.object({
      category: z.string().min(1).describe('Category for the new expense.'),
      amount: z.number().finite().positive().describe('Expense amount in INR, greater than zero.'),
    }),
  },
);

export const expenseTools = [
  getTotalExpenses,
  getCategoryExpenses,
  getExpenseBreakdown,
  getBudgetStatus,
  addExpenseTool,
];
