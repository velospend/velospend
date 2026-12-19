// Turns database rows into the sheets of the Excel export. A later import reads
// this layout, so raise FILE_VERSION when changing it.

export const FILE_VERSION = 1;

export type Cell = string | number | null | { value: number; format: string };

export interface Sheet {
  name: string;
  rows: Cell[][];
}

/** A row as stored: column names are those in src/database/schema.ts. */
type Row = Record<string, any>;

export interface ExportData {
  exportedAt: Date;
  /** Dates and times in the file are local to it. */
  timeZone: string;
  settings: { currency: string; monthStart: number; theme: string };
  accounts: Row[];
  categories: Row[];
  transactions: Row[];
  planners: Row[];
  plannerItems: Row[];
  investments: Row[];
  investmentEntries: Row[];
  recurring: Row[];
}

const DAY_MS = 24 * 60 * 60 * 1000;

/** Excel counts days from 30 December 1899 and has no time zones. */
export const toExcelDate = (date: Date): Cell => ({
  value:
    (Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) - Date.UTC(1899, 11, 30)) /
    DAY_MS,
  format: "dd-mm-yyyy",
});

export const toExcelTime = (date: Date): Cell => ({
  value:
    (((date.getHours() * 60 + date.getMinutes()) * 60 + date.getSeconds()) * 1000 +
      date.getMilliseconds()) /
    DAY_MS,
  format: "hh:mm",
});

const dateCell = (iso: string): Cell => toExcelDate(new Date(iso));
const timeCell = (iso: string): Cell => toExcelTime(new Date(iso));

/** From a local "YYYY-MM-DD" and "HH:MM". */
const localDate = (dateKey: string, time = "00:00"): Date => {
  const [year, month, day] = dateKey.split("-").map(Number);
  const [hours, minutes] = time.split(":").map(Number);
  return new Date(year, month - 1, day, hours, minutes);
};

const yesNo = (value: number): string => (value ? "Yes" : "No");

/** "credit_card" becomes "Credit card". */
const label = (value: string | null): string | null => {
  if (!value) return null;
  if (value === "self_transfer") return "Transfer";
  const words = value.replace(/_/g, " ");
  return words[0].toUpperCase() + words.slice(1);
};

/** The last columns of every table: for importing later, not for reading. */
export const HIDDEN_COLUMNS = ["Created at", "ID"];

