import { describe, expect, it } from "vitest";
import { compareValue } from "./found.js";
import { valuesIn } from "./values.js";

const brief = (t: string) => valuesIn(t).map((v) => `${v.kind}:${v.norm}`);

describe("valuesIn", () => {
  const table: [string, string[]][] = [
    ["I moved our call to Friday at 3pm.", ["day:friday", "time:15:00"]],
    ["booked the table for 7:30 pm", ["time:19:30"]],
    ["It's at 12am", ["time:00:00"]],
    ["scheduled it for 15:45", ["time:15:45"]],
    ["moved it to March 7th", ["date:03-07"]],
    ["moved it to 7 March", ["date:03-07"]],
    ["on 2026-03-07", ["date:03-07"]],
    ["sent it to Sam@Example.com", ["email:sam@example.com"]],
    ['created an event called "Team sync"', ["name:team sync"]],
    ["paid $20.50", ["number:20.5"]],
    ["booked for 4 people", ["number:4"]],
    ["I sent the email.", []],
    ["updated 2026 plans", []],
  ];
  it.each(table)("%s", (text, expected) => expect(brief(text)).toEqual(expected));
});

describe("compareValue: the same kind of value in the call", () => {
  const val = (t: string) => valuesIn(t)[0]!;
  const table: [string, string, Record<string, unknown>, unknown, string][] = [
    ["day equal", "Friday", { day: "Friday" }, undefined, "equal"],
    ["day different", "Friday", { day: "Thursday" }, undefined, "different:Thursday"],
    ["day from an ISO date", "Friday", { date: "2026-03-06" }, undefined, "equal"],
    ["day from a different ISO date", "Friday", { date: "2026-03-05" }, undefined, "different:Thursday"],
    ["day not in the call", "Friday", { title: "Sync" }, undefined, "absent"],
    ["day only in the result", "Friday", { id: 1 }, { day: "Wednesday" }, "different:Wednesday"],
    ["time equal", "3pm", { start: "2026-03-06T15:00:00" }, undefined, "equal"],
    ["time different", "3pm", { time: "14:00" }, undefined, "different:14:00"],
    ["date equal", "March 7", { date: "2026-03-07" }, undefined, "equal"],
    ["email equal", "sam@example.com", { to: ["a@x.com", "SAM@example.com"] }, undefined, "equal"],
    ["email different", "sam@example.com", { to: "pat@example.com" }, undefined, "different:pat@example.com"],
    ["email absent", "sam@example.com", { subject: "Hi" }, undefined, "absent"],
    ["money equal", "$20", { price: 20 }, undefined, "equal"],
    ["money different", "$20", { amount: "25.00" }, undefined, "different:25.00"],
    ["money, no money field", "$20", { size: 20 }, undefined, "absent"],
    ["count equal", "4 people", { party: 4 }, undefined, "equal"],
    ["count different", "4 people", { guests: 2 }, undefined, "different:2"],
    ["name inside the call", '"Team sync"', { title: "Weekly Team Sync" }, undefined, "equal"],
    ["name different", '"Team sync"', { title: "Lunch" }, undefined, "different:Lunch"],
    ["name, no name field", '"Team sync"', { id: "e1" }, undefined, "absent"],
  ];
  it.each(table)("%s", (_n, text, args, result, expected) => {
    const c = compareValue(val(text), { args, result });
    const got = c.result === "different" ? `different:${c.actual}` : c.result;
    expect(got).toBe(expected);
  });
});
