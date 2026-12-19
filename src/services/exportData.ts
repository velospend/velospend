import AsyncStorage from "@react-native-async-storage/async-storage";
import { Directory, File, Paths } from "expo-file-system";
import * as Sharing from "expo-sharing";
import { DEFAULT_CURRENCY } from "../constants";
import { getDatabase } from "../database/db";
import { toStartDay } from "../utils/period";
import { toDateKey } from "../utils/recurring";
import { buildSheets, Cell, ExportData, HIDDEN_COLUMNS } from "../utils/workbook";

const SETTINGS_KEY = "velospend_settings";
const XLSX_TYPE = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";
const MAX_CELL_TEXT = 32767; // Excel's own limit
const MAX_COLUMN_WIDTH = 40;

/** Only ever holds exports, so it can be emptied as a whole. */
const exportFolder = () => new Directory(Paths.cache, "exports");

/** A problem to show to the user as it is. */
export class ExportError extends Error {}

const readData = async (userId: string): Promise<ExportData> => {
  const db = getDatabase();
  const rows = (sql: string) => db.getAllSync<Record<string, any>>(sql, [userId]);
  const settings = JSON.parse((await AsyncStorage.getItem(SETTINGS_KEY)) ?? "{}");
  return {
    exportedAt: new Date(),
    timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
    settings: {
      currency: settings.currency ?? DEFAULT_CURRENCY,
      monthStart: toStartDay(settings.monthStartDay),
      theme: settings.theme ?? "system",
    },
    accounts: rows("SELECT * FROM accounts WHERE user_id = ? ORDER BY created_at"),
    categories: rows("SELECT * FROM categories WHERE user_id = ? ORDER BY type, name"),
    transactions: rows("SELECT * FROM transactions WHERE user_id = ? ORDER BY date_time, created_at"),
    planners: rows("SELECT * FROM planners WHERE user_id = ? ORDER BY start_date, created_at"),
    plannerItems: rows(
      `SELECT r.* FROM planner_records r JOIN planners p ON p.id = r.planner_id
       WHERE p.user_id = ? ORDER BY p.start_date, p.created_at, r.created_at`
    ),
    investments: rows("SELECT * FROM investments WHERE user_id = ? ORDER BY created_at"),
    investmentEntries: rows(
      `SELECT t.* FROM investment_transactions t JOIN investments i ON i.id = t.investment_id
       WHERE i.user_id = ? ORDER BY t.date_time`
    ),
    recurring: rows("SELECT * FROM recurring_items WHERE user_id = ? ORDER BY created_at"),
  };
};

const textLength = (cell: Cell): number =>
  cell === null ? 0 : typeof cell === "object" ? 10 : String(cell).length;

const toFileBytes = (data: ExportData): Uint8Array => {
  // Large, so loaded only when exporting.
  const XLSX: typeof import("xlsx") = require("xlsx");
  const workbook = XLSX.utils.book_new();

  buildSheets(data).forEach(({ name, rows }) => {
    const sheet: import("xlsx").WorkSheet = {};
    rows.forEach((row, r) =>
      row.forEach((cell, c) => {
        if (cell === null || cell === undefined || cell === "") return;
        if (typeof cell === "string" && cell.length > MAX_CELL_TEXT) {
          throw new ExportError(
            `The text in ${name}, row ${r + 1} (${row[0]}) is too long for Excel. Shorten it and try again.`
          );
        }
        sheet[XLSX.utils.encode_cell({ r, c })] =
          typeof cell === "object"
            ? { t: "n", v: cell.value, z: cell.format }
            : typeof cell === "number"
            ? { t: "n", v: cell }
            : { t: "s", v: cell }; // text, even if it starts with "="
      })
    );
    const columns = Math.max(...rows.map((row) => row.length));
    sheet["!ref"] = XLSX.utils.encode_range({ r: 0, c: 0 }, { r: rows.length - 1, c: columns - 1 });
    sheet["!cols"] = Array.from({ length: columns }, (_, c) => {
      const longest = rows.reduce((max, row) => Math.max(max, textLength(row[c] ?? null)), 0);
      return {
        wch: Math.min(longest + 2, MAX_COLUMN_WIDTH),
        hidden: HIDDEN_COLUMNS.includes(rows[0][c] as string),
      };
    });
    XLSX.utils.book_append_sheet(workbook, sheet, name);
  });

  return new Uint8Array(XLSX.write(workbook, { type: "array", bookType: "xlsx", compression: true }));
};

/** Creates the Excel file and opens the share menu. */
export const exportToExcel = async (userId: string): Promise<void> => {
  if (!(await Sharing.isAvailableAsync())) {
    throw new ExportError("Sharing isn't available on this device.");
  }
  const data = await readData(userId);
  const bytes = toFileBytes(data);

  exportFolder().create({ intermediates: true, idempotent: true });
  const file = new File(exportFolder(), `VeloSpend-${toDateKey(data.exportedAt)}.xlsx`);
  file.create({ overwrite: true });
  file.write(bytes);

  await Sharing.shareAsync(file.uri, {
    mimeType: XLSX_TYPE,
    UTI: "org.openxmlformats.spreadsheetml.sheet",
    dialogTitle: "Export to Excel",
  });
};

/**
 * Deletes earlier exports. Done at the next start, because the app a file was
 * shared with may still be reading it.
 */
export const removeOldExports = (): void => {
  try {
    const folder = exportFolder();
    if (folder.exists) folder.delete();
  } catch (error) {
    console.error("Failed to remove old exports:", error);
  }
};
