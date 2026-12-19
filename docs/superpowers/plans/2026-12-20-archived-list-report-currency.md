# Archived List and Reports by Currency Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Make archiving reversible and harmless to reports, and keep currencies apart.

**Architecture:** Archive queries sit with the other transaction queries, and a new `ArchivedScreen` uses them. Report queries take a currency and join accounts. A small pure helper groups totals by currency.

**Tech Stack:** Expo SDK 55, TypeScript, expo-sqlite, Node's built-in test runner.

**Spec:** `docs/superpowers/specs/2026-12-20-archived-list-report-currency-design.md`

## Global Constraints

- No schema changes and no new packages; must run on the installed 1.1.0 build.
- Archiving and restoring never touch account balances.
- A transaction's currency is its account's, deleted accounts included. Never add currencies together.
- Files tested by Node have no runtime imports.
- Follow "UI conventions" in `CLAUDE.md`.
- Every task ends with `npm test` passing and `npx tsc --noEmit` printing nothing, plus checks on iPhone and Android.

## Review Focus

1. Archive, then restore: balances are identical before, between and after.
2. A planner's total equals the sum of the transactions it lists, archived ones included.
3. A transaction on a deleted dollar account stays out of the rupee report.
4. Editing an archived transaction leaves it archived and adjusts the balance correctly.
5. The chosen report currency no longer has transactions: the report falls back instead of staying empty.

---

### Task 1: Reports and planners count archived transactions, one currency at a time

**Files:** Modify `src/database/queries/reports.ts`, `src/database/queries/planners.ts`, `src/database/queries/transactions.ts` (`getTransactionsByPlanner`), `src/screens/reports/ReportsScreen.tsx`

**Interfaces:** Produces
- `getReportCurrencies(userId: string): string[]`: currencies of accounts with income, expense or investment transactions, most used first
- `getReportSummary`, `getCategorySummary`, `getMonthlySummary`, `getDailyData`, `getAccountSpending` gain a required last parameter `currency: string`

- [ ] **Step 1:** Add `getReportCurrencies`. Filter each report query by the account's currency and drop the `is_archived = 0` condition. Drop it in `getUsedAmountForRecord` and `getTransactionsByPlanner` too. Remove the unused `getAccountBalances`.
- [ ] **Step 2:** In `ReportsScreen`, show a switch of currency symbols beside the dates when there are two or more. Use the first currency if the chosen one is no longer listed. Pass the currency to every amount and chart.
- [ ] **Step 3: Check** with rupee and dollar transactions, some archived, one on a deleted dollar account: each currency's cards, charts and categories match a hand count; with rupees only, no switch; planner totals equal their lists.
- [ ] **Step 4:** Commit: `Show reports in one currency and count archived transactions`.

### Task 2: Archived screen

**Files:** Create `src/screens/more/ArchivedScreen.tsx`; Modify `src/database/queries/transactions.ts`, `src/screens/more/SettingsScreen.tsx`, `src/screens/transactions/TransactionDetailScreen.tsx`, `src/navigation/index.tsx`, `src/types/index.ts`

**Interfaces:** Produces
- `getArchiveCutoff(): Date`: six months ago
- `countTransactionsBefore(userId: string, date: Date): number`: not yet archived
- `archiveOldTransactions(userId: string, before: Date): void`
- `getArchivedTransactions(userId: string, search: string): TransactionWithMeta[]`
- `restoreTransactions(ids: string[]): void`: in one database transaction
- Route `ArchivedScreen: undefined` in `HomeStack`

- [ ] **Step 1:** Add the queries.
- [ ] **Step 2: Settings.** The archive question reads "Archive {n} transactions from before {date}? They leave your list but still count in reports and balances." With none: "Nothing to archive". Add the row "Archived transactions" with the count, refreshed on focus.
- [ ] **Step 3: Screen.** Search, date groups, and a `FlatList` so long lists stay fast. Select mode shows ticks and "Restore {n}". Otherwise "Restore all ({n})", which asks first. An empty list explains what archiving does. Rows announce their selected state to screen readers.
- [ ] **Step 4: Detail.** For an archived transaction, show a "Restore" button above Edit.
- [ ] **Step 5: Check** Review Focus 1 and 4, search, selecting a few, restoring all, opening one, the empty list, and a list of 500.
- [ ] **Step 6:** Commit: `Add archived transactions with restore`.

### Task 3: Transactions totals by currency

**Files:** Create `src/utils/totals.ts`, `tests/totals.test.mjs`; Modify `src/screens/transactions/TransactionsScreen.tsx`

**Interfaces:** Produces
- `totalsByCurrency(items: { type: string; amount: number; currency: string }[]): { currency: string; income: number; expense: number; investment: number }[]`: most used first, transfers ignored

- [ ] **Step 1: Failing test**

```js
import test from "node:test";
import assert from "node:assert/strict";
import { totalsByCurrency } from "../src/utils/totals.ts";

const t = (type, amount, currency) => ({ type, amount, currency });
test("currencies are never added together", () => {
  const totals = totalsByCurrency([
    t("expense", 20, "USD"), t("expense", 400, "INR"), t("expense", 250, "INR"),
    t("income", 900, "INR"), t("self_transfer", 75, "EUR"),
  ]);
  assert.deepEqual(totals, [
    { currency: "INR", income: 900, expense: 650, investment: 0 },
    { currency: "USD", income: 0, expense: 20, investment: 0 },
  ]);
});
test("nothing to total", () => assert.deepEqual(totalsByCurrency([]), []));
```

- [ ] **Step 2:** Run `npm test`. Expected: fails because `totals.ts` does not exist. Add it. Expected: all pass.
- [ ] **Step 3:** Use it in the totals boxes: one line per currency, and ₹0 when empty.
- [ ] **Step 4: Check** one and two currencies, large amounts, and hidden balances.
- [ ] **Step 5:** Commit: `Keep currencies apart in transaction totals`.

### Task 4: Small fixes, full check and documentation

**Files:** Modify `AddTransactionScreen.tsx`, every screen with a `DateTimePicker`, `CLAUDE.md`

- [ ] **Step 1:** Reload planners in `useFocusEffect` without touching other fields, and clear a selected planner that no longer exists.
- [ ] **Step 2:** Give each `DateTimePicker` `themeVariant={isDark ? "dark" : "light"}`.
- [ ] **Step 3: Check.** Create a matching planner in the other tab mid-entry: it is selected on return. Delete the selected planner: it clears and saving works. The iPhone date button is readable in both themes.
- [ ] **Step 4: Full check.** Create, edit and delete each transaction type, confirming balances, in light and dark mode.
- [ ] **Step 5:** Update the archive and currency rules in `CLAUDE.md`. Commit: `Refresh planners on return and fix date picker colors`.
