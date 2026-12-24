export default function Loading() {
  return <main className="mx-auto w-full max-w-4xl px-6 py-12" aria-busy="true">
    <p className="eyebrow">Your learning space</p>
    <h1 className="mt-3 text-4xl font-semibold">My Books</h1>
    <p role="status" className="mt-6 text-[var(--muted)]">Loading your saved books…</p>
  </main>;
}
