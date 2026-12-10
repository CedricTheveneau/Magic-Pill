import type { PillPresence } from "./types";

/** A circle, or hidden: its content doesn't show. */
export const isClosed = (presence: PillPresence): boolean => presence === "rest" || presence === "hidden";
