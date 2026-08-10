/**
 * Collision-resistant id for client-generated entities (order rows, etc.).
 *
 * `crypto.randomUUID` is only exposed in secure contexts, so a plain-HTTP
 * preview build — or an older browser — needs the fallback rather than a
 * `TypeError` mid-interaction.
 */
export function createId(): string {
  if (
    typeof crypto !== 'undefined' &&
    typeof crypto.randomUUID === 'function'
  ) {
    return crypto.randomUUID();
  }

  return `id-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}
