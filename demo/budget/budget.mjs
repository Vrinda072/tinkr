// Money maths for the Tally budget app. Shared by the page and the tests.
export const BUDGET = 2000;

// Planted bug for the demo: parseInt drops the cents, so $62.75 counts as $62.
export function toAmount(text) {
  return parseInt(String(text).replace(/[^0-9.]/g, ""), 10) || 0;
}

export function spent(expenses) {
  return expenses.reduce((sum, e) => sum + e.amount, 0);
}

export function left(expenses, budget = BUDGET) {
  return budget - spent(expenses);
}

export function money(n) {
  return n.toLocaleString("en-US", { style: "currency", currency: "USD" });
}

export function byCategory(expenses) {
  const out = {};
  for (const e of expenses) out[e.category] = (out[e.category] ?? 0) + e.amount;
  return out;
}
