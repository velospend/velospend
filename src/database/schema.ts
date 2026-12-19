import { getDatabase } from "./db";
import { DEFAULT_CATEGORIES } from "../constants";
import uuid from "react-native-uuid";

export const createTables = (): void => {
  const db = getDatabase();

  db.execSync(`
    PRAGMA journal_mode = WAL;
    PRAGMA foreign_keys = ON;
  `);

  // ─── Users ───────────────────────────────────────────────────────────────
  db.execSync(`
    CREATE TABLE IF NOT EXISTS users (
      id          TEXT PRIMARY KEY NOT NULL,
      name        TEXT NOT NULL,
      email       TEXT NOT NULL UNIQUE,
      dob         TEXT NOT NULL,
      city        TEXT NOT NULL,
      country     TEXT NOT NULL,
      created_at  TEXT NOT NULL
    );
  `);

  // ─── Accounts ─────────────────────────────────────────────────────────────
  db.execSync(`
    CREATE TABLE IF NOT EXISTS accounts (
      id               TEXT PRIMARY KEY NOT NULL,
      user_id          TEXT NOT NULL,
      name             TEXT NOT NULL,
      type             TEXT NOT NULL,
      total_amount     REAL NOT NULL DEFAULT 0,
      current_balance  REAL NOT NULL DEFAULT 0,
      currency         TEXT NOT NULL DEFAULT 'INR',
      is_active        INTEGER NOT NULL DEFAULT 1,
      created_at       TEXT NOT NULL,
      FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
    );
  `);

  // ─── Categories ───────────────────────────────────────────────────────────
  db.execSync(`
    CREATE TABLE IF NOT EXISTS categories (
      id          TEXT PRIMARY KEY NOT NULL,
      user_id     TEXT NOT NULL,
      name        TEXT NOT NULL,
      icon        TEXT NOT NULL,
      color       TEXT NOT NULL,
      type        TEXT NOT NULL,
      is_default  INTEGER NOT NULL DEFAULT 0,
      created_at  TEXT NOT NULL,
      FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
    );
  `);

  // ─── Transactions ─────────────────────────────────────────────────────────
  db.execSync(`
    CREATE TABLE IF NOT EXISTS transactions (
      id              TEXT PRIMARY KEY NOT NULL,
      user_id         TEXT NOT NULL,
      type            TEXT NOT NULL,
      account_id      TEXT NOT NULL,
      to_account_id   TEXT,
      category_id     TEXT,
      planner_id      TEXT,
      amount          REAL NOT NULL,
      date_time       TEXT NOT NULL,
      note            TEXT,
      description     TEXT,
      is_archived     INTEGER NOT NULL DEFAULT 0,
      created_at      TEXT NOT NULL,
      FOREIGN KEY (user_id)       REFERENCES users (id) ON DELETE CASCADE,
      FOREIGN KEY (account_id)    REFERENCES accounts (id) ON DELETE CASCADE,
      FOREIGN KEY (category_id)   REFERENCES categories (id) ON DELETE CASCADE,
      FOREIGN KEY (planner_id)    REFERENCES planners (id) ON DELETE SET NULL
    );
  `);

  // ─── Planners ─────────────────────────────────────────────────────────────
  db.execSync(`
    CREATE TABLE IF NOT EXISTS planners (
      id              TEXT PRIMARY KEY NOT NULL,
      user_id         TEXT NOT NULL,
      title           TEXT NOT NULL,
      type            TEXT NOT NULL,
      total_planned   REAL NOT NULL DEFAULT 0,
      start_date      TEXT NOT NULL,
      end_date        TEXT NOT NULL,
      created_at      TEXT NOT NULL,
      FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
    );
  `);

  // ─── Planner Records ──────────────────────────────────────────────────────
  db.execSync(`
    CREATE TABLE IF NOT EXISTS planner_records (
      id              TEXT PRIMARY KEY NOT NULL,
      planner_id      TEXT NOT NULL,
      category_id     TEXT NOT NULL,
      planned_amount  REAL NOT NULL DEFAULT 0,
      note            TEXT,
      description     TEXT,
      created_at      TEXT NOT NULL,
      FOREIGN KEY (planner_id)  REFERENCES planners (id) ON DELETE CASCADE,
      FOREIGN KEY (category_id) REFERENCES categories (id) ON DELETE CASCADE
    );
  `);

  // ─── Investments ──────────────────────────────────────────────────────────
  db.execSync(`
    CREATE TABLE IF NOT EXISTS investments (
      id                 TEXT PRIMARY KEY NOT NULL,
      user_id            TEXT NOT NULL,
      investment_name    TEXT NOT NULL,
      type               TEXT NOT NULL,
      total_invested     REAL NOT NULL DEFAULT 0,
      current_value      REAL NOT NULL DEFAULT 0,
      recurring_type     TEXT NOT NULL,
      recurrence_period  TEXT,
      note               TEXT,
      created_at         TEXT NOT NULL,
      FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
    );
  `);

  // ─── Investment Transactions ──────────────────────────────────────────────
  db.execSync(`
    CREATE TABLE IF NOT EXISTS investment_transactions (
      id            TEXT PRIMARY KEY NOT NULL,
      investment_id TEXT NOT NULL,
      amount        REAL NOT NULL,
      date_time     TEXT NOT NULL,
      account_name  TEXT NOT NULL,
      note          TEXT,
      description   TEXT,
      created_at    TEXT NOT NULL,
      FOREIGN KEY (investment_id) REFERENCES investments (id) ON DELETE CASCADE
    );
  `);

  // ─── Recurring Items ──────────────────────────────────────────────────────
  // An earlier table for this that no version of the app ever wrote to.
  db.execSync(`DROP TABLE IF EXISTS recurring_rules;`);
  // Dates are local "YYYY-MM-DD". See src/utils/recurring.ts for how they are used.
  db.execSync(`
    CREATE TABLE IF NOT EXISTS recurring_items (
      id             TEXT PRIMARY KEY NOT NULL,
      user_id        TEXT NOT NULL,
      type           TEXT NOT NULL,
      title          TEXT NOT NULL,
      amount         REAL NOT NULL,
      account_id     TEXT NOT NULL,
      category_id    TEXT,
      frequency      TEXT NOT NULL,
      first_date     TEXT NOT NULL,
      remind_time    TEXT NOT NULL,
      settled_until  TEXT,
      note           TEXT,
      is_active      INTEGER NOT NULL DEFAULT 1,
      created_at     TEXT NOT NULL,
      FOREIGN KEY (user_id)     REFERENCES users (id) ON DELETE CASCADE,
      FOREIGN KEY (account_id)  REFERENCES accounts (id) ON DELETE CASCADE,
      FOREIGN KEY (category_id) REFERENCES categories (id) ON DELETE SET NULL
    );
  `);
};

