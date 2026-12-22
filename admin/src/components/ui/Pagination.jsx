/**
 * Page links for a long list: first, last, and the pages around the current one, with "…" in the
 * gaps, e.g. ‹ 1 … 4 5 6 … 12 ›.
 */
export function Pagination({ page, pageCount, onChange }) {
  if (pageCount <= 1) return null

  const pages = []
  for (let p = 1; p <= pageCount; p += 1) {
    if (p === 1 || p === pageCount || Math.abs(p - page) <= 1) pages.push(p)
    else if (pages.at(-1) !== '…') pages.push('…')
  }

  return (
    <nav className="pagination" aria-label="Pages">
      <button
        type="button"
        className="page-button"
        onClick={() => onChange(page - 1)}
        disabled={page === 1}
        aria-label="Previous page"
      >
        ‹
      </button>
      {pages.map((p, index) =>
        p === '…' ? (
          <span key={`gap-${index}`} className="page-gap" aria-hidden="true">
            …
          </span>
        ) : (
          <button
            key={p}
            type="button"
            className="page-button"
            onClick={() => onChange(p)}
            aria-current={p === page ? 'page' : undefined}
            aria-label={`Page ${p}`}
          >
            {p}
          </button>
        ),
      )}
      <button
        type="button"
        className="page-button"
        onClick={() => onChange(page + 1)}
        disabled={page === pageCount}
        aria-label="Next page"
      >
        ›
      </button>
    </nav>
  )
}
