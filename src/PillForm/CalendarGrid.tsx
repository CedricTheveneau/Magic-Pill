"use client"
import type { KeyboardEvent, ReactNode, Ref } from "react";

import type { CalendarView } from "./calendarViews";

/** A day, a month or a year. */
export interface CalendarCell {
  key: string;
  content: ReactNode;
  /** Read instead of its content. */
  label?: string;
  /** The day it stands for. */
  target: string;
  isChosen: boolean;
  /** Today, this month, this year. */
  isNow: boolean;
  /** The one the keyboard is on. */
  isCursor: boolean;
  /** A day of the month before, or after. */
  isOther?: boolean;
  isDisabled: boolean;
}

export interface CalendarRow {
  key: string;
  /** Its week's number, when weeks are chosen. */
  week?: number;
  isChosen?: boolean;
  cells: CalendarCell[];
}

interface CalendarGridProps {
  gridRef: Ref<HTMLTableElement>;
  view: CalendarView;
  heading: string;
  /** Which way the page came, for its movement. */
  direction: number;
  /** The weekdays, over the days. */
  head?: ReactNode;
  rows: CalendarRow[];
  onKeyDown: (event: KeyboardEvent<HTMLTableElement>) => void;
  onChoose: (target: string) => void;
}

/** A page of the calendar. */
export function CalendarGrid({ gridRef, view, heading, direction, head, rows, onKeyDown, onChoose }: CalendarGridProps) {
  return (
    <table
      ref={gridRef}
      role="grid"
      aria-label={heading}
      data-mp="calendar-grid"
      data-view={view}
      data-direction={direction || undefined}
      onKeyDown={onKeyDown}
    >
      {head && <thead>{head}</thead>}
      <tbody>
        {rows.map((row) => (
          <tr key={row.key} data-chosen={row.isChosen ? "" : undefined}>
            {row.week !== undefined && (
              <th scope="row" data-mp="calendar-week">
                {row.week}
              </th>
            )}
            {row.cells.map((cell) => (
              <td key={cell.key} role="gridcell" aria-selected={cell.isChosen}>
                <button
                  type="button"
                  data-mp="calendar-cell"
                  data-chosen={cell.isChosen ? "" : undefined}
                  data-other={cell.isOther ? "" : undefined}
                  aria-current={cell.isNow ? "date" : undefined}
                  aria-label={cell.label}
                  aria-disabled={cell.isDisabled || undefined}
                  tabIndex={cell.isCursor ? 0 : -1}
                  onClick={cell.isDisabled ? undefined : () => onChoose(cell.target)}
                >
                  {cell.content}
                </button>
              </td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  );
}
