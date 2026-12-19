export interface CurrencyTotals {
  currency: string;
  income: number;
  expense: number;
  investment: number;
}

/** One entry per currency, most used first. Transfers are neither income nor expense. */
export const totalsByCurrency = (
  items: { type: string; amount: number; currency: string }[]
): CurrencyTotals[] => {
  const totals = new Map<string, CurrencyTotals & { count: number }>();
  items.forEach(({ type, amount, currency }) => {
    if (type !== "income" && type !== "expense" && type !== "investment") return;
    const entry = totals.get(currency) ?? {
      currency,
      income: 0,
      expense: 0,
      investment: 0,
      count: 0,
    };
    entry[type] += amount;
    entry.count += 1;
    totals.set(currency, entry);
  });
  return [...totals.values()]
    .sort((a, b) => b.count - a.count)
    .map(({ count, ...entry }) => entry);
};
