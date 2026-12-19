# Recurring expenses and Excel export

Status: approved in conversation on 20 December 2026.

## Why

Rent, subscriptions and salary are typed in again every month, and are easy to forget. And all data lives
on one phone with no way to take a copy.

## Goals

- Keep recurring items in one place, be reminded, and add each with one tap.
- Nothing is ever added without a tap.
- One Excel file holds everything, is readable by a person, and can be imported by a later version.

## Not included

Import, recurring transfers, linking an ordinary transaction to a recurring item, an Add button on the
notification itself, scheduled or automatic exports, password protection, the profile (name, birth date).

## Recurring items

**An item** has a type (expense, income or investment), name, amount, account, category, note, frequency
(weekly, monthly, yearly), next date and reminder time. It can be edited, paused and deleted. Deleting it
never touches transactions.

**Due.** An item is due from its reminder time until it is added or skipped. Several missed dates show as
one due item, for the latest date. Due items appear on Home and at the top of the Recurring screen, each
with Add, Edit first and Skip.

**Add** creates a transaction dated now and settles the due date. The matching planner is selected by the
same rule as in Add Transaction. **Edit first** opens Add Transaction filled in; saving settles the due
date, leaving does not. **Skip** settles it without a transaction.

**Add now** works on an item that isn't due, and asks first. If its next date falls in the current
calendar month (week from Monday, or year, to match the frequency), that date is settled too. If the current one is
already settled, the question says so, and adding again changes no dates.

**Dates.** The schedule never moves with the day something is added. The 29th to 31st become the last day
of shorter months and then return. Pausing sets no reminders; resuming ignores dates missed meanwhile.

**If the account or category was deleted,** Add opens Edit first with that field empty.

**Reminders.** A phone notification such as "Rent is due · ₹15,000". The amount is left out while amounts
are hidden in the app. Tapping opens the Recurring screen. Permission is asked when the first item is
saved. If refused, the screen says notifications are off, with a link to the phone's settings. Reminders
may be a few minutes late.

## Excel export

Settings, "Export to Excel" says the file isn't password protected, then creates
`VeloSpend-YYYY-MM-DD.xlsx` and opens the share menu.

| Sheet | Columns |
|---|---|
| About | File version, exported on, rows per sheet, currency, month start, theme |
| Accounts | Ref, Name, Type, Currency, Starting amount, Current balance, Active, Created |
| Categories | Ref, Name, Type, Icon, Color, Built-in |
| Transactions | Ref, Date, Time, Type, Amount, Currency, Account, To account, Category, Planner, Note, Description, Archived |
| Planners | Ref, Title, Type, Total planned, Start date, End date |
| Planner items | Planner, Category, Planned amount, Note, Description |
| Investments | Ref, Name, Type, Total invested, Current value, One-time or recurring, Period, Note |
| Investment entries | Investment, Date, Time, Amount, Account name, Note, Description |
| Recurring | Ref, Name, Type, Amount, Account, Category, Frequency, First date, Reminder time, Settled until, Active, Note |

References read "A1 · Bank". Every sheet except About ends with a hidden ID column. Dates, times and
amounts are real Excel values, so they sort and add up. Archived transactions and deleted accounts are
included. The copy kept in the app's private cache is removed at the next start.

## Release

Version 1.2.0, as a new build installed over 1.1.0. Existing data must survive.

## Approaches considered

1. **Schedule one notification per date, refreshed whenever something changes (chosen).** Settled dates
   are simply not scheduled. Up to 50 are kept ahead, so reminders continue if the app isn't opened.
2. Repeating system notifications. They can't skip a month that is settled, and handle the 31st badly.
3. Add items automatically. Rejected by the user: adding is a manual choice.
