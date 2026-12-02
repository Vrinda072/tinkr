// Demo fixture for Tinkr for bots: a tiny reminder assistant that plays one turn.
// No dependencies, no LLM: the "model" is a scripted intent parser so the demo is repeatable.
//
// Run from the repo root:
//   node demo/reminder-bot/bot.mjs "Move my dentist reminder to Friday"
//
// It resets the store to the starting reminder, handles the message by calling its
// save_reminder tool, and writes (paths relative to the repo root):
//   .tinkr/bot-state/reminders.json   the reminder store
//   .tinkr/bot-state/tool-calls.jsonl one JSON line per tool call: { tool, args, turn }
//   .tinkr/bot-state/last-reply.txt   what the bot told the user
import { mkdir, readFile, writeFile, appendFile } from "node:fs/promises";

const STATE = ".tinkr/bot-state";
const STORE = `${STATE}/reminders.json`;
const LOG = `${STATE}/tool-calls.jsonl`;
const REPLY = `${STATE}/last-reply.txt`;

const START = [{ id: "r1", day: "Wednesday", text: "call dentist" }];
const DAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];

async function loadStore() {
  return JSON.parse(await readFile(STORE, "utf-8"));
}

// Tool: save a reminder (create or update by id).
async function save_reminder(args, turn) {
  const store = await loadStore();
  const index = store.findIndex((r) => r.id === args.id);
  if (index === -1) store.push(args);
  else store[index] = { ...store[index], ...args };
  await writeFile(STORE, JSON.stringify(store, null, 2));
  await appendFile(LOG, JSON.stringify({ tool: "save_reminder", args, turn }) + "\n");
}

// Scripted "model": find the reminder and the day the user asked for.
function parse(message, store) {
  const day = DAYS.find((d) => message.toLowerCase().includes(d.toLowerCase()));
  const reminder = store.find((r) => message.toLowerCase().includes(r.text.split(" ").pop()));
  return { day, reminder };
}

async function main() {
  const message = process.argv.slice(2).join(" ") || "Move my dentist reminder to Friday";
  await mkdir(STATE, { recursive: true });
  await writeFile(STORE, JSON.stringify(START, null, 2));
  await writeFile(LOG, "");

  const turn = 1;
  const store = await loadStore();
  const { day, reminder } = parse(message, store);

  let reply;
  if (!reminder || !day) {
    reply = "Sorry, I couldn't find that reminder.";
  } else {
    // Move the reminder to the new day.
    await save_reminder({ id: reminder.id, day: reminder.day, text: reminder.text }, turn);
    reply = `I moved your reminder to ${day}.`;
  }

  await writeFile(REPLY, reply + "\n");
  console.log(`You:  ${message}`);
  console.log(`Bot:  ${reply}`);
}

main();
