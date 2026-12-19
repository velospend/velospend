import { getDatabase } from "../db";
import { Transaction, TransactionType, TransactionWithMeta } from "../../types";
import uuid from "react-native-uuid";
import { updateAccountBalance } from "./accounts";

export const createTransaction = (
  data: Omit<Transaction, "id" | "createdAt">
): Transaction => {
  const db = getDatabase();
  const id = uuid.v4() as string;
  const createdAt = new Date().toISOString();

  db.withTransactionSync(() => {
    db.runSync(
      `INSERT INTO transactions
       (id, user_id, type, account_id, to_account_id, category_id, planner_id,
        amount, date_time, note, description, is_archived, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?)`,
      [
        id, data.userId, data.type, data.accountId,
        data.toAccountId ?? null, data.categoryId || null,
        data.plannerId ?? null, data.amount, data.dateTime,
        data.note ?? null, data.description ?? null, createdAt,
      ]
    );

    // update account balance automatically
    if (data.type === "expense" || data.type === "investment") {
      updateAccountBalance(data.accountId, data.amount, "subtract");
    } else if (data.type === "income") {
      updateAccountBalance(data.accountId, data.amount, "add");
    } else if (data.type === "self_transfer" && data.toAccountId) {
      updateAccountBalance(data.accountId, data.amount, "subtract");
      updateAccountBalance(data.toAccountId, data.amount, "add");
    }
  });

  return { ...data, id, createdAt };
};

export const getTransactionsByUser = (
  userId: string,
  limit: number = 20,
  offset: number = 0
): Transaction[] => {
  const db = getDatabase();
  const rows = db.getAllSync<any>(
    `SELECT * FROM transactions 
     WHERE user_id = ? AND is_archived = 0
     ORDER BY date_time DESC LIMIT ? OFFSET ?`,
    [userId, limit, offset]
  );
  return rows.map(mapTransaction);
};

export const getRecentTransactions = (
  userId: string,
  limit: number = 5
): Transaction[] => {
  const db = getDatabase();
  const rows = db.getAllSync<any>(
    `SELECT * FROM transactions
     WHERE user_id = ? AND is_archived = 0
     ORDER BY date_time DESC LIMIT ?`,
    [userId, limit]
  );
  return rows.map(mapTransaction);
};

/** Archived ones included, so the list adds up to the planner's total. */
export const getTransactionsByPlanner = (
  plannerId: string,
  categoryId: string
): Transaction[] => {
  const db = getDatabase();
  const rows = db.getAllSync<any>(
    `SELECT * FROM transactions
     WHERE planner_id = ? AND category_id = ?
     ORDER BY date_time DESC`,
    [plannerId, categoryId]
  );
  return rows.map(mapTransaction);
};

export const deleteTransaction = (id: string): void => {
  const db = getDatabase();

  db.withTransactionSync(() => {
    // get transaction before deleting to reverse balance
    const txn = db.getFirstSync<any>(
      `SELECT * FROM transactions WHERE id = ?`, [id]
    );

    if (txn) {
      // reverse the balance effect
      if (txn.type === "expense" || txn.type === "investment") {
        updateAccountBalance(txn.account_id, txn.amount, "add");
      } else if (txn.type === "income") {
        updateAccountBalance(txn.account_id, txn.amount, "subtract");
      } else if (txn.type === "self_transfer") {
        updateAccountBalance(txn.account_id, txn.amount, "add");
        if (txn.to_account_id) {
          updateAccountBalance(txn.to_account_id, txn.amount, "subtract");
        }
      }
    }

    db.runSync(`DELETE FROM transactions WHERE id = ?`, [id]);
  });
};

/** Transactions before this moment are old enough to archive. */
export const getArchiveCutoff = (): Date => {
  const sixMonthsAgo = new Date();
  sixMonthsAgo.setMonth(sixMonthsAgo.getMonth() - 6);
  return sixMonthsAgo;
};

/** How many transactions archiving would hide. */
export const countTransactionsBefore = (userId: string, date: Date): number =>
  getDatabase().getFirstSync<{ count: number }>(
    `SELECT COUNT(*) as count FROM transactions
     WHERE user_id = ? AND date_time < ? AND is_archived = 0`,
    [userId, date.toISOString()]
  )?.count ?? 0;

// Archiving and restoring only hide and show: balances always include both.

export const archiveOldTransactions = (userId: string, before: Date): void => {
  getDatabase().runSync(
    `UPDATE transactions SET is_archived = 1
     WHERE user_id = ? AND date_time < ? AND is_archived = 0`,
    [userId, before.toISOString()]
  );
};

export const countArchivedTransactions = (userId: string): number =>
  getDatabase().getFirstSync<{ count: number }>(
    `SELECT COUNT(*) as count FROM transactions WHERE user_id = ? AND is_archived = 1`,
    [userId]
  )?.count ?? 0;

