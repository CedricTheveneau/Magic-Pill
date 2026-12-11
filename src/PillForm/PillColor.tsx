"use client"
import { forwardRef, type ComponentPropsWithoutRef, type CSSProperties } from "react";

import { FieldShell, type FieldProps } from "./PillField";
import { both, useControlRef, useShownValue, valueProps } from "./control";

export interface PillColorProps
  extends Omit<FieldProps, "hideLabel" | "optional">,
    Omit<ComponentPropsWithoutRef<"input">, "type" | "children" | "value" | "defaultValue"> {
  /** `#rrggbb`. */
  value?: string;
  /** Default `#d5d2e8`. */
  defaultValue?: string;
}

/** A colour, from the browser's own picker. */
export const PillColor = forwardRef<HTMLInputElement, PillColorProps>(function PillColor(
  { label, hint, error, className, value, defaultValue = "#d5d2e8", onInput, ...rest },
  forwardedRef,
) {
  const { controlRef, ref } = useControlRef(forwardedRef);
  const [color, read] = useShownValue(controlRef, value, defaultValue, (input) => input.value);

  return (
    <FieldShell {...{ label, hint, error, className }} layout="inline" data-kind="color">
      {(control) => (
        <span data-mp="field-control" data-type="color" style={{ "--_mp-color": color } as CSSProperties}>
          <input
            {...rest}
            {...control}
            ref={ref}
            type="color"
            {...valueProps(value, defaultValue)}
            onInput={both(read, onInput)}
          />
          <span data-mp="color-value" aria-hidden="true">
            {color}
          </span>
          <span data-mp="color-swatch" aria-hidden="true" />
        </span>
      )}
    </FieldShell>
  );
});
