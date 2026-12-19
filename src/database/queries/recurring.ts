import uuid from "react-native-uuid";
import { getDatabase } from "../db";
import { RecurringItem, RecurringItemWithMeta } from "../../types";
import { getDueDate, settleOnAdd, settleOnResume } from "../../utils/recurring";
import { getMatchingPlanners } from "./planners";
import { createTransaction } from "./transactions";

type RecurringData = Omit<RecurringItem, "id" | "createdAt" | "isActive">;

const SELECT = `
  SELECT r.*, a.name AS account_name, a.currency AS account_currency, a.is_active AS account_active,
    c.name AS category_name, c.icon AS category_icon, c.color AS category_color
  FROM recurring_items r
  JOIN accounts a ON a.id = r.account_id
  LEFT JOIN categories c ON c.id = r.category_id`;

const mapItem = (row: any): RecurringItemWithMeta => ({
  id: row.id,
  userId: row.user_id,
  type: row.type,
  title: row.title,
  amount: row.amount,
  accountId: row.account_id,
  categoryId: row.category_id,
  frequency: row.frequency,
  firstDate: row.first_date,
  remindTime: row.remind_time,
  settledUntil: row.settled_until,
  note: row.note ?? undefined,
  isActive: row.is_active === 1,
  createdAt: row.created_at,
  accountName: row.account_name,
  accountCurrency: row.account_currency,
  isAccountDeleted: row.account_active !== 1,
  categoryName: row.category_name,
  categoryIcon: row.category_icon,
  categoryColor: row.category_color,
});

export const getRecurringItems = (userId: string): RecurringItemWithMeta[] =>
  getDatabase()
    .getAllSync<any>(`${SELECT} WHERE r.user_id = ? ORDER BY r.title COLLATE NOCASE`, [userId])
    .map(mapItem);

export const getRecurringItemById = (id: string): RecurringItemWithMeta | null => {
  const row = getDatabase().getFirstSync<any>(`${SELECT} WHERE r.id = ?`, [id]);
  return row ? mapItem(row) : null;
};

export const createRecurringItem = (data: RecurringData): void => {
  getDatabase().runSync(
    `INSERT INTO recurring_items
     (id, user_id, type, title, amount, account_id, category_id, frequency,
      first_date, remind_time, settled_until, note, is_active, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?)`,
    [
      uuid.v4() as string, data.userId, data.type, data.title, data.amount, data.accountId,
      data.categoryId, data.frequency, data.firstDate, data.remindTime, data.settledUntil,
      data.note ?? null, new Date().toISOString(),
    ]
  );
};

export const updateRecurringItem = (id: string, data: Omit<RecurringData, "userId">): void => {
  getDatabase().runSync(
    `UPDATE recurring_items SET type = ?, title = ?, amount = ?, account_id = ?, category_id = ?,
      frequency = ?, first_date = ?, remind_time = ?, settled_until = ?, note = ? WHERE id = ?`,
    [
      data.type, data.title, data.amount, data.accountId, data.categoryId, data.frequency,
      data.firstDate, data.remindTime, data.settledUntil, data.note ?? null, id,
    ]
  );
};

export const deleteRecurringItem = (id: string): void => {
  getDatabase().runSync(`DELETE FROM recurring_items WHERE id = ?`, [id]);
};

const setSettledUntil = (id: string, date: string | null): void => {
  getDatabase().runSync(`UPDATE recurring_items SET settled_until = ? WHERE id = ?`, [date, id]);
};

export const setRecurringActive = (item: RecurringItem, isActive: boolean): void => {
  getDatabase().runSync(
    `UPDATE recurring_items SET is_active = ?, settled_until = ? WHERE id = ?`,
    [
      isActive ? 1 : 0,
      isActive ? settleOnResume(item, new Date()) : item.settledUntil,
      item.id,
    ]
  );
};

/** The date waiting for Add or Skip. Paused items are never due. */
export const getItemDueDate = (item: RecurringItem, now: Date = new Date()): string | null =>
  item.isActive ? getDueDate(item, now) : null;

export const skipRecurringItem = (id: string, dueDate: string): void => setSettledUntil(id, dueDate);

/** Marks the current date as done. Pass to `createTransaction` so both are saved together. */
export const settleByAdding = (id: string): void => {
  const item = getRecurringItemById(id);
  if (item) setSettledUntil(id, settleOnAdd(item, new Date()));
};

/**
 * Creates today's transaction from an item. `expectedDue` is the due date the user was
 * looking at: if it has been settled since (a second tap, say), nothing is added.
 */
export const addRecurringItem = (id: string, expectedDue: string | null): boolean => {
  const item = getRecurringItemById(id);
  if (!item || !item.categoryId || item.isAccountDeleted) return false;
  const now = new Date();
  if (getItemDueDate(item, now) !== expectedDue) return false;

  const planners = getMatchingPlanners(
    item.userId, item.type, item.categoryId, item.accountCurrency, now
  );
  createTransaction(
    {
      userId: item.userId,
      type: item.type,
      accountId: item.accountId,
      categoryId: item.categoryId,
      plannerId: planners.length === 1 ? planners[0].id : undefined,
      amount: item.amount,
      dateTime: now.toISOString(),
      note: item.title,
      description: item.note,
      isArchived: false,
    },
    () => settleByAdding(id)
  );
  return true;
};
