import { ChevronLeft, ChevronRight } from "lucide-react";

// Pagination — Reusable pagination component with prev/next buttons and page numbers
const Pagination = ({ page, pages, onPage }) => {
  if (pages <= 1) return null;

  return (
    <nav aria-label="Pagination" className="mt-4 flex items-center justify-between border-t border-line pt-4">
      <span className="text-xs text-muted tabular-nums">
        Page {page + 1} of {pages}
      </span>
      <div className="flex items-center gap-1">
        <button
          type="button"
          onClick={() => onPage(Math.max(0, page - 1))}
          disabled={page === 0}
          aria-label="Previous page"
          className="press-scale rounded-lg border border-line bg-panel p-1.5 text-muted transition-colors hover:bg-sunken hover:text-adaptive focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--accent)] disabled:cursor-not-allowed disabled:opacity-40"
        >
          <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
        {Array.from({ length: pages }, (_, i) => (
          <button
            type="button"
            key={i}
            onClick={() => onPage(i)}
            aria-current={i === page ? "page" : undefined}
            className={`press-scale h-7 min-w-7 rounded-lg px-2 text-xs font-medium tabular-nums transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--accent)] ${
              i === page
                ? "border border-[color:var(--accent)]/40 bg-[var(--accent-soft)] text-gold"
                : "border border-transparent text-muted hover:bg-sunken hover:text-adaptive"
            }`}
          >
            {i + 1}
          </button>
        ))}
        <button
          type="button"
          onClick={() => onPage(Math.min(pages - 1, page + 1))}
          disabled={page >= pages - 1}
          aria-label="Next page"
          className="press-scale rounded-lg border border-line bg-panel p-1.5 text-muted transition-colors hover:bg-sunken hover:text-adaptive focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--accent)] disabled:cursor-not-allowed disabled:opacity-40"
        >
          <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
      </div>
    </nav>
  );
};

export default Pagination;
