import { test } from "node:test";
import assert from "node:assert/strict";
import { toAmount, left, money, byCategory } from "./budget.mjs";

test("reads whole amounts", () => {
  assert.equal(toAmount("40"), 40);
});

test("keeps the cents", () => {
  assert.equal(toAmount("62.75"), 62.75);
});

test("works out what is left this month", () => {
  assert.equal(left([{ amount: 500, category: "Rent" }]), 1500);
  assert.equal(money(1500), "$1,500.00");
});

test("adds up each category", () => {
  assert.deepEqual(byCategory([{ amount: 10, category: "Food" }, { amount: 5, category: "Food" }]), { Food: 15 });
});
