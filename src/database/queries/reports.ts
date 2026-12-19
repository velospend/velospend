import { getDatabase } from "../db";
import { Period } from "../../utils/period";

export interface MonthlySummary {
  start: Date;
  income: number;
  expense: number;
}

export interface CategorySummary {
  categoryId: string;
  categoryName: string;
  categoryColor: string;
  categoryIcon: string;
  total: number;
  percentage: number;
}

export interface ReportSummary {
  totalIncome: number;
  totalExpense: number;
  totalInvestment: number;
  savings: number;
}

export interface DailyData {
  /** Local date, YYYY-MM-DD */
  date: string;
  income: number;
  expense: number;
}

export interface AccountBalance {
  accountId: string;
  accountName: string;
  accountType: string;
  balance: number;
  percentage: number;
}

// Archived transactions count here: archiving only hides them from lists.
// Currencies are never added together, so every report is for one currency,
// which is that of the transaction's account.

/** Currencies that have something to report, most used first. */
export const getReportCurrencies = (userId: string): string[] =>
  getDatabase()
    .getAllSync<{ currency: string }>(
      `SELECT a.currency FROM transactions t
       JOIN accounts a ON a.id = t.account_id
       WHERE t.user_id = ? AND t.type != 'self_transfer'
       GROUP BY a.currency
       ORDER BY COUNT(*) DESC, a.currency`,
      [userId]
    )
    .map((row) => row.currency);

export const getReportSummary = (
  userId: string,
  startDate: string,
  endDate: string,
  currency: string
): ReportSummary => {
  const rows = getDatabase().getAllSync<{ type: string; total: number }>(
    `SELECT t.type, SUM(t.amount) as total FROM transactions t
     JOIN accounts a ON a.id = t.account_id
     WHERE t.user_id = ? AND a.currency = ?
     AND t.date_time >= ? AND t.date_time <= ?
     GROUP BY t.type`,
    [userId, currency, startDate, endDate]
  );
  const totalOf = (type: string) => rows.find((row) => row.type === type)?.total ?? 0;

  const totalIncome = totalOf("income");
  const totalExpense = totalOf("expense");
  const totalInvestment = totalOf("investment");
  const savings = totalIncome - totalExpense - totalInvestment;

  return { totalIncome, totalExpense, totalInvestment, savings };
};

/** One entry per period, including the ones with no transactions. */
export const getMonthlySummary = (
  userId: string,
  periods: Period[],
  currency: string
): MonthlySummary[] =>
  periods.map(({ start, end }) => {
    const { totalIncome, totalExpense } = getReportSummary(
      userId,
      start.toISOString(),
      end.toISOString(),
      currency
    );
    return { start, income: totalIncome, expense: totalExpense };
  });

export const getCategorySummary = (
  userId: string,
  startDate: string,
  endDate: string,
  type: "expense" | "income",
  currency: string
): CategorySummary[] => {
  const db = getDatabase();

  const rows = db.getAllSync<any>(
    `SELECT 
      t.category_id,
      c.name as category_name,
      c.color as category_color,
      c.icon as category_icon,
      SUM(t.amount) as total
     FROM transactions t
     JOIN accounts a ON a.id = t.account_id
     LEFT JOIN categories c ON t.category_id = c.id
     WHERE t.user_id = ? AND t.type = ? AND a.currency = ?
     AND t.date_time >= ? AND t.date_time <= ?
     AND t.category_id IS NOT NULL
     GROUP BY t.category_id
     ORDER BY total DESC`,
    [userId, type, currency, startDate, endDate]
  );

  const grandTotal = rows.reduce((sum: number, row: any) => sum + row.total, 0);

  return rows.map((row) => ({
    categoryId: row.category_id,
    categoryName: row.category_name || "Unknown",
    categoryColor: row.category_color || "#95A5A6",
    categoryIcon: row.category_icon || "tag",
    total: row.total,
    percentage: grandTotal > 0 ? (row.total / grandTotal) * 100 : 0,
  }));
};

export const getDailyData = (
  userId: string,
  startDate: string,
  endDate: string,
  currency: string
): DailyData[] =>
  getDatabase().getAllSync<DailyData>(
    `SELECT
      date(t.date_time, 'localtime') as date,
      SUM(CASE WHEN t.type = 'income' THEN t.amount ELSE 0 END) as income,
      SUM(CASE WHEN t.type = 'expense' THEN t.amount ELSE 0 END) as expense
     FROM transactions t
     JOIN accounts a ON a.id = t.account_id
     WHERE t.user_id = ? AND a.currency = ?
     AND t.date_time >= ? AND t.date_time <= ?
     GROUP BY date(t.date_time, 'localtime')
     ORDER BY date ASC`,
    [userId, currency, startDate, endDate]
  );

export const getAccountSpending = (
  userId: string,
  startDate: string,
  endDate: string,
  currency: string
): AccountBalance[] => {
  const db = getDatabase();

  const rows = db.getAllSync<any>(
    `SELECT 
      a.id as accountId,
      a.name as accountName,
      a.type as accountType,
      COALESCE(SUM(CASE WHEN t.type = 'expense' THEN t.amount ELSE 0 END), 0) as balance
     FROM accounts a
     LEFT JOIN transactions t ON a.id = t.account_id
       AND t.date_time >= ?
       AND t.date_time <= ?
     WHERE a.user_id = ? AND a.currency = ?
     GROUP BY a.id
     ORDER BY balance DESC`,
    [startDate, endDate, userId, currency]
  );

  const total = rows.reduce((sum: number, row: any) => sum + row.balance, 0);

  return rows
    .filter((row) => row.balance > 0)
    .map((row) => ({
      accountId: row.accountId,
      accountName: row.accountName,
      accountType: row.accountType,
      balance: row.balance,
      percentage: total > 0 ? (row.balance / total) * 100 : 0,
    }));
};