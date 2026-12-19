# Recurring Expenses and Excel Export Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Recurring items with reminders, and one Excel file with all data, released as 1.2.0.

**Architecture:** Schedule rules are pure functions in `src/utils/recurring.ts`; queries store only the first date and the last settled date, and everything else is computed. One function rebuilds all scheduled notifications from the database. The export builds plain rows in a pure module, and a thin service writes and shares the file.

**Tech Stack:** Expo SDK 55, TypeScript, expo-sqlite, expo-notifications, expo-file-system, expo-sharing, SheetJS 0.20.3, Node's built-in test runner.

**Spec:** `docs/superpowers/specs/2026-12-20-recurring-excel-export-design.md`

## Global Constraints

- Install Expo packages with `npx expo install`; SheetJS only from `https://cdn.sheetjs.com/xlsx-0.20.3/xlsx-0.20.3.tgz`.
- Nothing may be added to the books without a tap.
- Files tested by Node have no runtime imports. Schedule dates are local `YYYY-MM-DD` strings, times `HH:MM`.
- Local notifications only: no push tokens, server or exact-alarm permission.
- Follow "UI conventions" in `CLAUDE.md`.
- Every task ends with `npm test` passing and `npx tsc --noEmit` printing nothing, plus checks on iPhone and Android.
- Starting a cloud build needs the user's approval.

## Review Focus

1. Tapping Add twice quickly, or on Home and then Recurring: one transaction.
2. An item due on the 31st, through February and back to 31 March.
3. Upgrading from 1.1.0 with real data: nothing lost, new screens work.
4. Reminders still scheduled after a skip, pause, delete, "Clear All Data", or with the app closed.
5. Notes with emoji, line breaks or a leading `=` open correctly in Excel.

---

### Task 1: Schedule rules

**Files:** Create `src/utils/recurring.ts`, `tests/recurring.test.mjs`

**Interfaces:** Produces
- `type Frequency = "weekly" | "monthly" | "yearly"`
- `interface Schedule { frequency: Frequency; firstDate: string; remindTime: string; settledUntil: string | null }`
- `toDateKey(date: Date): string`; `toMoment(dateKey: string, time: string): Date`
- `getDueDate(s: Schedule, now: Date): string | null`: latest unsettled date whose reminder time has passed
- `getUpcomingDates(s: Schedule, now: Date, count: number): string[]`: unsettled dates still to come
- `isCurrentSettled(s: Schedule, now: Date): boolean`
- `settleOnAdd(s: Schedule, now: Date): string | null`: new `settledUntil`
- `settleOnResume(s: Schedule, now: Date): string | null`

- [ ] **Step 1: Failing tests**

```js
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
```

- [ ] **Step 2:** Run `npm test`. Expected: fails because `recurring.ts` does not exist. Implement, always counting dates from `firstDate` rather than from the previous date. Expected: all pass.
- [ ] **Step 3:** Commit: `Add schedule rules for recurring items`.

### Task 2: Recurring items, without notifications

**Files:** Create `src/database/queries/recurring.ts`, `src/screens/more/RecurringScreen.tsx`, `src/screens/more/AddRecurringScreen.tsx`, `src/components/common/DueCard.tsx`; Delete `RecurringRemindersScreen.tsx`; Modify `schema.ts`, `transactions.ts`, `planners.ts`, `types/index.ts`, navigation, `HomeScreen`, `MoreScreen`, `AddTransactionScreen`, `SettingsScreen`

**Interfaces:** Consumes Task 1. Produces
- Table `recurring_items`: `id, user_id, type, title, amount, account_id, category_id` (nullable, `ON DELETE SET NULL`), `frequency, first_date, remind_time, settled_until, note, is_active, created_at`. The never-used `recurring_rules` table is dropped.
- `RecurringItem` type, replacing `RecurringRule`; `getRecurringItems(userId)`, `createRecurringItem`, `updateRecurringItem`, `deleteRecurringItem(id)`, `setRecurringActive(item, active)`, `skipRecurringItem(item)`
- `addRecurringItem(item: RecurringItem, expectedDue: string | null): boolean`: false if the item changed since it was shown
- `createTransaction(data, alsoRun?: () => void)`: `alsoRun` runs inside the same database transaction
- `getMatchingPlanners(userId, type, categoryId, currency, date): Planner[]` in `planners.ts`, used by `AddTransactionScreen` too
- Routes `RecurringScreen`, `AddRecurringScreen`, `EditRecurringScreen: { itemId }`; `AddTransactionScreen: { recurringId?: string } | undefined`

