# Month Start, Planner Picker and Keyboard Fix Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Keep the typed field visible, hide expired planners until asked for, and let the user's month start on any day from 1 to 28.

**Architecture:** All date rules live in one pure file, `src/utils/period.ts`, tested with Node. A small Zustand store holds the start day, and Transactions, Reports and Add Planner read it. The keyboard fix is a reusable form wrapper that replaces the unmaintained keyboard library.

**Tech Stack:** Expo SDK 55, React Native 0.83, TypeScript, Zustand, AsyncStorage, expo-sqlite, Node 24's built-in test runner.

**Spec:** `docs/superpowers/specs/2026-12-19-month-start-planner-picker-keyboard-design.md`

## Global Constraints

- Month start: whole numbers 1 to 28, default 1.
- Stored as `monthStartDay` in the AsyncStorage object `velospend_settings`; merge, never replace.
- No database schema changes. No new dependencies, native or otherwise.
- All dates are in the phone's local time.
- Existing planners' dates never change.
- Follow "UI conventions" in `CLAUDE.md`: theme colors from `useThemeStore()`, `accessibilityRole` on touchables, labels on icon-only buttons.
- Order: Task 6 (the keyboard bug) first, since it depends on nothing else, then Tasks 1 to 5, then 7.
- Every task ends with `npx tsc --noEmit` printing nothing. Commit to `main`; do not push.

## Review Focus

1. A transaction at 11:30 pm or 12:15 am on the boundary day lands in the right local month (Task 1 test).
2. A planner whose stored end time is 3 pm is still active at 9 pm that day (Task 1 test).
3. "Clear All Data" resets the month start at once, without restarting (Task 2 check).
4. An empty month says so and offers "Show all", so old transactions don't look lost (Task 4 check).
5. A one-day date range in Filters or Reports includes that whole day (Task 1 test, Tasks 4 and 5 checks).

## Files

| File | Responsibility |
|---|---|
| `src/utils/period.ts` (new) | Month, range and expiry rules. No imports. |
| `tests/period.test.mjs` (new) | Tests for the above |
| `src/store/useMonthStartStore.ts` (new) | Loads and saves the start day |
| `src/screens/more/MonthStartScreen.tsx` (new) | Choosing the day |
| `src/components/common/MonthSwitcher.tsx` (new) | Arrows, month name and All button |
| `src/components/common/KeyboardForm.tsx` (new) | Scroll view that keeps the focused field visible |
| `src/components/common/ModalSelector.tsx` | Gains an optional collapsed group |
| Screens, `App.tsx`, `navigation/index.tsx`, `types/index.ts`, `queries/reports.ts` | Use the above |

---

### Task 1: Date rules

**Files:**
- Create: `src/utils/period.ts`, `tests/period.test.mjs`
- Modify: `package.json` (script `"test": "TZ=Asia/Kolkata node --test tests/*.test.mjs"`)

**Interfaces — Produces:**

```ts
export interface Period { start: Date; end: Date } // local 00:00:00.000 to 23:59:59.999
export type ReportKind = "this_month" | "3_months" | "6_months" | "this_year";
export const toStartDay: (value: unknown) => number; // anything but a whole number 1-28 becomes 1
export const startOfDay: (date: Date) => Date;
export const endOfDay: (date: Date) => Date;         // both return new dates
export const getPeriod: (date: Date, startDay: number) => Period;
export const shiftPeriod: (period: Period, months: number, startDay: number) => Period;
export const periodsBetween: (start: Date, end: Date, startDay: number) => Period[]; // oldest first, first and last cut to the range
export const getReportRange: (kind: ReportKind, now: Date, startDay: number) => Period;
export const formatPeriod: (period: Period, startDay: number, now?: Date) => string;
export const isExpiredOn: (endDate: string, date: Date) => boolean;
```

- [ ] **Step 1: Write the failing tests**

```js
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
```

- [ ] **Step 2:** Run `npm test`. Expected: FAIL, cannot find `src/utils/period.ts`.
- [ ] **Step 3: Implement `src/utils/period.ts`.** Build dates with `new Date(year, month, day)`, never by adding milliseconds. `formatPeriod` adds the end year only when the period ends before `now`'s year. Use only type syntax Node can strip (no enums).
- [ ] **Step 4:** Run `npm test`. Expected: 9 tests pass.
- [ ] **Step 5:** Type check and commit: `Add month period rules with tests`.

---

### Task 2: "Month starts on" setting

