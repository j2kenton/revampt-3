/**
 * Library domain types
 *
 * The Orders screen pairs a reader with a book. Everything the UI consumes is
 * reduced to `SelectOption` here, so no component ever sees the upstream API
 * shape — if the provider changes, only `lib/library` moves.
 */

/** A single choice in one of the row dropdowns. */
export interface SelectOption {
  id: string;
  label: string;
}

/**
 * Everything the Orders screen needs to render its dropdowns.
 *
 * `hasLoadError` is a boolean rather than the caught error on purpose: upstream
 * messages can carry internal detail (URLs, stack frames) that has no business
 * crossing the server/client boundary.
 */
export interface LibraryCatalog {
  readers: SelectOption[];
  books: SelectOption[];
  hasLoadError: boolean;
}
