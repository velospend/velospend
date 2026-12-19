import { CURRENCIES, DEFAULT_CURRENCY, DEFAULT_CURRENCY_SYMBOL } from "../constants";
import { Account } from "../types";

export interface MoneyOptions {
  currency?: string;
  /** Show an explicit "+" on positive amounts. */
  signed?: boolean;
  maximumFractionDigits?: number;
  /** Shorten large amounts, e.g. ₹1.5L. For tight spaces such as chart centres. */
  compact?: boolean;
}

export const HIDDEN_AMOUNT = "••••••";

export const getCurrencySymbol = (currency: string = DEFAULT_CURRENCY): string =>
  CURRENCIES.find((c) => c.value === currency)?.symbol ?? DEFAULT_CURRENCY_SYMBOL;

const COMPACT_UNITS: [number, string][] = [
  [1e7, "Cr"],
  [1e5, "L"],
  [1e3, "k"],
];

/** Formats an amount with the sign before the symbol: -₹700, not ₹-700. */
export const formatMoney = (amount: number, options: MoneyOptions = {}): string => {
  const { currency = DEFAULT_CURRENCY, signed, maximumFractionDigits = 2, compact } = options;
  const factor = 10 ** maximumFractionDigits;
  const abs = Math.round(Math.abs(amount) * factor) / factor;
  const sign = abs === 0 ? "" : amount < 0 ? "-" : signed ? "+" : "";
  const symbol = getCurrencySymbol(currency);

  if (compact) {
    const unit = COMPACT_UNITS.find(([size]) => abs >= size);
    if (unit) return `${sign}${symbol}${parseFloat((abs / unit[0]).toFixed(1))}${unit[1]}`;
  }

  const digits = abs.toLocaleString(currency === "INR" ? "en-IN" : "en-US", {
    minimumFractionDigits: Number.isInteger(abs) ? 0 : maximumFractionDigits,
    maximumFractionDigits,
  });
  return `${sign}${symbol}${digits}`;
};

/** Totals balances per currency, because amounts in different currencies can't be added. */
export const sumBalancesByCurrency = (
  accounts: Pick<Account, "currentBalance" | "currency">[]
): { currency: string; total: number }[] => {
  const totals = new Map<string, number>();
  accounts.forEach((a) =>
    totals.set(a.currency, (totals.get(a.currency) ?? 0) + a.currentBalance)
  );
  return Array.from(totals, ([currency, total]) => ({ currency, total }));
};
