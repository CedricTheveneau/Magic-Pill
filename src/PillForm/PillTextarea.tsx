"use client"
import { forwardRef, type ComponentPropsWithoutRef } from "react";

import { FieldShell, type FieldProps } from "./PillField";
import { both, useControl, useShownValue } from "./control";

export interface PillTextareaProps extends FieldProps, Omit<ComponentPropsWithoutRef<"textarea">, "children"> {}

const lengthOf = (value: unknown) => String(value ?? "").length;

/** Several lines of text: it grows with them, and counts them with `maxLength`. */
export const PillTextarea = forwardRef<HTMLTextAreaElement, PillTextareaProps>(function PillTextarea(
  { label, hideLabel, hint, error, optional, className, rows = 3, onInput, onBlur, onInvalid, ...rest },
  forwardedRef,
) {
  const { controlRef, ref, error: shownError, listen } = useControl(forwardedRef, error);
  const [length, readLength] = useShownValue(
    controlRef,
    rest.value === undefined ? undefined : lengthOf(rest.value),
    lengthOf(rest.defaultValue),
    (textarea) => textarea.value.length,
  );

  return (
    <FieldShell
      {...{ label, hideLabel, hint, optional, className }}
      error={shownError}
      aside={rest.maxLength ? `${length} / ${rest.maxLength}` : undefined}
      data-kind="area"
    >
      {(control) => (
        <div data-mp="field-box" data-type="textarea">
          <textarea
            {...rest}
            {...control}
            ref={ref}
            rows={rows}
            {...listen({ onInput: both(readLength, onInput), onBlur, onInvalid })}
          />
        </div>
      )}
    </FieldShell>
  );
});