// ─── Seed Default Categories ──────────────────────────────────────────────────

export const seedDefaultCategories = (userId: string): void => {
  const db = getDatabase();

  const existing = db.getFirstSync<{ count: number }>(
    `SELECT COUNT(*) as count FROM categories WHERE user_id = ? AND is_default = 1`,
    [userId]
  );

  if (existing && existing.count > 0) return; // already seeded

  const now = new Date().toISOString();

  DEFAULT_CATEGORIES.forEach((cat) => {
    db.runSync(
      `INSERT INTO categories (id, user_id, name, icon, color, type, is_default, created_at)
       VALUES (?, ?, ?, ?, ?, ?, 1, ?)`,
      [uuid.v4() as string, userId, cat.name, cat.icon, cat.color, cat.type, now]
    );
  });
};

export const seedGuestUser = (): string => {
  const db = getDatabase();

  const existing = db.getFirstSync<{ id: string }>(
    `SELECT id FROM users LIMIT 1`
  );

  if (existing) return existing.id;

  const id = uuid.v4() as string;
  const now = new Date().toISOString();

  db.runSync(
    `INSERT INTO users (id, name, email, dob, city, country, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
    [id, "Guest", "", "", "", "", now]
  );

  seedDefaultCategories(id);

// ─── Starter Accounts ─────────────────────────────────────────────────────
  const bankAccountId = uuid.v4() as string;
  const cashAccountId = uuid.v4() as string;

  db.runSync(
    `INSERT INTO accounts (id, user_id, name, type, total_amount, current_balance, currency, is_active, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [bankAccountId, id, "Bank", "savings", 0, 0, "INR", 1, now]
  );

  db.runSync(
    `INSERT INTO accounts (id, user_id, name, type, total_amount, current_balance, currency, is_active, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [cashAccountId, id, "Cash", "cash", 0, 0, "INR", 1, now]
  );

  // ─── Starter Planner ──────────────────────────────────────────────────────
  const plannerId = uuid.v4() as string;
  const startDate = new Date();
  startDate.setDate(1); // first day of current month
  const endDate = new Date(startDate);
  endDate.setMonth(endDate.getMonth() + 1);
  endDate.setDate(0); // last day of current month

  db.runSync(
    `INSERT INTO planners (id, user_id, title, type, total_planned, start_date, end_date, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      plannerId, id, "Grocery",
      "expense", 0,
      startDate.toISOString(),
      endDate.toISOString(),
      now,
    ]
  );

  // ─── Starter Planner Records ──────────────────────────────────────────────
  // find food category from default categories
  const foodCategory = db.getFirstSync<{ id: string }>(
    `SELECT id FROM categories WHERE user_id = ? AND name = 'Food & Dining' LIMIT 1`,
    [id]
  );

  if (foodCategory) {
    db.runSync(
      `INSERT INTO planner_records (id, planner_id, category_id, planned_amount, note, created_at)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [uuid.v4() as string, plannerId, foodCategory.id, 0, "Starter grocery budget", now]
    );
  }

  return id;
};