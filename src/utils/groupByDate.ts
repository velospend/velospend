/** Splits a list sorted by date into days, named "Today", "Yesterday" or by date. */
export const groupByDate = <T extends { dateTime: string }>(
  items: T[]
): { title: string; data: T[] }[] => {
  const today = new Date();
  const yesterday = new Date();
  yesterday.setDate(yesterday.getDate() - 1);

  const days = new Map<string, T[]>();
  items.forEach((item) => {
    const date = new Date(item.dateTime);
    const title =
      date.toDateString() === today.toDateString()
        ? "Today"
        : date.toDateString() === yesterday.toDateString()
        ? "Yesterday"
        : date.toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric" });
    const day = days.get(title);
    if (day) day.push(item);
    else days.set(title, [item]);
  });

  return Array.from(days, ([title, data]) => ({ title, data }));
};
