// Run: node --test demo/taskboard/storage.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import { addTask, loadTasks, saveTasks } from "./storage.mjs";

function memoryStore() {
  const data = new Map();
  return { getItem: (k) => data.get(k) ?? null, setItem: (k, v) => data.set(k, String(v)) };
}

test("adding a task puts it at the end", () => {
  assert.deepEqual(addTask(["Buy milk"], "Call mum"), ["Buy milk", "Call mum"]);
});

test("blank tasks are ignored", () => {
  assert.deepEqual(addTask(["Buy milk"], "   "), ["Buy milk"]);
});

test("saved tasks come back after a reload", () => {
  const store = memoryStore();
  saveTasks(store, ["Buy milk"]);
  assert.deepEqual(loadTasks(store), ["Buy milk"]);
});
