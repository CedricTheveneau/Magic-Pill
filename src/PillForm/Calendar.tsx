"use client"
import { useEffect, useMemo, useRef, useState, type KeyboardEvent } from "react";

import { CalendarGrid, type CalendarRow } from "./CalendarGrid";
import { VIEWS, dayAfterKey, headingOf, yearsAround, type CalendarView } from "./calendarViews";
import {
  addMonths,
  formatValue,
  isDayOutside,
  isOutside,
  localFirstDay,
  monthGrid,
  monthOf,
  pad,
  parseDay,
  range,
  roundTime,
  today,
  weekOf,
  type DateType,
} from "./dates";
import { ChevronGlyph } from "./glyphs";
import { TimeColumns } from "./TimeColumns";
import { isRtl } from "../utils/page";

/** The calendar's own words. Days and months come from the browser, in the locale's language. */
export interface CalendarLabels {
  previous: string;
  next: string;
  /** Read with the month: what clicking it does. */
  zoomOut: string;
  today: string;
  now: string;
  clear: string;
  done: string;
  hours: string;
  minutes: string;
  period: string;
  week: string;
}

export const CALENDAR_LABELS: CalendarLabels = {
  previous: "Previous",
  next: "Next",
  zoomOut: "Choose a month",
  today: "Today",
  now: "Now",
  clear: "Clear",
  done: "Done",
  hours: "Hours",
  minutes: "Minutes",
  period: "AM or PM",
  week: "Week",
};

export interface CalendarProps {
  type: DateType;
  day: string;
  time: string;
  min?: string;
  max?: string;
  /** In seconds, as on the native input. */
  step?: number;
  locale?: string;
  firstDay?: number;
  disabledDate?: (day: string) => boolean;
  labels: CalendarLabels;
  /** Without it, there's no way to clear it. */
  canClear: boolean;
  /** Move the focus to the chosen day as it opens. */
  autoFocus: boolean;
  /** `isFinal`: nothing left to choose. */
  onChoose: (day: string, time: string, isFinal: boolean) => void;
  onDone?: () => void;
}

/** Items in rows of so many. */
const inRows = <T,>(items: T[], columns: number): T[][] =>
  range(items.length / columns).map((row) => items.slice(row * columns, (row + 1) * columns));

/** The day it opens on: the chosen one, or today, or the first one allowed if today isn't. */
function firstCursor(day: string, today: string, min: string, max: string): string {
  if (day) return day;
  const [from, to] = [min.slice(0, 10), max.slice(0, 10)];
  return isOutside(today, from, to) && parseDay(from) ? from : today;
}

