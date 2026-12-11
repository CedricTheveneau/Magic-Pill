"use client"
import { forwardRef, type ComponentPropsWithoutRef, type ReactNode } from "react";

import { FieldShell, type FieldProps } from "./PillField";
import { both, useControl, useShownValue, valueProps } from "./control";
import { AddGlyph, MinusGlyph } from "./glyphs";

export interface PillStepperProps
  extends Omit<FieldProps, "hideLabel" | "optional">,
    Omit<ComponentPropsWithoutRef<"input">, "type" | "children" | "min" | "max" | "value" | "defaultValue"> {
  min?: number;
  max?: number;
  value?: number | "";
  /** Default: `min`, or 0. */
  defaultValue?: number;
  /** After the number. */
  unit?: ReactNode;
}

/** A number, one step at a time. */
export const PillStepper = forwardRef<HTMLInputElement, PillStepperProps>(function PillStepper(
  { label, hint, error, className, min, max, value, defaultValue = min ?? 0, unit, onInput, onBlur, onInvalid, ...rest },
  forwardedRef,
) {
  const { controlRef, ref, error: shownError, listen } = useControl(forwardedRef, error);
  const [shown, read] = useShownValue<number | "", HTMLInputElement>(controlRef, value, defaultValue, (input) =>
    input.value === "" ? "" : Number(input.value),
  );

  const step = (direction: 1 | -1) => () => {
    const input = controlRef.current;
    if (!input) return;
    if (direction > 0) input.stepUp();
    else input.stepDown();
    // As if it had been typed: the app's handlers hear it
    input.dispatchEvent(new Event("input", { bubbles: true }));
  };

  // For the pointer: with the keyboard, the arrows do it in the field itself
  const renderButton = (direction: 1 | -1, isAtLimit: boolean) => (
    <button
      type="button"
      tabIndex={-1}
      aria-hidden="true"
      data-mp="stepper-button"
      disabled={rest.disabled || rest.readOnly || isAtLimit}
      onClick={step(direction)}
    >
      <span>{direction > 0 ? <AddGlyph /> : <MinusGlyph />}</span>
    </button>
  );

  return (
    <FieldShell {...{ label, hint, className }} error={shownError} layout="inline" data-kind="stepper">
      {(control) => (
        <div data-mp="field-control" data-type="stepper">
          {renderButton(-1, min !== undefined && shown !== "" && shown <= min)}
          <span data-mp="stepper-value">
            <input
              inputMode="numeric"
              {...rest}
              {...control}
              ref={ref}
              type="number"
              min={min}
              max={max}
              {...valueProps<number | "">(value, defaultValue)}
              {...listen({ onInput: both(read, onInput), onBlur, onInvalid })}
            />
            {unit && <span>{unit}</span>}
          </span>
          {renderButton(1, max !== undefined && shown !== "" && shown >= max)}
        </div>
      )}
    </FieldShell>
  );
});
