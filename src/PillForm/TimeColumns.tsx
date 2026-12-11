"use client"
import { useEffect, useId, useMemo, useRef, type KeyboardEvent } from "react";

import type { CalendarLabels } from "./Calendar";
import { formatTime, minuteStep, pad, range, usesTwelveHours } from "./dates";

interface TimeColumnsProps {
  time: string;
  step?: number;
  locale?: string;
  labels: CalendarLabels;
  autoFocus: boolean;
  isDisabled: (time: string) => boolean;
  onChoose: (time: string) => void;
}

/** The hours, the minutes, and which half of the day where clocks go to 12. */
export function TimeColumns({ time, step, locale, labels, autoFocus, isDisabled, onChoose }: TimeColumnsProps) {
  const isTwelve = useMemo(() => usesTwelveHours(locale), [locale]);
  const [hours, minutes] = time ? time.split(":").map(Number) : [undefined, undefined];
  const by = minuteStep(step);
  const isAfternoon = (hours ?? 0) >= 12;
  const periods = useMemo(
    () =>
      [9, 15].map(
        (hour) =>
          new Intl.DateTimeFormat(locale, { hour: "numeric", hour12: true, timeZone: "UTC" })
            .formatToParts(new Date(Date.UTC(2000, 0, 1, hour)))
            .find((part) => part.type === "dayPeriod")?.value ?? (hour < 12 ? "AM" : "PM"),
      ),
    [locale],
  );

  // A minute that isn't one of the choices is still shown
  const minuteChoices = [...new Set([...range(Math.ceil(60 / by)).map((index) => index * by), ...(minutes === undefined ? [] : [minutes])])].sort(
    (a, b) => a - b,
  );
  const hourChoices = isTwelve ? range(12).map((index) => index + (isAfternoon ? 12 : 0)) : range(24);

  return (
    <div data-mp="calendar-time">
      <Column
        label={labels.hours}
        autoFocus={autoFocus}
        chosen={hours}
        choices={hourChoices.map((hour) => ({
          value: hour,
          text: isTwelve ? String(hour % 12 || 12) : pad(hour),
          disabled: minuteChoices.every((minute) => isDisabled(formatTime(hour, minute))),
        }))}
        onChoose={(hour) => onChoose(formatTime(hour, minutes ?? 0))}
      />
      <Column
        label={labels.minutes}
        chosen={minutes}
        choices={minuteChoices.map((minute) => ({
          value: minute,
          text: pad(minute),
          disabled: hours !== undefined && isDisabled(formatTime(hours, minute)),
        }))}
        onChoose={(minute) => onChoose(formatTime(hours ?? 0, minute))}
      />
      {isTwelve && (
        <Column
          label={labels.period}
          chosen={hours === undefined ? undefined : isAfternoon ? 1 : 0}
          choices={periods.map((text, value) => ({
            value,
            text,
            disabled: hours !== undefined && isDisabled(formatTime((hours % 12) + value * 12, minutes ?? 0)),
          }))}
          onChoose={(period) => onChoose(formatTime(((hours ?? 0) % 12) + period * 12, minutes ?? 0))}
        />
      )}
    </div>
  );
}

interface ColumnProps {
  label: string;
  chosen: number | undefined;
  choices: { value: number; text: string; disabled: boolean }[];
  autoFocus?: boolean;
  onChoose: (value: number) => void;
}

/** A list to scroll, or to go through with the arrows. */
function Column({ label, chosen, choices, autoFocus, onChoose }: ColumnProps) {
  const id = useId();
  const listRef = useRef<HTMLDivElement | null>(null);

  // What's chosen is in the middle. Not a layout effect: its popover isn't shown yet
  useEffect(() => {
    const list = listRef.current;
    const option = list?.querySelector<HTMLElement>('[aria-selected="true"]');
    if (list && option) list.scrollTop = option.offsetTop - (list.clientHeight - option.offsetHeight) / 2;
  }, [chosen, choices.length]);

  useEffect(() => {
    if (autoFocus) listRef.current?.focus({ preventScroll: true });
  }, [autoFocus]);

  const handleKeys = (event: KeyboardEvent<HTMLDivElement>) => {
    const enabled = choices.filter((choice) => !choice.disabled);
    const index = enabled.findIndex((choice) => choice.value === chosen);
    const target = {
      ArrowDown: enabled[index + 1],
      ArrowUp: enabled[index < 0 ? enabled.length - 1 : index - 1],
      Home: enabled[0],
      End: enabled[enabled.length - 1],
    }[event.key];
    if (!["ArrowDown", "ArrowUp", "Home", "End"].includes(event.key)) return;
    event.preventDefault();
    if (target) onChoose(target.value);
  };

  return (
    <div
      ref={listRef}
      role="listbox"
      aria-label={label}
      aria-activedescendant={chosen === undefined ? undefined : id + chosen}
      tabIndex={0}
      data-mp="calendar-column"
      onKeyDown={handleKeys}
    >
      {choices.map(({ value, text, disabled }) => (
        <div
          key={value}
          id={id + value}
          role="option"
          aria-selected={value === chosen}
          aria-disabled={disabled || undefined}
          data-mp="calendar-option"
          onClick={disabled ? undefined : () => onChoose(value)}
        >
          {text}
        </div>
      ))}
    </div>
  );
}
