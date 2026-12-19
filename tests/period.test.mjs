import test from "node:test";
import assert from "node:assert/strict";
import * as p from "../src/utils/period.ts";

const d = (y, m, day, h = 0, min = 0) => new Date(y, m - 1, day, h, min);
const show = (x) => `${x.start.toDateString()} > ${x.end.toDateString()}`;

test("month from the 10th", () => {
  const dec = "Thu Dec 10 2026 > Sat Jan 09 2027";
  assert.equal(show(p.getPeriod(d(2026, 12, 19), 10)), dec);
  assert.equal(show(p.getPeriod(d(2027, 1, 9, 23, 30), 10)), dec);
  assert.equal(show(p.getPeriod(d(2026, 12, 10, 0, 15), 10)), dec);
  assert.equal(show(p.getPeriod(d(2026, 12, 9, 23, 30), 10)), "Tue Nov 10 2026 > Wed Dec 09 2026");
});
test("start day 1 is the calendar month, 28 works in February", () => {
  assert.equal(show(p.getPeriod(d(2026, 12, 19), 1)), "Tue Dec 01 2026 > Thu Dec 31 2026");
  assert.equal(show(p.getPeriod(d(2027, 2, 28), 28)), "Sun Feb 28 2027 > Sat Mar 27 2027");
});
test("periods cover whole days", () => {
  const x = p.getPeriod(d(2026, 12, 19), 10);
  assert.equal(x.start.getTime(), d(2026, 12, 10).getTime());
  assert.equal(x.end.getTime(), d(2027, 1, 10).getTime() - 1);
});
test("shifting crosses years", () => {
  const x = p.getPeriod(d(2026, 12, 19), 10);
  assert.equal(show(p.shiftPeriod(x, 1, 10)), "Sun Jan 10 2027 > Tue Feb 09 2027");
  assert.equal(show(p.shiftPeriod(x, -12, 10)), "Wed Dec 10 2025 > Fri Jan 09 2026");
});
test("report ranges end with the current month", () => {
  const r = (kind, now = d(2026, 12, 19)) => show(p.getReportRange(kind, now, 10));
  assert.equal(r("this_month"), "Thu Dec 10 2026 > Sat Jan 09 2027");
  assert.equal(r("3_months"), "Sat Oct 10 2026 > Sat Jan 09 2027");
  assert.equal(r("6_months"), "Fri Jul 10 2026 > Sat Jan 09 2027");
  assert.equal(r("this_year"), "Sat Jan 10 2026 > Sat Jan 09 2027");
  assert.equal(r("this_year", d(2027, 1, 5)), "Sat Jan 10 2026 > Sat Jan 09 2027");
});
test("splitting a range cuts the first and last month", () => {
  assert.deepEqual(p.periodsBetween(d(2026, 11, 20), p.endOfDay(d(2026, 12, 12)), 10).map(show), [
    "Fri Nov 20 2026 > Wed Dec 09 2026",
    "Thu Dec 10 2026 > Sat Dec 12 2026",
  ]);
  const day = d(2026, 12, 19);
  assert.equal(p.periodsBetween(p.startOfDay(day), p.endOfDay(day), 10).length, 1);
});
test("names", () => {
  const now = d(2026, 12, 19);
  assert.equal(p.formatPeriod(p.getPeriod(now, 10), 10, now), "10 Dec – 9 Jan");
  assert.equal(p.formatPeriod(p.getPeriod(d(2025, 11, 12), 10), 10, now), "10 Nov – 9 Dec 2025");
  assert.equal(p.formatPeriod(p.getPeriod(now, 1), 1, now), "December 2026");
});
test("a planner lasts through its final day", () => {
  const end = d(2026, 12, 9, 15).toISOString();
  assert.equal(p.isExpiredOn(end, d(2026, 12, 9, 21)), false);
  assert.equal(p.isExpiredOn(end, d(2026, 12, 10, 0, 1)), true);
  assert.equal(p.isExpiredOn(end, d(2026, 11, 20)), false);
});
test("bad saved values fall back to 1", () => {
  for (const v of [undefined, null, 0, 29, 3.5, "10", NaN]) assert.equal(p.toStartDay(v), 1);
  assert.equal(p.toStartDay(28), 28);
});
test("a planner's dates read as a range", () => {
  const now = d(2026, 12, 19);
  assert.equal(p.formatRange(d(2026, 12, 1), d(2026, 12, 31), now), "1 Dec – 31 Dec");
  assert.equal(p.formatRange(d(2025, 10, 10), d(2025, 11, 9), now), "10 Oct – 9 Nov 2025");
});
test("year is the 12 months that begin in January, even mid-year", () => {
  const year = p.getReportRange("this_year", d(2026, 6, 15), 10);
  assert.equal(p.formatRange(year.start, year.end, d(2027, 6, 15)), "10 Jan – 9 Jan");
  assert.equal(year.end.getFullYear(), 2027);
  assert.equal(p.periodsBetween(year.start, year.end, 10).length, 12);
  // 5 January still belongs to the year that began the January before.
  assert.equal(p.getReportRange("this_year", d(2027, 1, 5), 10).start.getFullYear(), 2026);
});
test("a planner covers its first day through its last", () => {
  const start = d(2026, 12, 10, 15).toISOString(); // stored with a time of day
  const end = d(2027, 1, 9, 15).toISOString();
  const on = (...x) => p.isActiveOn(start, end, d(...x));
  assert.equal(on(2026, 12, 9, 23, 59), false);
  assert.equal(on(2026, 12, 10, 0, 5), true);
  assert.equal(on(2027, 1, 9, 23, 30), true);
  assert.equal(on(2027, 1, 10, 0, 5), false);
});

test("archiving keeps whole days and handles short months", async () => {
  const { getArchiveCutoff } = await import("../src/utils/period.ts");
  assert.deepEqual(getArchiveCutoff(new Date(2026, 11, 20, 15, 30)), new Date(2026, 5, 20));
  assert.deepEqual(getArchiveCutoff(new Date(2026, 7, 31, 9)), new Date(2026, 1, 28));
});
