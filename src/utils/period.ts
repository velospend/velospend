// The user's month can start on any day from 1 to 28 (see useMonthStartStore).
// Everything here is in the phone's local time. Dates are built from year, month
// and day rather than by adding milliseconds, so clock changes can't shift them.
// Keep this file free of imports: the tests load it directly in Node.

/** Whole days, from 00:00 on the first to 23:59:59.999 on the last. */
export interface Period {
  start: Date;
  end: Date;
}

export type ReportKind = "this_month" | "3_months" | "6_months" | "this_year";

export const toStartDay = (value: unknown): number =>
  typeof value === "number" && Number.isInteger(value) && value >= 1 && value <= 28 ? value : 1;

export const startOfDay = (date: Date): Date =>
  new Date(date.getFullYear(), date.getMonth(), date.getDate());

export const endOfDay = (date: Date): Date =>
  new Date(date.getFullYear(), date.getMonth(), date.getDate(), 23, 59, 59, 999);

/** Days before this one, six months back, are old enough to archive. */
export const getArchiveCutoff = (now: Date): Date => {
  const lastDay = new Date(now.getFullYear(), now.getMonth() - 5, 0).getDate();
  return new Date(now.getFullYear(), now.getMonth() - 6, Math.min(now.getDate(), lastDay));
};

/** The month that begins on `startDay` of the given calendar month. */
const periodFrom = (year: number, month: number, startDay: number): Period => ({
  start: new Date(year, month, startDay),
  end: endOfDay(new Date(year, month + 1, startDay - 1)),
});

/** The user's month that contains `date`. */
export const getPeriod = (date: Date, startDay: number): Period => {
  const month = date.getDate() >= startDay ? date.getMonth() : date.getMonth() - 1;
  return periodFrom(date.getFullYear(), month, startDay);
};

export const shiftPeriod = (period: Period, months: number, startDay: number): Period =>
  periodFrom(period.start.getFullYear(), period.start.getMonth() + months, startDay);

/** The months touched by a range, oldest first, with the first and last cut to fit it. */
export const periodsBetween = (start: Date, end: Date, startDay: number): Period[] => {
  const periods: Period[] = [];
  let period = getPeriod(start, startDay);
  while (period.start <= end) {
    periods.push({
      start: period.start < start ? start : period.start,
      end: period.end > end ? end : period.end,
    });
    period = shiftPeriod(period, 1, startDay);
  }
  return periods;
};

/** A report's range: up to and including the current month, or for a year all 12 months. */
export const getReportRange = (kind: ReportKind, now: Date, startDay: number): Period => {
  const current = getPeriod(now, startDay);
  if (kind === "this_year") {
    const january = shiftPeriod(current, -current.start.getMonth(), startDay);
    return { start: january.start, end: shiftPeriod(january, 11, startDay).end };
  }
  const monthsBack = { this_month: 0, "3_months": 2, "6_months": 5 }[kind];
  return { start: shiftPeriod(current, -monthsBack, startDay).start, end: current.end };
};

/** "10 Dec – 9 Jan", with the year added once it is a past one. */
export const formatRange = (start: Date, end: Date, now: Date = new Date()): string => {
  const day = (date: Date) =>
    date.toLocaleDateString("en-IN", { day: "numeric", month: "short" });
  const year = end.getFullYear() < now.getFullYear() ? ` ${end.getFullYear()}` : "";
  return `${day(start)} – ${day(end)}${year}`;
};

/** A month's name: its range, or "December 2026" when months start on the 1st. */
export const formatPeriod = (period: Period, startDay: number, now?: Date): string =>
  startDay === 1
    ? period.start.toLocaleDateString("en-IN", { month: "long", year: "numeric" })
    : formatRange(period.start, period.end, now);

/** Whether something with this last day is over on `date`. The last day itself still counts. */
export const isExpiredOn = (endDate: string, date: Date): boolean =>
  endOfDay(new Date(endDate)) < date;

/** Whether `date` falls within these days, counting all of the first and last. */
export const isActiveOn = (startDate: string, endDate: string, date: Date): boolean =>
  startOfDay(new Date(startDate)) <= date && !isExpiredOn(endDate, date);
