export const monthlyBudget = 20000;

const starterExpenses = [
  { id: 1, category: 'food', amount: 450 },
  { id: 2, category: 'travel', amount: 1200 },
  { id: 3, category: 'shopping', amount: 2500 },
  { id: 4, category: 'food', amount: 800 },
  { id: 5, category: 'entertainment', amount: 1500 },
  { id: 6, category: 'travel', amount: 600 },
  { id: 7, category: 'food', amount: 950 },
  { id: 8, category: 'shopping', amount: 3000 },
  { id: 9, category: 'utilities', amount: 1800 },
  { id: 10, category: 'entertainment', amount: 700 },
];

let expenses = structuredClone(starterExpenses);

export function resetExpenses() {
  expenses = structuredClone(starterExpenses);
}

export function listExpenses() {
  return expenses.map((expense) => ({ ...expense }));
}

export function sumExpenses(list) {
  return list.reduce((total, expense) => total + expense.amount, 0);
}

export function categoryTotal(list, category) {
  const normalized = String(category).trim().toLowerCase();
  const matches = list.filter((expense) => expense.category === normalized);
  return {
    category: normalized,
    amount: sumExpenses(matches),
    count: matches.length,
  };
}

export function groupByCategory(list) {
  const groups = new Map();
  for (const expense of list) {
    const group = groups.get(expense.category) ?? { category: expense.category, amount: 0, count: 0 };
    group.amount += expense.amount;
    group.count += 1;
    groups.set(expense.category, group);
  }
  return [...groups.values()].sort((a, b) => b.amount - a.amount);
}

export function budgetStatus(list, budget, proposedExpense = 0) {
  const total = sumExpenses(list);
  const remaining = budget - total;
  const status = { budget, total, remaining, proposedExpense };
  if (proposedExpense > 0) {
    status.remainingAfter = remaining - proposedExpense;
    status.withinBudget = status.remainingAfter >= 0;
    status.shortfall = status.withinBudget ? 0 : Math.abs(status.remainingAfter);
  }
  return status;
}

export function addExpense({ category, amount }) {
  const entry = {
    id: Math.max(0, ...expenses.map((expense) => expense.id)) + 1,
    category: category.trim().toLowerCase(),
    amount,
  };
  expenses = [...expenses, entry];
  return entry;
}