**Files:**
- Create: `src/store/useMonthStartStore.ts`, `src/screens/more/MonthStartScreen.tsx`
- Modify: `App.tsx`, `src/screens/more/SettingsScreen.tsx`, `src/navigation/index.tsx` (HomeStack), `src/types/index.ts` (`HomeStackParamList`)

**Interfaces:**
- Consumes: `toStartDay`
- Produces: `useMonthStartStore` with `{ startDay: number; loadStartDay: () => Promise<void>; setStartDay: (day: number) => Promise<void> }`; route `MonthStartScreen: undefined`

- [ ] **Step 1: Store.** Same shape as `useThemeStore`. `setStartDay` re-reads the saved object and merges `monthStartDay`. `loadStartDay` sets 1 when nothing is saved.
- [ ] **Step 2:** Load it in `App.tsx`'s existing `Promise.all`.
- [ ] **Step 3: `MonthStartScreen`.** `ScreenHeader` titled "Month starts on", the text "Choose the day your month begins, such as your payday.", and a 7-column grid of 1 to 28 with the saved day filled in `primary`. Each button is at least 44pt high, with the label `Day N` and a selected state. Tapping saves and goes back, like `CurrencyScreen`.
- [ ] **Step 4: Settings row** under Default Currency, in the same style: icon `calendar-start`, title "Month starts on", subtitle `Day N`.
- [ ] **Step 5:** In "Clear All Data", call `loadStartDay()` right after the settings are removed.
- [ ] **Step 6: Check on iPhone and Android.** Choose 10: Settings shows "Day 10", including after a restart. Change theme and currency: still "Day 10". Clear All Data: "Day 1" without a restart.
- [ ] **Step 7:** Type check and commit: `Add month start setting`.

---

### Task 3: Planner dates and picker

**Files:**
- Modify: `src/components/common/ModalSelector.tsx`, `src/screens/transactions/AddTransactionScreen.tsx`, `src/screens/planners/AddPlannerScreen.tsx`, `src/screens/planners/PlannersScreen.tsx`

**Interfaces:**
- Consumes: `isExpiredOn`, `getPeriod`, `useMonthStartStore`
- Produces: optional `ModalSelector` prop `collapsed?: { options: ModalOption[]; noun: string }`

- [ ] **Step 1: `ModalSelector`.** With `collapsed.options` present, add a last row with a chevron: "Show {noun} (N)", or "Hide {noun}" when open, with the options below it. A search looks through both groups and hides the row. Each time the sheet opens, start expanded only if `selectedId` is in the collapsed group. Other pickers look the same as before.
- [ ] **Step 2: Add Transaction.** Split planners of the chosen type with `isExpiredOn(p.endDate, dateTime)` and pass `noun: "expired planners"`. Subtitle: dates, then amount, for example `10 Dec – 9 Jan · ₹5,000`.
- [ ] **Step 3: Planners tab.** Use `isExpiredOn(p.endDate, new Date())` in all three places that compare end dates, so both screens agree.
- [ ] **Step 4: Add Planner.** For new planners only, start with `getPeriod(new Date(), startDay)`.
- [ ] **Step 5: Check on iPhone and Android** with one active and two expired planners:
  - Only the active one shows, then "Show expired planners (2)"; tapping it reveals both.
  - Searching an expired planner's name finds it.
  - Setting the transaction date inside an expired planner's dates moves that planner to the main list.
  - Editing a transaction linked to an expired planner opens with it visible and ticked.
  - With start day 10, a new planner shows 10 Dec to 9 Jan. An existing planner's dates are unchanged.
- [ ] **Step 6:** Type check and commit: `Hide expired planners until asked for`.

---

### Task 4: Month view in Transactions

**Files:**
- Create: `src/components/common/MonthSwitcher.tsx`
- Modify: `src/screens/transactions/TransactionsScreen.tsx`

**Interfaces:**
- Consumes: `getPeriod`, `shiftPeriod`, `formatPeriod`, `startOfDay`, `endOfDay`, `useMonthStartStore`
- Produces: `MonthSwitcher` with props `{ label: string; canGoNext: boolean; isAll: boolean; onPrevious: () => void; onNext: () => void; onToggleAll: () => void }`

