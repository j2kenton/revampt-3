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
 * The two `has*LoadError` flags are booleans rather than the caught errors on
 * purpose: upstream messages can carry internal detail (URLs, stack frames)
 * that has no business crossing the server/client boundary. They are tracked
 * per source — not collapsed into one flag — because the two requests fail
 * independently; a row must be able to say "readers unavailable" without
 * that bleeding into a books dropdown that loaded fine, and vice versa.
 * `hasLoadError` is the OR of the two, for call sites that only care whether
 * *something* failed (e.g. the page-level banner, save gating).
 */
export interface LibraryCatalog {
  readers: SelectOption[];
  books: SelectOption[];
  hasReadersLoadError: boolean;
  hasBooksLoadError: boolean;
  hasLoadError: boolean;
}
