# Faster entry and automatic budgets

Status: approved in conversation on 19 December 2026.

## Why

Adding an expense takes too many taps, and expenses only count towards a planner if the user
remembers to link them. A usual expense should be: amount, one tap on a category, Save.

## Goals

- The account is filled in, and the usual categories are one tap away.
- The right planner is chosen without being asked for, and is always visible and changeable before saving.

## Not included

Changing old transactions, repeating planners, import, export. No database schema changes and no new
packages, so this ships as an update to version 1.1.0.

## Behaviour

**Account.** A new transaction starts with the account last used for that type. With no history for
the type, the account last used for anything. With no history at all and only one account, that one.
Otherwise empty. Deleted accounts are never offered. Changing the type picks again unless the user has
chosen an account. For transfers this fills "From" only.

**Category.** Five buttons show the categories used most often in the last 90 days for the current
type. If fewer than five were used, the rest are filled from the normal category order, so a new user
also gets buttons. The full list stays below, and shows the chosen category's name. No category is
preselected.

**Planner.** When a category is chosen, a planner fits if all of these are true:

- it has the same type (expense or income);
- the transaction's date is from its first day through its last day;
- it lists that category with a planned amount above ₹0;
- the account is in rupees, because planners count in rupees. Linking by hand is still possible.

| Planners that fit | Result |
|---|---|
| One | Selected and marked "Auto" |
| Two or more | Shown as buttons; none selected |
| None | Empty |

It is worked out again when the category or date changes. Once the user picks or removes a planner, their
choice stays until they change the type, which clears the planner as it does today. Editing an
existing transaction never changes its planner automatically.

Why the amount matters: linking a transaction adds its category to the planner with ₹0 planned. If
those counted, linking one Travel expense to a Grocery planner would send all later Travel there.

**Transactions list.** With a type, account or category filter on, an empty month says "No matching
transactions in ...". Changing month starts at the top of the list.

## Approaches considered

1. **Show the choice on the form before saving (chosen).** Nothing happens out of sight.
2. Link silently when saving. Fewer things on screen, but a wrong link would go unnoticed.
3. Learn from how past transactions were linked. Flexible, but hard to predict and to explain.