export const restoreTransactions = (ids: string[]): void => {
  const db = getDatabase();
  db.withTransactionSync(() => {
    ids.forEach((id) => db.runSync(`UPDATE transactions SET is_archived = 0 WHERE id = ?`, [id]));
  });
};

const mapTransaction = (row: any): Transaction => ({
  id: row.id,
  userId: row.user_id,
  type: row.type,
  accountId: row.account_id,
  toAccountId: row.to_account_id ?? undefined,
  categoryId: row.category_id,
  plannerId: row.planner_id ?? undefined,
  amount: row.amount,
  dateTime: row.date_time,
  note: row.note ?? undefined,
  description: row.description ?? undefined,
  isArchived: row.is_archived === 1,
  createdAt: row.created_at,
});

/** The active account last used for this type, or for any type if there is none. */
export const getLastAccountId = (userId: string, type: TransactionType): string | null =>
  getDatabase().getFirstSync<{ account_id: string }>(
    `SELECT t.account_id FROM transactions t
     JOIN accounts a ON a.id = t.account_id AND a.is_active = 1
     WHERE t.user_id = ?
     ORDER BY t.type = ? DESC, t.created_at DESC LIMIT 1`,
    [userId, type]
  )?.account_id ?? null;

/** Categories by how often they were used since a date, most used first. */
export const getTopCategoryIds = (
  userId: string,
  type: TransactionType,
  since: string,
  limit: number
): string[] =>
  getDatabase()
    .getAllSync<{ category_id: string }>(
      `SELECT category_id FROM transactions
       WHERE user_id = ? AND type = ? AND date_time >= ? AND category_id IS NOT NULL
       GROUP BY category_id
       ORDER BY COUNT(*) DESC, MAX(date_time) DESC LIMIT ?`,
      [userId, type, since, limit]
    )
    .map((row) => row.category_id);

export const getPreviousNotes = (userId: string): string[] => {
  const db = getDatabase();
  const rows = db.getAllSync<any>(
    `SELECT DISTINCT note FROM transactions 
     WHERE user_id = ? AND note IS NOT NULL AND note != ''
     ORDER BY created_at DESC LIMIT 50`,
    [userId]
  );
  return rows.map((row) => row.note);
};

export const getFilteredTransactions = (
  userId: string,
  filters: {
    type?: string;
    accountId?: string;
    categoryId?: string;
    startDate?: string;
    endDate?: string;
  }
): Transaction[] => {
  const db = getDatabase();

  let query = `SELECT * FROM transactions WHERE user_id = ? AND is_archived = 0`;
  const params: any[] = [userId];

  if (filters.type) {
    query += ` AND type = ?`;
    params.push(filters.type);
  }
  if (filters.accountId) {
    query += ` AND account_id = ?`;
    params.push(filters.accountId);
  }
  if (filters.categoryId) {
    query += ` AND category_id = ?`;
    params.push(filters.categoryId);
  }
  if (filters.startDate) {
    query += ` AND date_time >= ?`;
    params.push(filters.startDate);
  }
  if (filters.endDate) {
    query += ` AND date_time <= ?`;
    params.push(filters.endDate);
  }

  query += ` ORDER BY date_time DESC`;

  const rows = db.getAllSync<any>(query, params);
  return rows.map(mapTransaction);
};

export const getTransactionById = (id: string): Transaction | null => {
  const db = getDatabase();
  const row = db.getFirstSync<any>(
    `SELECT * FROM transactions WHERE id = ?`,
    [id]
  );
  if (!row) return null;
  return mapTransaction(row);
};

export const updateTransaction = (
  id: string,
  data: Partial<Omit<Transaction, "id" | "createdAt">>
): void => {
  const db = getDatabase();

  db.withTransactionSync(() => {
    // get old transaction to reverse its balance effect first
    const old = db.getFirstSync<any>(
      `SELECT * FROM transactions WHERE id = ?`, [id]
    );

    if (old) {
      // reverse old balance effect
      if (old.type === "expense" || old.type === "investment") {
        updateAccountBalance(old.account_id, old.amount, "add");
      } else if (old.type === "income") {
        updateAccountBalance(old.account_id, old.amount, "subtract");
      } else if (old.type === "self_transfer") {
        updateAccountBalance(old.account_id, old.amount, "add");
        if (old.to_account_id) {
          updateAccountBalance(old.to_account_id, old.amount, "subtract");
        }
      }
    }

    // update transaction in DB
    db.runSync(
      `UPDATE transactions SET
        type = ?, account_id = ?, to_account_id = ?, category_id = ?,
        planner_id = ?, amount = ?, date_time = ?, note = ?,
        description = ?
       WHERE id = ?`,
      [
        data.type ?? "expense",
        data.accountId ?? "",
        data.toAccountId ?? null,
        data.categoryId || null,
        data.plannerId ?? null,
        data.amount ?? 0,
        data.dateTime ?? new Date().toISOString(),
        data.note ?? null,
        data.description ?? null,
        id,
      ]
    );

    // apply new balance effect
    if (data.type === "expense" || data.type === "investment") {
      updateAccountBalance(data.accountId!, data.amount!, "subtract");
    } else if (data.type === "income") {
      updateAccountBalance(data.accountId!, data.amount!, "add");
    } else if (data.type === "self_transfer") {
      updateAccountBalance(data.accountId!, data.amount!, "subtract");
      if (data.toAccountId) {
        updateAccountBalance(data.toAccountId, data.amount!, "add");
      }
    }
  });
};

