// What a calendar shows, a page at a time: the days of a month, the months of
// a year, or twelve years, and where the keyboard goes in each. Pure.
import { addDays, addMonths, formatValue, parseDay, range } from "./dates";

export type CalendarView = "days" | "months" | "years";

const YEARS = 12;

interface ViewShape {
  /** How many items a row has. */
  columns: number;
  /** How many months a page has. */
  months: number;
  /** A day, so many items further. */
  move: (day: string, count: number) => string;
}

export const VIEWS: Record<CalendarView, ViewShape> = {
  days: { columns: 7, months: 1, move: addDays },
  months: { columns: 3, months: 12, move: addMonths },
  years: { columns: 3, months: 12 * YEARS, move: (day, count) => addMonths(day, count * 12) },
};

const startOfYears = (year: number) => year - (((year % YEARS) + YEARS) % YEARS);

/** The years of the page this one is on. */
export const yearsAround = (year: number): number[] => range(YEARS).map((index) => startOfYears(year) + index);

/** The title of the page this day is on. */
export function headingOf(view: CalendarView, day: string, locale: string | undefined): string {
  const year = Number(day.slice(0, 4));
  if (view === "days") return formatValue(`${day.slice(0, 7)}-01`, "date", locale, { month: "long", year: "numeric" });
  if (view === "months") return String(year);
  const years = yearsAround(year);
  return `${years[0]} – ${years[YEARS - 1]}`;
}

/** Where a key takes the keyboard from this day; `undefined` for any other key. */
export function dayAfterKey(
  { key, shiftKey }: { key: string; shiftKey: boolean },
  view: CalendarView,
  day: string,
  firstDay: number,
  isRtl: boolean,
): string | undefined {
  const { columns, months, move } = VIEWS[view];
  const back = isRtl ? 1 : -1;
  const items = { ArrowLeft: back, ArrowRight: -back, ArrowUp: -columns, ArrowDown: columns }[key];
  if (items) return move(day, items);
  const page = view === "days" && shiftKey ? 12 : months;
  const pages = { PageUp: -page, PageDown: page }[key];
  if (pages) return addMonths(day, pages);
  if (view !== "days" || (key !== "Home" && key !== "End")) return undefined;
  const weekday = ((parseDay(day)?.getUTCDay() ?? 0) - firstDay + 7) % 7;
  return addDays(day, (key === "Home" ? 0 : 6) - weekday);
}
