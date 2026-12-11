"use client"
import { forwardRef, type ComponentPropsWithoutRef, type CSSProperties } from "react";

import { FieldShell, type FieldProps } from "./PillField";
import { useControl, useShownValue, valueProps } from "./control";

export interface PillCodeProps
  extends Omit<FieldProps, "optional">,
    Omit<ComponentPropsWithoutRef<"input">, "type" | "children" | "pattern" | "maxLength" | "value" | "defaultValue"> {
  /** How many digits. Default 6. */
  length?: number;
  value?: string;
  defaultValue?: string;
  /** Called once they're all there. */
  onComplete?: (code: string) => void;
}

/** A one-time code: a single input, drawn as slots, so pasting and SMS autofill work. */
export const PillCode = forwardRef<HTMLInputElement, PillCodeProps>(function PillCode(
  { label, hideLabel, hint, error, length = 6, value, defaultValue = "", onComplete, className, onInput, onBlur, onInvalid, ...rest },
  forwardedRef,
) {
  const { controlRef, ref, error: shownError, listen } = useControl(forwardedRef, error);
  const [digits, read] = useShownValue(controlRef, value, defaultValue, (input) => input.value);
  const handlers = listen({ onInput, onBlur, onInvalid });

  const handleInput: typeof handlers.onInput = (event) => {
    const input = event.currentTarget;
    const clean = input.value.replace(/\D/g, "").slice(0, length);
    // Set as React knows it, so a controlled value doesn't come back
    if (clean !== input.value) input.value = clean;
    read();
    handlers.onInput(event);
    if (clean.length === length && clean !== digits) onComplete?.(clean);
  };

  return (
    <FieldShell {...{ label, hideLabel, hint, className }} error={shownError} data-kind="code">
      {(control) => (
        <div data-mp="field-control" data-type="code" style={{ "--_mp-count": length } as CSSProperties}>
          <input
            inputMode="numeric"
            autoComplete="one-time-code"
            {...rest}
            {...control}
            ref={ref}
            type="text"
            pattern={`[0-9]{${length}}`}
            {...valueProps(value, defaultValue)}
            {...handlers}
            onInput={handleInput}
          />
          {Array.from({ length }, (_, index) => (
            <span
              key={index}
              data-mp="code-slot"
              data-next={index === Math.min(digits.length, length - 1) ? "" : undefined}
              aria-hidden="true"
            >
              {digits[index]}
            </span>
          ))}
        </div>
      )}
    </FieldShell>
  );
});
