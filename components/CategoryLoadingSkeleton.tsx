export function OriginalsCategoryLoadingSkeleton() {
  return (
    <div className="flex flex-col min-h-screen bg-[var(--aw-bg)]">
      {/* Search bar strip skeleton */}
      <section className="bg-[var(--aw-secondary)] border-b border-[var(--aw-ink)]/8 py-5 px-6">
        <div className="w-full flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div className="flex flex-col gap-2">
            <div className="h-6 w-48 bg-[var(--aw-ink)]/8 rounded-full skeleton" />
            <div className="h-3 w-24 bg-[var(--aw-ink)]/6 rounded-full skeleton" />
          </div>
          <div className="h-10 w-full sm:w-72 rounded-full bg-[var(--aw-ink)]/6 skeleton" />
        </div>
      </section>

      {/* Main layout: sidebar + grid */}
      <section className="w-full px-4 sm:px-6 py-8 flex gap-8">
        <aside className="hidden lg:flex flex-col w-56 shrink-0 gap-2">
          {Array.from({ length: 5 }).map((_, i) => (
            <div key={i} className="h-9 w-full rounded-xl bg-[var(--aw-ink)]/6 skeleton" />
          ))}
        </aside>

        <div className="flex-1 min-w-0">
          <div className="hidden lg:flex items-center justify-between mb-6">
            <div className="h-4 w-40 bg-[var(--aw-ink)]/6 rounded-full skeleton" />
            <div className="h-9 w-40 rounded-full bg-[var(--aw-ink)]/6 skeleton" />
          </div>
          <div className="grid grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-5">
            {Array.from({ length: 8 }).map((_, i) => (
              <div key={i} className="flex flex-col gap-3">
                <div className="aspect-[4/5] rounded-2xl bg-[var(--aw-ink)]/6 skeleton" />
                <div className="h-3 w-3/4 bg-[var(--aw-ink)]/6 rounded-full skeleton" />
                <div className="h-3 w-1/2 bg-[var(--aw-ink)]/6 rounded-full skeleton" />
              </div>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}