- [ ] **Step 1:** Add the table, queries and `getMatchingPlanners`. Adding and settling happen in one database transaction, after re-reading the item.
- [ ] **Step 2: Form.** The "Next date" field starts at today and can't be earlier. On edit it shows the next date; changing it or the frequency restarts the schedule from that date.
- [ ] **Step 3: Recurring screen.** Due cards, then upcoming by date, then paused. Add it to the menu under Finance as "Recurring".
- [ ] **Step 4: Home.** Up to 3 due cards above the accounts, then "See all". Refresh on focus and when the app returns to the front.
- [ ] **Step 5: Edit first.** Prefill Add Transaction from `recurringId`; only saving settles the date.
- [ ] **Step 6:** "Clear All Data" clears the table, and its message mentions recurring items.
- [ ] **Step 7: Check** every rule in the spec, Review Focus 1, balances after each kind of add, deleted account and category, dark mode.
- [ ] **Step 8:** Commit: `Add recurring items with add, edit and skip`.

### Task 3: Reminders

**Files:** Create `src/services/reminders.ts`, `assets/notification-icon.png` (96×96, white on transparent); Modify `App.tsx`, navigation, `RecurringScreen`, `AddRecurringScreen`, `usePrivacyStore`, `SettingsScreen`, `app.json`

**Interfaces:** Produces
- `syncReminders(): Promise<void>`: cancels everything and schedules the next 50 dates across active items, at most 12 each. Calls run one after another.
- `requestReminderPermission(): Promise<boolean>`; `getReminderPermission(): Promise<boolean>`
- `navigationRef` exported from the navigation file

- [ ] **Step 1:** `npx expo install expo-notifications`. Add its plugin with icon and color `#6C63FF`.
- [ ] **Step 2:** Create the Android channel before asking permission. Use `DATE` triggers with identifiers `{itemId}:{date}`. Settling a date also removes its notification from the tray.
- [ ] **Step 3:** Sync at startup and after every change to items, hidden amounts or cleared data. A failure is logged and never blocks saving.
- [ ] **Step 4:** Tapping a notification opens `RecurringScreen`, with the app closed, in the background or open. Each response is handled once.
- [ ] **Step 5: Check** Review Focus 4, permission refused and later allowed, two items due at the same minute, hidden amounts.
- [ ] **Step 6:** Commit: `Remind about recurring items`.

### Task 4: Excel export

**Files:** Create `src/utils/workbook.ts`, `tests/workbook.test.mjs`, `src/services/exportData.ts`; Modify `SettingsScreen`, `App.tsx`

**Interfaces:** Produces
- `type Cell = string | number | null | { value: number; format: string }`
- `buildSheets(data: ExportData): { name: string; rows: Cell[][] }[]`: header row first, ID last
- `toExcelDate(date: Date)` and `toExcelTime(date: Date)`: local date serial with `dd-mm-yyyy`, and day fraction with `hh:mm`
- `exportToExcel(userId: string): Promise<void>`; `removeOldExports(): void`

- [ ] **Step 1: Failing tests** for: 19 December 2026, 21:45 gives serial `46375` and fraction `0.90625`; two planners both called "Grocery" get `P1 · Grocery` and `P2 · Grocery`, and each transaction points to the right one; a deleted account is still named and marked not active; an archived transaction says `Yes`; the sheets and headers match the spec exactly, with `ID` last.
- [ ] **Step 2:** Implement until they pass.
- [ ] **Step 3:** Install SheetJS, `expo-file-system` and `expo-sharing`. Load SheetJS only when exporting. Write strings as text cells, hide the ID column, and set readable column widths.
- [ ] **Step 4:** Settings row "Export to Excel" with a progress state, protected against double taps. If a text is over Excel's limit of 32,767 characters, say which transaction has it. Closing the share menu is not an error.
- [ ] **Step 5: Check** the file from each phone by reading it back and comparing row counts, sums and balances with the database; Review Focus 5; 5,000 transactions; an almost empty app.
- [ ] **Step 6:** Commit: `Export all data to Excel`.

### Task 5: Release 1.2.0

**Files:** Modify `app.json`, `package.json`, `package-lock.json`, `CLAUDE.md`

- [ ] **Step 1:** Set the version to 1.2.0. Update `CLAUDE.md`: recurring, reminders, export, new services, and remove the old "Unfinished pieces" entry. Commit: `Prepare version 1.2.0`.
- [ ] **Step 2:** Full check of every transaction type and balance, then the final review.
- [ ] **Step 3:** Ask the user before pushing and starting the preview build.
- [ ] **Step 4:** On a temporary Android phone, install the 1.1.0 APK, add data, install 1.2.0 over it, and confirm Review Focus 3. Also check a reminder with the app closed and after a restart, and an export. Only then give the user the link.
