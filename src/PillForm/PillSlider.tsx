"use client"
import { forwardRef, type ComponentPropsWithoutRef, type CSSProperties } from "react";

import { FieldShell, type FieldProps } from "./PillField";
import { both, useControlRef, useShownValue, valueProps } from "./control";

export interface PillSliderProps
  extends Omit<FieldProps, "optional">,
    Omit<ComponentPropsWithoutRef<"input">, "type" | "children" | "min" | "max" | "step" | "value" | "defaultValue"> {
  /** Default 0. */
  min?: number;
  /** Default 100. */
  max?: number;
  /** Default 1. */
  step?: number | "any";
  value?: number;
  /** Default: halfway. */
  defaultValue?: number;
  /** How its value reads, e.g. `(minutes) => `${minutes} min``. */
  format?: (value: number) => string;
}

/** A value between two others, on a native range input. */
export const PillSlider = forwardRef<HTMLInputElement, PillSliderProps>(function PillSlider(
  {
    label,
    hideLabel,
    hint,
    error,
    min = 0,
    max = 100,
    step = 1,
    value,
    defaultValue = (min + max) / 2,
    format = String,
    className,
    onChange,
    ...rest
  },
  forwardedRef,
) {
  const { controlRef, ref } = useControlRef(forwardedRef);
  const [shown, read] = useShownValue(controlRef, value, defaultValue, (input) => Number(input.value));
  const text = format(shown);
  const position = max > min ? Math.min(1, Math.max(0, (shown - min) / (max - min))) : 0;

  return (
    <FieldShell {...{ label, hideLabel, hint, error, className }} aside={text} data-kind="slider">
      {(control) => (
        <div data-mp="field-control" data-type="slider" style={{ "--_mp-at": position } as CSSProperties}>
          <input
            {...rest}
            {...control}
            ref={ref}
            type="range"
            min={min}
            max={max}
            step={step}
            {...valueProps(value, defaultValue)}
            aria-valuetext={text}
            onChange={both(read, onChange)}
          />
          <span data-mp="slider-track" aria-hidden="true" />
          <span data-mp="slider-thumb" aria-hidden="true" />
        </div>
      )}
    </FieldShell>
  );
});
