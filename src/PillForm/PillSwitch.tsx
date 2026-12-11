"use client"
import { forwardRef, type ComponentPropsWithoutRef } from "react";

import { FieldShell, type FieldProps } from "./PillField";
import { useControl } from "./control";

export interface PillSwitchProps
  extends Omit<FieldProps, "hideLabel" | "optional">,
    Omit<ComponentPropsWithoutRef<"input">, "type" | "children"> {}

/** On or off, at once: a native checkbox with the switch role. */
export const PillSwitch = forwardRef<HTMLInputElement, PillSwitchProps>(function PillSwitch(
  { label, hint, error, className, onInput, onInvalid, ...rest },
  forwardedRef,
) {
  const { ref, error: shownError, listen } = useControl(forwardedRef, error);

  return (
    <FieldShell {...{ label, hint, className }} error={shownError} layout="inline" data-kind="switch">
      {(control) => (
        <span data-mp="field-control" data-type="switch">
          <input
            {...rest}
            {...control}
            ref={ref}
            type="checkbox"
            role="switch"
            {...listen({ onInput, onInvalid })}
          />
          <span aria-hidden="true" />
        </span>
      )}
    </FieldShell>
  );
});
