import test from "node:test";
import assert from "node:assert/strict";
import * as r from "../src/utils/recurring.ts";

const s = (frequency, firstDate, settledUntil = null) => ({ frequency, firstDate, remindTime: "09:00", settledUntil });
const at = (y, m, d, h = 12) => new Date(y, m - 1, d, h);

test("due from the reminder time until settled", () => {
  assert.equal(r.getDueDate(s("monthly", "2027-01-05"), at(2027, 1, 5, 8)), null);
  assert.equal(r.getDueDate(s("monthly", "2027-01-05"), at(2027, 1, 5, 9)), "2027-01-05");
  assert.equal(r.getDueDate(s("monthly", "2027-01-05", "2027-01-05"), at(2027, 1, 20)), null);
});
test("missed months show once, for the latest", () => {
  assert.equal(r.getDueDate(s("monthly", "2027-01-05"), at(2027, 4, 7)), "2027-04-05");
});
test("the 31st uses the last day of short months and returns", () => {
  assert.deepEqual(r.getUpcomingDates(s("monthly", "2027-01-31"), at(2027, 1, 31), 3), ["2027-02-28", "2027-03-31", "2027-04-30"]);
});
test("weekly and yearly, including 29 February", () => {
  assert.deepEqual(r.getUpcomingDates(s("weekly", "2026-12-28"), at(2026, 12, 28), 2), ["2027-01-04", "2027-01-11"]);
  assert.deepEqual(r.getUpcomingDates(s("yearly", "2028-02-29"), at(2028, 3, 1), 1), ["2029-02-28"]);
});
test("adding late settles the due date and keeps the schedule", () => {
  const rent = s("monthly", "2027-01-05");
  assert.equal(r.settleOnAdd(rent, at(2027, 1, 7)), "2027-01-05");
  assert.deepEqual(r.getUpcomingDates({ ...rent, settledUntil: "2027-01-05" }, at(2027, 1, 7), 1), ["2027-02-05"]);
});
test("adding early settles this month's date only", () => {
  assert.equal(r.settleOnAdd(s("monthly", "2027-01-05"), at(2027, 1, 2)), "2027-01-05");
  assert.equal(r.settleOnAdd(s("monthly", "2027-01-05", "2027-01-05"), at(2027, 1, 20)), "2027-01-05");
  assert.equal(r.settleOnAdd(s("monthly", "2027-02-05"), at(2027, 1, 20)), null);
  assert.equal(r.settleOnAdd(s("weekly", "2027-01-10"), at(2027, 1, 4)), "2027-01-10"); // Monday, Sunday
});
test("resuming ignores dates missed while paused", () => {
  const paused = s("monthly", "2027-01-05");
  const settledUntil = r.settleOnResume(paused, at(2027, 4, 7));
  assert.equal(r.getDueDate({ ...paused, settledUntil }, at(2027, 4, 7)), null);
  assert.deepEqual(r.getUpcomingDates({ ...paused, settledUntil }, at(2027, 4, 7), 1), ["2027-05-05"]);
});
test("whether the current month is settled", () => {
  assert.equal(r.isCurrentSettled(s("monthly", "2027-01-05", "2027-01-05"), at(2027, 1, 20)), true);
  assert.equal(r.isCurrentSettled(s("monthly", "2027-01-05", "2027-01-05"), at(2027, 2, 1)), false);
});
