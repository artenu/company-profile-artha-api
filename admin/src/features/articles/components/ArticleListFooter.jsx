import { Pagination } from '@/components/ui'
import { PAGE_SIZES } from '../lib/articleList'

/** "Showing 1–10 of 24", rows per page, and the page links. */
export function ArticleListFooter({ firstIndex, shown, total, size, page, pageCount, onChange }) {
  return (
    <div className="list-footer">
      <p className="muted small">
        {total === 0 ? 'No results' : `Showing ${firstIndex + 1}–${firstIndex + shown} of ${total}`}
      </p>
      <label className="filter inline">
        <span>Rows per page</span>
        <select value={String(size)} onChange={(e) => onChange({ size: e.target.value })}>
          {PAGE_SIZES.map((value) => (
            <option key={value}>{value}</option>
          ))}
        </select>
      </label>
      <Pagination
        page={page}
        pageCount={pageCount}
        onChange={(p) => {
          onChange({ page: p })
          window.scrollTo({ top: 0, behavior: 'smooth' })
        }}
      />
    </div>
  )
}
