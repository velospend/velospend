# Month start, planner picker and keyboard fix

Status: approved in conversation on 19 December 2026.

## Why

VeloSpend should be comfortable for daily use. Three things get in the way today:

1. While typing a description in Add Transaction, the keyboard covers the field.
2. The planner picker lists every planner, expired ones included, so the list is long and confusing.
3. The user is paid on the 10th and thinks in months from the 10th to the 9th, but the app uses
   calendar months, so they must set date filters everywhere.

## Goals

- The field being typed in is always visible, on iPhone and Android.
- The planner picker shows active planners first; expired ones are one tap away.
- One "Month starts on" setting that Transactions, Reports and new planners follow.

## Not in this round

Export/import, faster entry, automatic or repeating budgets, recurring reminders, restoring archived
transactions, mixed currencies in reports, app lock. No database schema changes.

## Must not happen

- Anything changing for people who leave the setting at 1, except the new month view in Transactions
  and 3M/6M covering whole months.
- Dates of existing planners changing.
- An expired planner that is already selected becoming impossible to see when editing.

## Design

### Keyboard

The form scrolls to keep the focused field above the keyboard, including the multi-line description as
it grows. Reproduce the bug before fixing it, then check every text field in Add Transaction on both
platforms.

### Planner picker

- Lists planners of the transaction's type. Expired ones are hidden behind a last row,
  "Show expired planners (N)", which opens them below. The row is absent when there are none.
- Expired means the planner's last day is before the **transaction's date**, not today. A planner is
  active through the end of its last day. (Builder's call: planners that have not started yet stay in
  the main list.)
- Each row shows the planner's dates.
- Searching looks through expired planners too.
- When the selected planner is expired, the list opens with expired planners shown.
- If there are only expired planners, the row is still shown, collapsed.

### Month starts on

- New choice in Settings, 1 to 28, default 1. Days 29 to 31 are left out because some months lack them.
- Stored in the existing `velospend_settings` object in AsyncStorage, merged with the other settings.
- A month is named by its range, for example "10 Dec – 9 Jan". When the start is 1 it shows
  "December 2026".
- **Transactions** opens on the current month, with previous/next arrows and an "All" button. Totals
  follow what is shown. Search looks through all transactions, whatever month is shown. A date range
  chosen in Filters replaces the month until it is cleared. The next arrow stops at the current month.
- **Reports**: Month is the current month; 3M and 6M are the current month plus the previous 2 or 5;
  Year is the 12 months that begin in January on the start day. Before that day in January, Year is still
  the previous year. The income/expense chart groups by the same months.
- **New planners** start with the current month's first and last day. Existing planners are untouched.
- Dates are calculated in the phone's local time.

## Approaches considered

- **Shared month setting with a month view in Transactions (chosen).** Set once, applies everywhere.
- **Change only the calculations and add a "This month" filter.** Less work, but the filter would still
  have to be applied each time, which is the complaint.

## Left to the builder

Component structure, exact wording and styling within the existing UI conventions.