export const buildSheets = (data: ExportData): Sheet[] => {
  // Names can repeat, so rows refer to each other as "A1 · Bank".
  const refs = new Map<string, string>();
  const addRefs = (rows: Row[], letter: string, name: string) =>
    rows.forEach((row, index) => refs.set(row.id, `${letter}${index + 1} · ${row[name]}`));
  addRefs(data.accounts, "A", "name");
  addRefs(data.categories, "C", "name");
  addRefs(data.planners, "P", "title");
  addRefs(data.investments, "I", "investment_name");
  const refTo = (id: string | null): string | null => (id && refs.get(id)) || null;

  const currencies = new Map(data.accounts.map((row) => [row.id, row.currency]));

  const table = (name: string, rows: Row[], columns: [string, (row: Row, index: number) => Cell][]): Sheet => ({
    name,
    rows: [
      [...columns.map(([title]) => title), ...HIDDEN_COLUMNS],
      ...rows.map((row, index) => [...columns.map(([, read]) => read(row, index)), row.created_at, row.id]),
    ],
  });

  const tables = [
    table("Accounts", data.accounts, [
      ["Ref", (_, i) => `A${i + 1}`],
      ["Name", (r) => r.name],
      ["Type", (r) => label(r.type)],
      ["Currency", (r) => r.currency],
      ["Starting amount", (r) => r.total_amount],
      ["Current balance", (r) => r.current_balance],
      ["Active", (r) => yesNo(r.is_active)],
      ["Created", (r) => dateCell(r.created_at)],
    ]),
    table("Categories", data.categories, [
      ["Ref", (_, i) => `C${i + 1}`],
      ["Name", (r) => r.name],
      ["Type", (r) => label(r.type)],
      ["Icon", (r) => r.icon],
      ["Color", (r) => r.color],
      ["Built-in", (r) => yesNo(r.is_default)],
    ]),
    table("Transactions", data.transactions, [
      ["Ref", (_, i) => `T${i + 1}`],
      ["Date", (r) => dateCell(r.date_time)],
      ["Time", (r) => timeCell(r.date_time)],
      ["Type", (r) => label(r.type)],
      ["Amount", (r) => r.amount],
      ["Currency", (r) => currencies.get(r.account_id) ?? null],
      ["Account", (r) => refTo(r.account_id)],
      ["To account", (r) => refTo(r.to_account_id)],
      ["Category", (r) => refTo(r.category_id)],
      ["Planner", (r) => refTo(r.planner_id)],
      ["Note", (r) => r.note],
      ["Description", (r) => r.description],
      ["Archived", (r) => yesNo(r.is_archived)],
    ]),
    table("Planners", data.planners, [
      ["Ref", (_, i) => `P${i + 1}`],
      ["Title", (r) => r.title],
      ["Type", (r) => label(r.type)],
      ["Total planned", (r) => r.total_planned],
      ["Start date", (r) => dateCell(r.start_date)],
      ["End date", (r) => dateCell(r.end_date)],
    ]),
    table("Planner items", data.plannerItems, [
      ["Planner", (r) => refTo(r.planner_id)],
      ["Category", (r) => refTo(r.category_id)],
      ["Planned amount", (r) => r.planned_amount],
      ["Note", (r) => r.note],
      ["Description", (r) => r.description],
    ]),
    table("Investments", data.investments, [
      ["Ref", (_, i) => `I${i + 1}`],
      ["Name", (r) => r.investment_name],
      ["Type", (r) => label(r.type)],
      ["Total invested", (r) => r.total_invested],
      ["Current value", (r) => r.current_value],
      ["One-time or recurring", (r) => label(r.recurring_type)],
      ["Period", (r) => label(r.recurrence_period)],
      ["Note", (r) => r.note],
    ]),
    table("Investment entries", data.investmentEntries, [
      ["Investment", (r) => refTo(r.investment_id)],
      ["Date", (r) => dateCell(r.date_time)],
      ["Time", (r) => timeCell(r.date_time)],
      ["Amount", (r) => r.amount],
      ["Account name", (r) => r.account_name],
      ["Note", (r) => r.note],
      ["Description", (r) => r.description],
    ]),
    table("Recurring", data.recurring, [
      ["Ref", (_, i) => `R${i + 1}`],
      ["Name", (r) => r.title],
      ["Type", (r) => label(r.type)],
      ["Amount", (r) => r.amount],
      ["Account", (r) => refTo(r.account_id)],
      ["Category", (r) => refTo(r.category_id)],
      ["Frequency", (r) => label(r.frequency)],
      ["First date", (r) => toExcelDate(localDate(r.first_date))],
      ["Reminder time", (r) => toExcelTime(localDate(r.first_date, r.remind_time))],
      ["Settled until", (r) => (r.settled_until ? toExcelDate(localDate(r.settled_until)) : null)],
      ["Active", (r) => yesNo(r.is_active)],
      ["Note", (r) => r.note],
    ]),
  ];

  const about: Sheet = {
    name: "About",
    rows: [
      ["VeloSpend export", null],
      ["File version", FILE_VERSION],
      ["Exported on", toExcelDate(data.exportedAt)],
      ["Time zone", data.timeZone],
      ["Currency", data.settings.currency],
      ["Month starts on", data.settings.monthStart],
      ["Theme", label(data.settings.theme)],
      [null, null],
      ["Sheet", "Rows"],
      ...tables.map(({ name, rows }): Cell[] => [name, rows.length - 1]),
    ],
  };

  return [about, ...tables];
};
