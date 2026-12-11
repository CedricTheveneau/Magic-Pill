"use client"
// What the fields share around their native control: its ref, the app's
// handlers after ours, and the value it shows when the app doesn't hold it.
import { useMemo, useRef, useState, type ForwardedRef, type ReactNode, type RefObject } from "react";

import { useFormReset, useValidity, type Control } from "./validity";
import { mergeRefs } from "../utils/react";

type Handler = (event: never) => void;

/** Both handlers, the app's after ours. */
export function both<E>(ours: ((event: E) => void) | undefined, theirs: ((event: E) => void) | undefined) {
  return (event: E) => {
    ours?.(event);
    theirs?.(event);
  };
}

/** A control's ref for us, and the one to give it: ours and the app's. */
export function useControlRef<T>(forwardedRef: ForwardedRef<T>) {
  const controlRef = useRef<T | null>(null);
  const ref = useMemo(() => mergeRefs(controlRef, forwardedRef), [forwardedRef]);
  return { controlRef, ref };
}

/** A control the browser checks: its refs, the error to show, and its handlers. */
export function useControl<T extends Control>(forwardedRef: ForwardedRef<T>, appError: ReactNode) {
  const { controlRef, ref } = useControlRef(forwardedRef);
  const { error, handlers } = useValidity(appError, controlRef);

  /** The app's handlers, after the validation's for the same events. */
  const listen = <H extends { [name in keyof typeof handlers]?: Handler }>(theirs: H) => {
    const merged = { ...theirs };
    for (const name in theirs) merged[name] = both(handlers[name as keyof typeof handlers], theirs[name] as never) as never;
    return merged as { [name in keyof H]-?: NonNullable<H[name]> };
  };

  return { controlRef, ref, error, listen };
}

/**
 * The value a control shows: the app's, or its own, read from it with the
 * function returned (as it changes) and after its form is reset.
 */
export function useShownValue<T, C extends Control>(
  controlRef: RefObject<C | null>,
  controlled: T | undefined,
  initial: T,
  readFrom: (control: C) => T,
): [T, () => void] {
  const [own, setOwn] = useState(initial);
  const read = () => {
    if (controlRef.current) setOwn(readFrom(controlRef.current));
  };
  useFormReset(controlRef, read);
  return [controlled ?? own, read];
}

/** Held by the app, or left to the control. */
export const valueProps = <T>(value: T | undefined, defaultValue: T) => (value === undefined ? { defaultValue } : { value });
