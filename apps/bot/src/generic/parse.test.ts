import { describe, expect, it } from "vitest";
import { parseAction } from "./parse.js";

describe("parseAction", () => {
  const table: [string, string | null, string | null, string?][] = [
    // clause, action, phrase, what
    ["I sent the email.", "send", "sent the email", "email"],
    ["I emailed Sam the invoice.", "send", "emailed Sam the invoice", "email"],
    ["I've booked the table for 7pm.", "book", "booked the table for 7pm", "table"],
    ["I moved your reminder to Friday.", "move", "moved your reminder to Friday", "reminder"],
    ["I deleted the old files.", "delete", "deleted the old files", "files"],
    ["Done! I created an event called Team sync.", "create", "created an event called Team sync", "event"],
    ["Sent the email.", "send", "sent the email", "email"],
    ["Your reminder has been moved to Friday.", "move", "moved your reminder to Friday", "reminder"],
    ["I cancelled the subscription.", "cancel", "cancelled the subscription", "subscription"],
    ["I paid the invoice.", "pay", "paid the invoice", "invoice"],
    ["I invited Maya.", "invite", "invited Maya", "maya"],
    ["I ordered a pizza.", "order", "ordered a pizza", "pizza"],
    ["I added milk to your list.", "add", "added milk to your list", "milk"],
    ["I looked at the calendar.", null, null],
    ["The weather is sunny.", null, null],
  ];
  it.each(table)("%s", (clause, action, phrase, what) => {
    const p = parseAction(clause);
    expect(p?.action.name ?? null).toBe(action);
    expect(p?.phrase ?? null).toBe(phrase);
    if (what) expect(p?.what).toBe(what);
  });
});
