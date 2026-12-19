import test from "node:test";
import assert from "node:assert/strict";
import { buildSheets, toExcelDate, toExcelTime } from "../src/utils/workbook.ts";

const at = (...args) => new Date(...args).toISOString();
const created_at = at(2026, 0, 1);
const account = (id, name, is_active = 1) => ({ id, name, type: "credit_card", currency: "INR", total_amount: 10, current_balance: 5, is_active, created_at });
const planner = (id) => ({ id, title: "Grocery", type: "expense", total_planned: 100, start_date: at(2026, 11, 10), end_date: at(2027, 0, 9, 23, 59), created_at });
const txn = (id, extra = {}) => ({
  id, type: "expense", account_id: "a1", to_account_id: null, category_id: "c1", planner_id: null,
  amount: 450, date_time: at(2026, 11, 19, 21, 45), created_at, note: "=1+1", description: null, is_archived: 0, ...extra,
});
const data = {
  exportedAt: new Date(2026, 11, 20, 9),
  timeZone: "Asia/Kolkata",
  settings: { currency: "INR", monthStart: 10, theme: "dark" },
  accounts: [account("a1", "Bank"), account("a2", "Old", 0)],
  categories: [{ id: "c1", name: "Food", type: "expense", icon: "food", color: "#fff", is_default: 1 }],
  transactions: [
    txn("t1", { planner_id: "p2" }),
    txn("t2", { type: "self_transfer", to_account_id: "a2", category_id: null, is_archived: 1 }),
  ],
  planners: [planner("p1"), planner("p2")],
  plannerItems: [{ id: "r1", planner_id: "p2", category_id: "c1", planned_amount: 50, note: null, description: null }],
  investments: [], investmentEntries: [],
  recurring: [{ id: "x1", title: "Rent", type: "expense", amount: 9, account_id: "a1", category_id: null, frequency: "monthly", first_date: "2026-12-31", remind_time: "09:00", settled_until: null, is_active: 1, note: null }],
};
const sheets = Object.fromEntries(buildSheets(data).map((s) => [s.name, s.rows]));
const cell = (sheet, row, column) => {
  const value = sheets[sheet][row][sheets[sheet][0].indexOf(column)];
  return value?.value ?? value;
};

test("dates and times are Excel values in local time", () => {
  const date = new Date(2026, 11, 19, 21, 45);
  assert.deepEqual(toExcelDate(date), { value: 46375, format: "dd-mm-yyyy" });
  assert.deepEqual(toExcelTime(date), { value: 0.90625, format: "hh:mm" });
  assert.equal(cell("Transactions", 1, "Date"), 46375);
  assert.equal(cell("Recurring", 1, "First date"), 46387);
  assert.equal(cell("Recurring", 1, "Reminder time"), 0.375);
});
test("planners with the same name stay apart", () => {
  assert.equal(cell("Transactions", 1, "Planner"), "P2 · Grocery");
  assert.equal(cell("Planner items", 1, "Planner"), "P2 · Grocery");
});
test("deleted accounts, transfers and archived transactions", () => {
  assert.equal(cell("Accounts", 2, "Active"), "No");
  assert.equal(cell("Transactions", 2, "Type"), "Transfer");
  assert.equal(cell("Transactions", 2, "To account"), "A2 · Old");
  assert.equal(cell("Transactions", 2, "Archived"), "Yes");
  assert.equal(cell("Transactions", 2, "Category"), null);
});
test("sheets and columns match the design", () => {
  assert.deepEqual(Object.keys(sheets), ["About", "Accounts", "Categories", "Transactions", "Planners", "Planner items", "Investments", "Investment entries", "Recurring"]);
  const headers = {
    Accounts: "Ref, Name, Type, Currency, Starting amount, Current balance, Active, Created, Created at, ID",
    Categories: "Ref, Name, Type, Icon, Color, Built-in, Created at, ID",
    Transactions: "Ref, Date, Time, Type, Amount, Currency, Account, To account, Category, Planner, Note, Description, Archived, Created at, ID",
    Planners: "Ref, Title, Type, Total planned, Start date, End date, Created at, ID",
    "Planner items": "Planner, Category, Planned amount, Note, Description, Created at, ID",
    Investments: "Ref, Name, Type, Total invested, Current value, One-time or recurring, Period, Note, Created at, ID",
    "Investment entries": "Investment, Date, Time, Amount, Account name, Note, Description, Created at, ID",
    Recurring: "Ref, Name, Type, Amount, Account, Category, Frequency, First date, Reminder time, Settled until, Active, Note, Created at, ID",
  };
  for (const [name, columns] of Object.entries(headers)) assert.equal(sheets[name][0].join(", "), columns);
  assert.ok(sheets.About.some((row) => row[0] === "Transactions" && row[1] === 2));
});
test("what an import needs to restore the exact moments", () => {
  assert.equal(cell("Transactions", 1, "Created at"), created_at);
  assert.deepEqual(sheets.About.find((row) => row[0] === "Time zone"), ["Time zone", "Asia/Kolkata"]);
});
