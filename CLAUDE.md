# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

VeloSpend is an offline, single-user personal finance app (Expo SDK 55, React Native, TypeScript). All data lives on the device; there is no backend or auth.

## Commands

```bash
npm start                # Expo dev server (also: npm run ios / npm run android)
npx tsc --noEmit         # type check
npm test                 # unit tests (Node 24+, which runs the .ts files directly)
node --test --test-name-pattern="names" tests/*.test.mjs   # one test
npx expo install <pkg>   # add dependencies at SDK-compatible versions

eas build --profile preview --platform android   # internal APK (profiles: development, preview, production)
```

There is no linter. The tests cover only `period.ts` (date rules), `totals.ts`, `recurring.ts` (schedules) and `workbook.ts` (Excel sheets) in `src/utils`, which must stay free of runtime imports so Node can load them. Check screens by hand on iOS and Android.

`runtimeVersion` follows the app version (`app.json`), so EAS updates only reach builds with the same `version`.

## Architecture

**Startup** (`App.tsx`): `createTables()` → `seedGuestUser()` → load theme → render navigation. The first launch seeds a "Guest" user with default categories, Bank and Cash accounts, and a starter planner. Every table is scoped by `user_id`, but there is only ever one user, read via `getFirstUser()` / `useUserStore`.

**Data layer** (`src/database/`): synchronous expo-sqlite (`getAllSync`, `runSync`) through the `getDatabase()` singleton. Query modules in `queries/` map snake_case rows to the camelCase types in `src/types`. A few screens also run SQL directly (e.g. `AddTransactionScreen`, `AddAccountScreen`, `AddCategoryScreen`, `SettingsScreen`), so check those when changing the schema.

- **No migrations.** Tables use `CREATE TABLE IF NOT EXISTS`, so editing a column in `schema.ts` does nothing on existing installs. Add an explicit migration.
- **Stored totals are maintained by hand.** `accounts.current_balance` is adjusted by create/update/deleteTransaction, and `investments.total_invested` by create/deleteInvestmentTransaction. Any new write path must apply and reverse these effects. Planner usage, by contrast, is computed by summing transactions.
- **`update*` functions take a `Partial` but overwrite every column they set**, using defaults for missing fields. Pass the full set of values.
- **Foreign keys are enforced.** Optional references such as a transfer's `category_id` must be `null`, not `""`.
- Deleting an account is a soft delete (`is_active = 0`). Archived transactions (`is_archived = 1`) are left out of Home, Transactions and its search, and shown in `ArchivedScreen`. They still count in reports, planners and balances, so only list queries filter on `is_archived`.
- An `investment` transaction (debits an account) and an `investment_transactions` row (tracks a holding) are separate and not linked.

**State**: Zustand stores hold only shared state (user and accounts, recent transactions, theme, hide-balance). Most screens query SQLite into local state inside `useFocusEffect`, which is how they refresh after navigating back. After changing balances, call `loadAccounts()` from `useUserStore`.

Settings are stored in AsyncStorage under `velospend_settings` (theme, currency and month start share this one JSON object, so merge rather than replace).

**Months**: the user's month can start on any day from 1 to 28 (`monthStartDay` in the settings, read through `useMonthStartStore`). Transactions, Reports and new planners all follow it, so use the helpers in `src/utils/period.ts` instead of calendar-month arithmetic. `date_time` is stored in UTC: group by day in SQL with `date(date_time, 'localtime')`. A planner counts as active through the end of its last day (`isExpiredOn`).

**Automatic planner**: for a new transaction, `AddTransactionScreen` selects the planner if exactly one covers the date and has money planned for the category. Linking adds a category to a planner at 0, so only `planned_amount > 0` counts. Accounts in another currency are skipped, because planners count in `DEFAULT_CURRENCY`. A planner the user picks or removes is left alone, and editing never changes it.

**Recurring items** (`recurring_items`): nothing is ever added without a tap. An item stores only its first date and `settled_until`, the last date added or skipped; due and upcoming dates are computed in `src/utils/recurring.ts`. Use `useRecurring()` for Add, Edit first and Skip. A missed item shows once, however many dates passed.

**Reminders** (`src/services/reminders.ts`): `syncReminders()` makes the scheduled notifications match the database. Call it after any change to recurring items. Import notification functions from `src/services/localNotifications.ts`, not `expo-notifications`, whose main entry crashes Expo Go on Android. Expo Go on Android still can't schedule reminders (it logs "Failed to schedule reminders"), so test them there in a real build.

**Excel export** (`src/services/exportData.ts`): `buildSheets()` in `src/utils/workbook.ts` lays out every table. When a column is added to the schema, add it there too. `FILE_VERSION` marks the layout for a future import, so raise it if existing columns change. `xlsx` is installed from SheetJS's own site, because the npm copy is outdated.

**Navigation** (`src/navigation/index.tsx`): four tabs (Home, Planners, Reports, Calculators), each with its own stack; param lists are in `src/types`. `MoreStackNavigator` is defined but not mounted: the More screens are reached through `HomeStack`, so register new ones there. Add and Edit routes share one component, which switches to edit mode when an id param is present.

## UI conventions

- Styling is NativeWind **v2** (Babel plugin) `className` for layout, with inline `style` for theme colors.
- For dark mode, components shadow the static import: `const { colors: COLORS } = useThemeStore();`. The imported `COLORS` from `src/constants` is light-only, so anything using it at module level will not follow the theme. New colors go in both `COLORS` and `DARK_COLORS`.
- Text that must stay readable uses the semantic tokens as they are: the light and dark values were picked for at least 4.5:1 contrast. Use `link` for tappable text and `primary` for filled buttons with white text.
- Amounts go through `useMoney()` (respects hide-balance) or `formatMoney` from `src/utils` (calculators). Pass the account's `currency` where there is one, and never add up different currencies: use `sumBalancesByCurrency` or `totalsByCurrency`. A transaction's currency is its account's, deleted accounts included. Report queries take one currency, and charts format amounts with `useReportMoney()`. The default-currency setting is saved but does not affect display.
- Shared components in `src/components/common`: `ScreenHeader` (safe area and status bar), `BottomSheet` (all sheets), `PressableScale` (buttons and cards), `SegmentedControl`, `KeyboardForm` (scrolling forms: keeps the focused field above the keyboard), `DatePicker` (follows the app's theme), `ModalSelector` (pickers; `collapsed` puts extra options behind a "Show …" row). A sheet opened from another sheet must be rendered inside it, or iOS will not show it.
- Touchables need `accessibilityRole`, and icon-only ones an `accessibilityLabel`.
- NativeWind v2 fakes `gap-*` with negative margins, which shifts any element that has a background. Use inline `style={{ gap: 8 }}` there.

## Unfinished pieces

`useAccountStore.ts` is an empty file. The investment screens are registered in `HomeStack`, but nothing links to `InvestmentsScreen`.
