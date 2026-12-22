import { SORTS, STATUSES } from '../lib/articleList'

/** Status tabs with counts, the search box, the date range and the sort order. */
export function ArticleListToolbar({ settings, counts, query, onQueryChange, onChange }) {
  const { status, from, to, sort } = settings

  return (
    <div className="toolbar">
      <div className="segmented" role="group" aria-label="Status">
        {STATUSES.map((option) => (
          <button
            key={option.value}
            type="button"
            aria-pressed={status === option.value}
            onClick={() => onChange({ status: option.value })}
          >
            {option.label}
            <span className="count">{counts[option.value]}</span>
          </button>
        ))}
      </div>

      <div className="filters">
        <label className="filter search">
          <span className="sr-only">Search</span>
          <input
            type="search"
            value={query}
            placeholder="Search title, category or slug…"
            onChange={(e) => onQueryChange(e.target.value)}
          />
        </label>
        <label className="filter">
          <span>From</span>
          <input
            type="date"
            value={from}
            max={to || undefined}
            onChange={(e) => onChange({ from: e.target.value })}
          />
        </label>
        <label className="filter">
          <span>To</span>
          <input
            type="date"
            value={to}
            min={from || undefined}
            onChange={(e) => onChange({ to: e.target.value })}
          />
        </label>
        <label className="filter">
          <span>Sort</span>
          <select value={sort} onChange={(e) => onChange({ sort: e.target.value })}>
            {SORTS.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </label>
      </div>
    </div>
  )
}