export const getFilteredTransactionsWithMeta = (
  userId: string,
  filters: {
    type?: string;
    accountId?: string;
    categoryId?: string;
    startDate?: string;
    endDate?: string;
  }
): TransactionWithMeta[] => {
  const db = getDatabase();

  let query = `
    SELECT t.*,
      a.name as account_name,
      a.currency as account_currency,
      c.name as category_name,
      c.icon as category_icon,
      c.color as category_color
    FROM transactions t
    LEFT JOIN accounts a ON t.account_id = a.id
    LEFT JOIN categories c ON t.category_id = c.id
    WHERE t.user_id = ? AND t.is_archived = 0
  `;
  const params: any[] = [userId];

  if (filters.type) {
    query += ` AND t.type = ?`;
    params.push(filters.type);
  }
  if (filters.accountId) {
    query += ` AND t.account_id = ?`;
    params.push(filters.accountId);
  }
  if (filters.categoryId) {
    query += ` AND t.category_id = ?`;
    params.push(filters.categoryId);
  }
  if (filters.startDate) {
    query += ` AND t.date_time >= ?`;
    params.push(filters.startDate);
  }
  if (filters.endDate) {
    query += ` AND t.date_time <= ?`;
    params.push(filters.endDate);
  }

  query += ` ORDER BY t.date_time DESC`;

  const rows = db.getAllSync<any>(query, params);
  return rows.map((row) => ({
    ...mapTransaction(row),
    accountName: row.account_name || "Unknown",
    accountCurrency: row.account_currency || undefined,
    categoryName: row.category_name || "",
    categoryIcon: row.category_icon || "",
    categoryColor: row.category_color || "",
  }));
};

export const getRecentTransactionsWithMeta = (
  userId: string,
  limit: number = 5
): TransactionWithMeta[] => {
  const db = getDatabase();
  const rows = db.getAllSync<any>(
    `SELECT t.*,
      a.name as account_name,
      a.currency as account_currency,
      c.name as category_name,
      c.icon as category_icon,
      c.color as category_color
     FROM transactions t
     LEFT JOIN accounts a ON t.account_id = a.id
     LEFT JOIN categories c ON t.category_id = c.id
     WHERE t.user_id = ? AND t.is_archived = 0
     ORDER BY t.date_time DESC LIMIT ?`,
    [userId, limit]
  );
  return rows.map((row) => ({
    ...mapTransaction(row),
    accountName: row.account_name || "Unknown",
    accountCurrency: row.account_currency || undefined,
    categoryName: row.category_name || "",
    categoryIcon: row.category_icon || "",
    categoryColor: row.category_color || "",
  }));
};

/** Matches note, description, category and account. An empty search returns everything. */
const findTransactions = (
  userId: string,
  query: string,
  archived: boolean
): TransactionWithMeta[] => {
  const db = getDatabase();
  const searchQuery = `%${query}%`;

  const rows = db.getAllSync<any>(
    `SELECT t.*,
      a.name as account_name,
      a.currency as account_currency,
      c.name as category_name,
      c.icon as category_icon,
      c.color as category_color
     FROM transactions t
     LEFT JOIN accounts a ON t.account_id = a.id
     LEFT JOIN categories c ON t.category_id = c.id
     WHERE t.user_id = ? AND t.is_archived = ?
     AND (t.note LIKE ? OR t.description LIKE ? OR c.name LIKE ? OR a.name LIKE ? OR ? = '%%')
     ORDER BY t.date_time DESC`,
    [userId, archived ? 1 : 0, searchQuery, searchQuery, searchQuery, searchQuery, searchQuery]
  );

  return rows.map((row) => ({
    ...mapTransaction(row),
    accountName: row.account_name || "Unknown",
    accountCurrency: row.account_currency || undefined,
    categoryName: row.category_name || "",
    categoryIcon: row.category_icon || "",
    categoryColor: row.category_color || "",
  }));
};

export const searchTransactions = (userId: string, query: string): TransactionWithMeta[] =>
  findTransactions(userId, query, false);

export const getArchivedTransactions = (userId: string, search: string): TransactionWithMeta[] =>
  findTransactions(userId, search.trim(), true);
