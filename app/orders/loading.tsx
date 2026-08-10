/**
 * Route-level fallback shown while the Server Component awaits the catalog.
 *
 * Mirrors the real layout so the page doesn't jump when the data lands.
 */
export default function Loading() {
  return (
    <main className="mx-auto w-full max-w-3xl px-4 py-10 sm:px-6">
      <header className="mb-6">
        <h1 className="text-3xl font-bold tracking-tight text-slate-900">
          Books Borrowed
        </h1>
        <p role="status" className="mt-2 text-sm text-slate-600">
          Loading readers and books…
        </p>
      </header>

      <div aria-hidden="true" className="space-y-4">
        {['first', 'second'].map((placeholder) => (
          <div
            key={placeholder}
            className="h-28 animate-pulse rounded-lg border border-slate-200 bg-slate-100"
          />
        ))}
      </div>
    </main>
  );
}