- [ ] **Step 1: `MonthSwitcher`.** Arrow buttons labelled "Previous month" and "Next month" (disabled when `canGoNext` is false), the month name between them, and an "All" chip with a selected state. While All is on, the name reads "All transactions" and both arrows are disabled.
- [ ] **Step 2: Screen state.** Keep `monthOffset` (0 is the current month, never above 0) and `showAll`. Work out the period from today's date on each load, so it stays right after midnight or a settings change.
- [ ] **Step 3: Which dates apply.** Search text: all transactions. Otherwise a From or To date in Filters: that range, using `startOfDay`/`endOfDay`, with the switcher hidden. Otherwise All: no dates. Otherwise: the month. The switcher sits under the title, above the totals, and is also hidden during a search.
- [ ] **Step 4: Empty month.** Show "No transactions in {month name}" and a "Show all" button that turns All on.
- [ ] **Step 5: Check on iPhone and Android** with start day 10 and transactions on 9 and 10 December: each appears only in its own month, totals match the list, Next is disabled on the current month, search finds both, a one-day filter shows that whole day, clearing it returns to the month, and an empty month offers "Show all". Repeat the first check with start day 1.
- [ ] **Step 6:** Type check and commit: `Show transactions by month`.

---

### Task 5: Reports follow the month start

**Files:**
- Modify: `src/database/queries/reports.ts`, `src/screens/reports/ReportsScreen.tsx`

**Interfaces:**
- Consumes: `getReportRange`, `periodsBetween`, `startOfDay`, `endOfDay`, `Period`, `useMonthStartStore`
- Produces: `getMonthlySummary(userId: string, periods: Period[]): MonthlySummary[]`, where `MonthlySummary` is `{ start: Date; income: number; expense: number }`

- [ ] **Step 1: Queries.** Delete `getDateRange`. `getMonthlySummary` returns one entry per period, empty ones included, using `getReportSummary` for each. This also removes the old grouping by UTC month.
- [ ] **Step 2: Screen.** Use `getReportRange(period, new Date(), startDay)`, or `startOfDay(customStart)` to `endOfDay(customEnd)` for Custom. Chart labels are the short month name of each `start`. Add `startDay` to the load callback's dependencies.
- [ ] **Step 3:** Show the range under the period buttons for every period, not only Custom, so "Month" is clear.
- [ ] **Step 4: Check on iPhone and Android** with the Task 4 data: Month matches the Transactions totals for the same month; 3M shows three groups of bars with each transaction in the right one; Year shows all 12 labels without overlapping; a one-day Custom range includes that whole day.
- [ ] **Step 5:** Type check and commit: `Make reports follow the month start`.

---

### Task 6: Keep the typed field visible

**Files:**
- Create: `src/components/common/KeyboardForm.tsx`
- Modify: `src/screens/transactions/AddTransactionScreen.tsx`, `package.json`, `package-lock.json`

**Interfaces — Produces:** `KeyboardForm` with props `{ children: ReactNode; contentContainerStyle?: StyleProp<ViewStyle> }`

- [ ] **Step 1: Reproduce** on iPhone and Android, with the on-screen keyboard: open Add Transaction, tap Description, type four lines; then again going from Note straight to Description with the keyboard open. Record what is covered, with screenshots. If neither platform shows the bug, stop and ask the user for their phone model and Android version.
- [ ] **Step 2: Implement `KeyboardForm`.** A `ScrollView` with `keyboardShouldPersistTaps="handled"` and `keyboardDismissMode="on-drag"`. Add bottom padding equal to the part of the form the keyboard covers. When the keyboard appears, focus moves to another field, or the content grows, measure the focused input in the window and scroll so its bottom is 24pt above the keyboard. If the input is taller than the visible space, align its bottom, where typing happens. Ignore inputs outside this form, such as a picker's search box.
- [ ] **Step 3:** Use it in Add Transaction in place of `KeyboardAwareScrollView`. Delete `isPickerOpen` and the commented-out scroll and keyboard code around the form. Run `npm uninstall react-native-keyboard-aware-scroll-view`.
- [ ] **Step 4: Check on iPhone and Android.** Repeat Step 1: every typed line stays visible. Then check Amount, Note with its suggestions, a picker search (no warning in the log), dragging to close the keyboard, and that Save can be reached with the keyboard open.
- [ ] **Step 5:** Type check and commit: `Keep the focused field above the keyboard`.

---

### Task 7: Full check and documentation

**Files:** Modify: `CLAUDE.md`

- [ ] **Step 1:** Run `npm test` and `npx tsc --noEmit`. Expected: 9 pass, no type errors.
- [ ] **Step 2:** On iPhone and Android, in light and dark mode: create, edit and delete an expense, income, investment and transfer, confirming balances each time; open every screen changed in this plan.
- [ ] **Step 3: `CLAUDE.md`.** Add `npm test`, replace "There is no test runner" with what the tests cover, and document `period.ts`, the `monthStartDay` setting, `KeyboardForm` and the collapsed group in `ModalSelector`.
- [ ] **Step 4:** Commit: `Document month periods and tests`.
