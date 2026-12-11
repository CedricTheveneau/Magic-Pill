"use client"
import { forwardRef, useState, type ComponentPropsWithoutRef, type ReactNode } from "react";

import { FieldShell, type FieldProps } from "./PillField";
import { both, useControl, useShownValue } from "./control";
import { TickGlyph, UploadGlyph } from "./glyphs";

export interface PillFileProps
  extends FieldProps,
    Omit<ComponentPropsWithoutRef<"input">, "type" | "children" | "value" | "defaultValue"> {
  /** What the area says while it's empty. Default "Choose a file or drop it here". */
  prompt?: ReactNode;
}

/** One or more files: an area to click or to drop them on, which names them. */
export const PillFile = forwardRef<HTMLInputElement, PillFileProps>(function PillFile(
  { label, hideLabel, hint, error, optional, prompt = "Choose a file or drop it here", className, onInput, onChange, onInvalid, ...rest },
  forwardedRef,
) {
  const { controlRef, ref, error: shownError, listen } = useControl(forwardedRef, error);
  const [names, read] = useShownValue<string[], HTMLInputElement>(controlRef, undefined, [], (input) =>
    [...(input.files ?? [])].map((file) => file.name),
  );
  const [isOver, setIsOver] = useState(false);

  return (
    <FieldShell {...{ label, hideLabel, hint, optional, className }} error={shownError} data-kind="file">
      {(control) => (
        <div
          data-mp="field-control"
          data-type="file"
          data-over={isOver ? "" : undefined}
          // The native input covers it, and takes what's dropped
          onDragEnter={() => setIsOver(true)}
          onDragLeave={() => setIsOver(false)}
          onDrop={() => setIsOver(false)}
        >
          <input
            {...rest}
            {...control}
            ref={ref}
            type="file"
            {...listen({ onInput, onInvalid })}
            onChange={both(read, onChange)}
          />
          <span data-mp="file-body" aria-hidden="true">
            <span data-mp="field-icon">{names.length > 0 ? <TickGlyph /> : <UploadGlyph />}</span>
            <span>{names.length > 0 ? names.join(", ") : prompt}</span>
          </span>
        </div>
      )}
    </FieldShell>
  );
});
