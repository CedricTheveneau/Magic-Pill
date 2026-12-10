/** A circle, or hidden: its content doesn't show. */
export const isClosed = (presence: string | undefined): boolean => presence === "rest" || presence === "hidden";
