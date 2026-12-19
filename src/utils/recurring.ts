// When recurring items are due. Dates are local "YYYY-MM-DD" strings, which sort
// correctly and don't shift with the phone's time zone.

export type Frequency = "weekly" | "monthly" | "yearly";

export interface Schedule {
  frequency: Frequency;
  firstDate: string;
  remindTime: string; // "HH:MM"
  /** Every date up to and including this one has been added or skipped. */
  settledUntil: string | null;
}

const pad = (value: number) => String(value).padStart(2, "0");

export const toDateKey = (date: Date): string =>
  `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;

export const toMoment = (dateKey: string, time: string): Date => {
  const [year, month, day] = dateKey.split("-").map(Number);
  const [hours, minutes] = time.split(":").map(Number);
  return new Date(year, month - 1, day, hours, minutes);
};

/** Counted from the first date, so the 31st returns after a short month. */
const dateAt = ({ frequency, firstDate }: Schedule, index: number): string => {
  const [year, month, day] = firstDate.split("-").map(Number);
  if (frequency === "weekly") return toDateKey(new Date(year, month - 1, day + index * 7));
  const months = frequency === "monthly" ? index : index * 12;
  const lastDay = new Date(year, month + months, 0).getDate();
  return toDateKey(new Date(year, month - 1 + months, Math.min(day, lastDay)));
};

/** Index of the first date whose reminder is still to come. */
const nextIndex = (schedule: Schedule, now: Date): number => {
  const first = toMoment(schedule.firstDate, schedule.remindTime);
  const months =
    (now.getFullYear() - first.getFullYear()) * 12 + now.getMonth() - first.getMonth();
  const estimate =
    schedule.frequency === "weekly"
      ? (now.getTime() - first.getTime()) / (7 * 24 * 60 * 60 * 1000)
      : schedule.frequency === "monthly"
      ? months
      : months / 12;
  let index = Math.max(0, Math.floor(estimate) - 1);
  while (toMoment(dateAt(schedule, index), schedule.remindTime) <= now) index++;
  return index;
};

const isSettled = (schedule: Schedule, date: string): boolean =>
  schedule.settledUntil !== null && date <= schedule.settledUntil;

/** The latest date whose reminder time has passed, unless it is settled. */
export const getDueDate = (schedule: Schedule, now: Date): string | null => {
  const index = nextIndex(schedule, now) - 1;
  if (index < 0) return null;
  const date = dateAt(schedule, index);
  return isSettled(schedule, date) ? null : date;
};

export const getUpcomingDates = (schedule: Schedule, now: Date, count: number): string[] => {
  const dates: string[] = [];
  for (let index = nextIndex(schedule, now); dates.length < count; index++) {
    const date = dateAt(schedule, index);
    if (!isSettled(schedule, date)) dates.push(date);
  }
  return dates;
};

/** First and last day of the week (from Monday), month or year containing `now`. */
const currentSpan = (frequency: Frequency, now: Date): [string, string] => {
  const year = now.getFullYear();
  const month = now.getMonth();
  if (frequency === "yearly") return [`${year}-01-01`, `${year}-12-31`];
  if (frequency === "monthly") {
    return [toDateKey(new Date(year, month, 1)), toDateKey(new Date(year, month + 1, 0))];
  }
  const monday = now.getDate() - ((now.getDay() + 6) % 7);
  return [toDateKey(new Date(year, month, monday)), toDateKey(new Date(year, month, monday + 6))];
};

/** Whether this week's, month's or year's date has already been added or skipped. */
export const isCurrentSettled = (schedule: Schedule, now: Date): boolean => {
  const [start, end] = currentSpan(schedule.frequency, now);
  for (let index = Math.max(0, nextIndex(schedule, now) - 1); ; index++) {
    const date = dateAt(schedule, index);
    if (date > end) return false;
    if (date >= start) return isSettled(schedule, date);
  }
};

/** Adding settles what is due, or else the date still to come in the current span. */
export const settleOnAdd = (schedule: Schedule, now: Date): string | null => {
  const due = getDueDate(schedule, now);
  if (due) return due;
  const [next] = getUpcomingDates(schedule, now, 1);
  const [, end] = currentSpan(schedule.frequency, now);
  return next <= end ? next : schedule.settledUntil;
};

/** Dates missed while an item was paused are not due. */
export const settleOnResume = (schedule: Schedule, now: Date): string | null =>
  getDueDate(schedule, now) ?? schedule.settledUntil;

/** "5 Jan", with the year if it isn't this one. */
export const formatDateKey = (dateKey: string, now: Date = new Date()): string => {
  const date = toMoment(dateKey, "00:00");
  return date.toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: date.getFullYear() === now.getFullYear() ? undefined : "numeric",
  });
};

export const formatTime = (time: string): string =>
  toMoment("2000-01-01", time).toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit" });
