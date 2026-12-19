# Faster Entry and Automatic Budgets Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Fill in the account, offer the usual categories as buttons, and choose the matching planner.

**Architecture:** Three small queries supply the last account, the most-used categories and the planners that budget for a category. The date rule joins the others in `src/utils/period.ts`. `AddTransactionScreen` uses them and remembers whether the user has made their own choice.

**Tech Stack:** Expo SDK 55, TypeScript, expo-sqlite, Node's built-in test runner.

**Spec:** `docs/superpowers/specs/2026-12-19-faster-entry-automatic-budgets-design.md`

## Global Constraints

- No schema changes and no new packages; must run on the installed 1.1.0 build.
- Most-used window: 90 days. Number of category buttons: 5.
- A planner counts only for categories with `planned_amount > 0`.
- Editing never changes the account or planner automatically.
- Follow "UI conventions" in `CLAUDE.md`. Use inline `gap` on rows whose items have backgrounds.
- Every task ends with `npm test` passing and `npx tsc --noEmit` printing nothing, plus checks on iPhone and Android.

## Review Focus

1. Removing the automatic planner, then changing the date or category: it must not come back.
2. A date picked before the planner starts: not selected.
3. A category linked once, so listed at ₹0: not selected.
4. Opening an old transaction with no planner: stays without one.
5. The last-used account has since been deleted: not preselected.

---

### Task 1: Account and category shortcuts

**Files:** Modify `src/database/queries/transactions.ts`, `src/screens/transactions/AddTransactionScreen.tsx`

**Interfaces:** Produces
- `getLastAccountId(userId: string, type: TransactionType): string | null`: newest by `created_at` among active accounts, preferring rows of `type`, then any type
- `getTopCategoryIds(userId: string, type: TransactionType, since: string, limit: number): string[]`: by number of transactions with `date_time >= since`, ties by most recent

- [ ] **Step 1:** Add both queries.
- [ ] **Step 2: Account.** Add `accountChosen` state, set when the user picks from the account list. For a new transaction, on first load and on type change, set the account from `getLastAccountId`, or the only account if there is one, unless `accountChosen`.
- [ ] **Step 3: Category buttons.** Above the category row, show five wrapping buttons with icon and name: `getTopCategoryIds` for the last 90 days, topped up from `categories`. Role `button`, `accessibilityState.selected`. The row below reads "All categories" until something is chosen.
- [ ] **Step 4: Check.** New user: five buttons, no account when there are two unused ones. Save an expense on Cash and an income on Bank: each type then starts with its own account. Pick an account, change type: it stays. Delete Cash: it is not preselected. The most-used category comes first. Editing keeps the saved values. Long names and dark mode look right.
- [ ] **Step 5:** Commit: `Preselect the last account and show common categories`.

### Task 2: Automatic planner

**Files:** Modify `src/utils/period.ts`, `src/database/queries/planners.ts`, `src/screens/transactions/AddTransactionScreen.tsx`; Test `tests/period.test.mjs`

**Interfaces:** Produces
- `isActiveOn(startDate: string, endDate: string, date: Date): boolean`
- `getPlannerIdsForCategory(userId: string, categoryId: string): string[]`: distinct planners with a record for the category and `planned_amount > 0`

- [ ] **Step 1: Failing test**

```js
test("a planner covers its first day through its last", () => {
  const start = d(2026, 12, 10, 15).toISOString(); // stored with a time of day
  const end = d(2027, 1, 9, 15).toISOString();
  const on = (...x) => p.isActiveOn(start, end, d(...x));
  assert.equal(on(2026, 12, 9, 23, 59), false);
  assert.equal(on(2026, 12, 10, 0, 5), true);
  assert.equal(on(2027, 1, 9, 23, 30), true);
  assert.equal(on(2027, 1, 10, 0, 5), false);
});
```

- [ ] **Step 2:** Run `npm test`. Expected: this test fails because `isActiveOn` is not a function; the others pass.
- [ ] **Step 3:** Add `isActiveOn` and the query. Run `npm test`. Expected: all pass.
- [ ] **Step 4: Selection.** Add `plannerChosen` state, set when the user picks or removes a planner and cleared on type change. For a new transaction without `plannerChosen`, when category, date or type changes: select the planner if exactly one fits, otherwise clear it.
- [ ] **Step 5: Display.** Show "Auto" beside an automatically chosen planner. When two or more fit and none is selected, show them as buttons above the planner row with their dates.
- [ ] **Step 6: Check** every row of the spec's table and all five Review Focus lines, and that the saved transaction counts in the planner's total.
- [ ] **Step 7:** Commit: `Choose the matching planner automatically`.

### Task 3: List fixes, full check and documentation

**Files:** Modify `src/screens/transactions/TransactionsScreen.tsx`, `CLAUDE.md`

- [ ] **Step 1:** With a type, account or category filter on, the empty month reads "No matching transactions in {month}". Give the list a `key` from the month and the All state so it starts at the top.
- [ ] **Step 2: Check.** Scroll down, change month: the new month starts at the top. Filter by Income in a month with only expenses: the new wording shows.
- [ ] **Step 3: Full check.** Create, edit and delete each transaction type and confirm balances. Typing in Note and Description stays above the keyboard.
- [ ] **Step 4:** Document the planner rule in `CLAUDE.md`. Commit: `Fix empty filter message and list position`.
