"use client"
import { forwardRef, useEffect, type ComponentPropsWithoutRef } from "react";

import { FieldShell, type FieldProps } from "./PillField";
import { useControl } from "./control";
import { TickGlyph } from "./glyphs";

export interface PillCheckboxProps
  extends Omit<FieldProps, "hideLabel" | "optional">,
    Omit<ComponentPropsWithoutRef<"input">, "type" | "children"> {
  /** Neither checked nor not: some of what it stands for is. */
  indeterminate?: boolean;
}

/** Something to agree to, sent with the form. */
export const PillCheckbox = forwardRef<HTMLInputElement, PillCheckboxProps>(function PillCheckbox(
  { label, hint, error, className, indeterminate = false, onInput, onInvalid, ...rest },
  forwardedRef,
) {
  const { controlRef, ref, error: shownError, listen } = useControl(forwardedRef, error);

  // Not an attribute: only a script can set it
  useEffect(() => {
    if (controlRef.current) controlRef.current.indeterminate = indeterminate;
  }, [controlRef, indeterminate]);

  return (
    <FieldShell {...{ label, hint, className }} error={shownError} layout="leading" data-kind="checkbox">
      {(control) => (
        <span data-mp="field-control" data-type="checkbox">
          <input
            {...rest}
            {...control}
            ref={ref}
            type="checkbox"
            {...listen({ onInput, onInvalid })}
          />
          <span data-mp="field-tick" aria-hidden="true">
            <TickGlyph />
          </span>
        </span>
      )}
    </FieldShell>
  );
});
