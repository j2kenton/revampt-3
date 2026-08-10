/**
 * Route-level fallback shown while the Server Component awaits the catalog.
 *
 * Mirrors the real layout — including the `ink` chrome / `parchment` cards
 * of the card-catalog theme (see app/orders/page.tsx) — so the page doesn't
 * jump, in colour or in size, when the data lands.
 */
export default function Loading() {
  return (
    <div className="bg-catalog-dots flex min-h-dvh flex-col bg-ink">
      <main className="mx-auto w-full max-w-3xl px-4 pt-10 sm:px-6">
        <header className="mb-2">
          <p className="text-xs font-semibold tracking-[0.2em] text-brass uppercase">
            Circulation Desk
          </p>
          <h1 className="font-serif text-4xl font-semibold tracking-tight text-parchment">
            Books Borrowed
          </h1>
          <div className="mt-3 h-px w-16 bg-brass/60" aria-hidden="true" />
          <p role="status" className="mt-3 text-sm text-parchment/70">
            Loading readers and books…
          </p>
        </header>

        <div aria-hidden="true" className="pt-7 space-y-4">
          {['first', 'second'].map((placeholder) => (
            <div
              key={placeholder}
              className="h-28 animate-pulse border border-ink/15 bg-parchment-dim/40"
            />
          ))}
        </div>
      </main>
    </div>
  );
}
