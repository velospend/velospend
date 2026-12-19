# Archived transactions and reports by currency

Status: approved in conversation on 20 December 2026.

## Why

Archiving is one-way today: archived transactions can't be seen or restored, and they silently vanish
from Reports and planner totals. Reports also add up different currencies as if they were one.

## Goals

- Archived transactions can be found, opened and restored.
- Archiving only tidies the transaction list. Reports and planners stay complete.
- Amounts in different currencies are never added together in Reports or Transactions.

## Not included

Currency conversion, currencies for planners, export, import. No schema changes and no new packages, so
this ships as an update to version 1.1.0.

## Behaviour

**Archived screen.** Opened from Settings, below "Archive Old Transactions", with the number archived.
Grouped by date, newest first, with search over note, description, category and account. Tapping a row
opens its details, which gain a "Restore" button; edit and delete still work. "Select" allows ticking
several and restoring them together. "Restore all" asks first and gives the number. Restoring keeps the
original date and does not change balances, which always included archived transactions.

**Archiving.** The question gives the number and cut-off date. With nothing old enough, it says so.

**Where archived transactions count.** Reports, planner totals and a planner's own transaction list
include them. Home and Transactions, including its search, leave them out.

**Reports.** A switch appears only when transactions exist in more than one currency. It starts on the
most-used currency. Every card, chart and category shows only that currency, with its symbol. A
transaction's currency is its account's, including deleted accounts. Nothing is converted.

**Transactions totals.** One line per currency in each box, most-used first. With one currency it looks
the same as now.

**Small fixes.** Add Transaction reloads its planners on return from another tab, and clears the selected
one if it no longer exists. Date and time pickers follow the app's theme on iPhone.

## Approaches considered

1. **Count archived transactions everywhere except lists (chosen).** One simple rule for the user.
2. Keep leaving them out of reports. Older months would look lower than what was really spent.
3. A switch in Reports to include them. One more thing to understand for little benefit.