/** A month of days, a year of months, a page of years, and the time: the part that's drawn. */
export function Calendar({
  type,
  day,
  time,
  min = "",
  max = "",
  step,
  locale,
  firstDay,
  disabledDate,
  labels,
  canClear,
  autoFocus,
  onChoose,
  onDone,
}: CalendarProps) {
  const now = useMemo(() => today(), []);
  const hasDays = type !== "time";
  const hasTime = type === "time" || type === "datetime-local";
  const [view, setView] = useState<CalendarView>(type === "month" ? "months" : "days");
  // The day the keyboard is on
  const [cursor, setCursor] = useState(() => firstCursor(day, now.day, min, max));
  // Which way the page goes, for its movement
  const [direction, setDirection] = useState(0);
  const gridRef = useRef<HTMLTableElement | null>(null);
  const moveFocus = useRef(autoFocus);

  // It follows the value
  useEffect(() => {
    if (day) setCursor(day);
  }, [day]);

  useEffect(() => {
    if (!moveFocus.current) return;
    moveFocus.current = false;
    gridRef.current?.querySelector<HTMLElement>('[tabindex="0"]')?.focus({ preventScroll: true });
  });

  const year = Number(cursor.slice(0, 4));
  const month = monthOf(cursor);
  const heading = headingOf(view, cursor, locale);
  const weekStart = type === "week" ? 1 : (firstDay ?? localFirstDay(locale));
  const write = (candidate: string, options: Intl.DateTimeFormatOptions) => formatValue(candidate, "date", locale, options);
  const isDisabled = (candidate: string) => isDayOutside(candidate, type, min, max) || disabledDate?.(candidate) === true;

  const goTo = (next: string, focus = true) => {
    setDirection(Math.sign(monthOf(next).localeCompare(month)));
    setCursor(next);
    moveFocus.current = focus;
  };
  const turnPage = (count: number) => goTo(addMonths(cursor, count * VIEWS[view].months), false);
  const zoomOut = () => {
    setDirection(0);
    setView(view === "days" ? "months" : "years");
    moveFocus.current = true;
  };
  /** A day (or a month, when that's what is chosen) is the choice; any other month or year opens. */
  const choose = (target: string) => {
    if (view === "days" || (view === "months" && type === "month")) {
      setCursor(target);
      onChoose(target, time || (type === "datetime-local" ? roundTime(now.time, step) : ""), !hasTime);
    } else {
      setView(view === "years" ? "months" : "days");
      goTo(target);
    }
  };

  const handleKeys = (event: KeyboardEvent<HTMLTableElement>) => {
    const next = dayAfterKey(event, view, cursor, weekStart, isRtl(event.currentTarget));
    if (next === undefined) return;
    event.preventDefault();
    goTo(next);
  };

  // ── Pages
  const weeks = view === "days" ? monthGrid(month, weekStart) : [];

  const readDays = (): CalendarRow[] =>
    weeks.map((week) => {
      const isWeek = type === "week";
      const isChosenWeek = isWeek && weekOf(week[0]) === weekOf(day);
      return {
        key: week[0],
        week: isWeek ? Number(weekOf(week[0]).slice(6)) : undefined,
        isChosen: isChosenWeek,
        cells: week.map((candidate) => ({
          key: candidate,
          content: Number(candidate.slice(8)),
          label: write(candidate, { dateStyle: "full" }),
          target: candidate,
          isChosen: isWeek ? isChosenWeek : candidate === day,
          isNow: candidate === now.day,
          isCursor: candidate === cursor,
          isOther: monthOf(candidate) !== month,
          isDisabled: isDisabled(candidate),
        })),
      };
    });

  const readMonths = () =>
    range(12).map((index) => {
      const key = `${cursor.slice(0, 4)}-${pad(index + 1)}`;
      return {
        key,
        content: write(`${key}-01`, { month: "short" }),
        target: addMonths(cursor, index + 1 - Number(cursor.slice(5, 7))),
        isChosen: type === "month" && monthOf(day) === key,
        isNow: monthOf(now.day) === key,
        isCursor: key === month,
        isDisabled: isOutside(key, monthOf(min), monthOf(max)) && type !== "week",
      };
    });

  const readYears = () =>
    yearsAround(year).map((candidate) => {
      const key = String(candidate);
      const written = pad(candidate, 4);
      return {
        key,
        content: key,
        target: addMonths(cursor, (candidate - year) * 12),
        isChosen: day.slice(0, 4) === written,
        isNow: now.day.slice(0, 4) === key,
        isCursor: candidate === year,
        isDisabled: isOutside(written, min.slice(0, 4), max.slice(0, 4)),
      };
    });

  const readTiles = (): CalendarRow[] =>
    inRows(view === "months" ? readMonths() : readYears(), VIEWS[view].columns).map((cells, row) => ({ key: String(row), cells }));

  const weekdays = view === "days" && (
    <tr>
      {type === "week" && <th scope="col" aria-label={labels.week} />}
      {weeks[0].map((weekday) => (
        <th key={weekday} scope="col" abbr={write(weekday, { weekday: "long" })}>
          {write(weekday, { weekday: "narrow" })}
        </th>
      ))}
    </tr>
  );

  return (
    <div data-mp="calendar-body" data-type={type}>
      {hasDays && (
        <div data-mp="calendar-days">
          <div data-mp="calendar-head">
            <button type="button" data-mp="calendar-button" aria-label={labels.previous} onClick={() => turnPage(-1)}>
              <ChevronGlyph />
            </button>
            <button
              type="button"
              data-mp="calendar-heading"
              aria-live="polite"
              disabled={view === "years"}
              title={view === "years" ? undefined : labels.zoomOut}
              onClick={zoomOut}
            >
              {heading}
            </button>
            <button type="button" data-mp="calendar-button" data-next="" aria-label={labels.next} onClick={() => turnPage(1)}>
              <ChevronGlyph />
            </button>
          </div>
          <CalendarGrid
            // A page of its own, so it comes in (by its month: where years are counted
            // otherwise, two months can have the same heading)
            key={`${view} ${view === "days" ? month : heading}`}
            gridRef={gridRef}
            view={view}
            heading={heading}
            direction={direction}
            head={weekdays}
            rows={view === "days" ? readDays() : readTiles()}
            onKeyDown={handleKeys}
            onChoose={choose}
          />
        </div>
      )}
      {hasTime && (
        <TimeColumns
          time={time}
          step={step}
          locale={locale}
          labels={labels}
          autoFocus={autoFocus && !hasDays}
          isDisabled={(candidate) =>
            type === "time" ? isOutside(candidate, min, max) : day !== "" && isOutside(`${day}T${candidate}`, min, max)
          }
          onChoose={(chosen) => onChoose(day || (hasDays ? cursor : ""), chosen, false)}
        />
      )}
      <div data-mp="calendar-foot">
        <button
          type="button"
          data-mp="calendar-button"
          disabled={hasDays ? isDisabled(now.day) : isOutside(now.time, min, max)}
          onClick={() => {
            if (hasDays) goTo(now.day, false);
            onChoose(hasDays ? now.day : "", hasTime ? now.time : "", !hasTime);
          }}
        >
          {hasDays ? labels.today : labels.now}
        </button>
        {canClear && (
          <button type="button" data-mp="calendar-button" onClick={() => onChoose("", "", true)}>
            {labels.clear}
          </button>
        )}
        {hasTime && onDone && (
          <button type="button" data-mp="calendar-button" data-main="" onClick={onDone}>
            {labels.done}
          </button>
        )}
      </div>
    </div>
  );
}
