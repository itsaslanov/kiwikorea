// Shared responsive layout classes for admin pages (one place, so every page behaves the same).

/** Chips / filters: one row that scrolls sideways edge to edge on phones, wraps from sm up. */
export const SCROLL_ROW = "no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4 sm:mx-0 sm:flex-wrap sm:px-0";

/** Data tables: the full table from lg up (scrolls sideways if the screen is still too narrow)… */
export const DESKTOP_TABLE = "hidden overflow-x-auto rounded-lg border border-line bg-card lg:block";

/** …and a compact list of rows below lg (each row shows what matters, actions stay one tap away). */
export const MOBILE_LIST = "flex flex-col overflow-hidden rounded-lg border border-line bg-card lg:hidden";
export const MOBILE_ROW = "relative flex gap-3 border-b border-line px-4 py-3.5 last:border-b-0";

/** Empty state inside a table or list. */
export const EMPTY = "type-body-m p-10 text-center text-muted";
