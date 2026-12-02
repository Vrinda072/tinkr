// Task storage for the task board demo. `store` is anything with getItem/setItem
// (localStorage in the browser, a Map-like stub in tests).
const KEY = "tasks";

export function loadTasks(store) {
  try {
    return JSON.parse(store.getItem(KEY) ?? "[]");
  } catch {
    return [];
  }
}

export function saveTasks(store, tasks) {
  // Planted bug (same as the page): tasks are never written.
  void store;
  void tasks;
}

export function addTask(tasks, text) {
  const trimmed = text.trim();
  return trimmed ? [...tasks, trimmed] : tasks;
}
