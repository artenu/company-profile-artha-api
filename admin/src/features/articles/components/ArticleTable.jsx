import { Link } from 'react-router'
import { formatDate } from '@/lib/dates'
import { articleState, STATE_LABELS } from '../lib/articleState'

/** One page of the article list. `firstIndex` keeps the row numbers going across pages. */
export function ArticleTable({ articles, firstIndex, onDelete }) {
  return (
    <table className="table">
      <thead>
        <tr>
          <th className="cell-no">No.</th>
          <th>Article</th>
          <th>Date</th>
          <th>Status</th>
          <th>
            <span className="sr-only">Actions</span>
          </th>
        </tr>
      </thead>
      <tbody>
        {articles.map((article, index) => (
          <ArticleRow
            key={article.articleId}
            article={article}
            number={firstIndex + index + 1}
            onDelete={onDelete}
          />
        ))}
      </tbody>
    </table>
  )
}

function ArticleRow({ article, number, onDelete }) {
  const state = articleState(article)
  const editPath = `/articles/${article.articleId}`

  return (
    <tr>
      {/* Row number, continues across pages and follows the current sort */}
      <td className="cell-no">{number}</td>
      <td className="cell-title">
        <Link to={editPath} className="title-link">
          {article.en.title}
        </Link>
        {article.featured && <span className="badge featured">Featured</span>}
        <div className="muted small">
          {article.id.title} · /insight/{article.slug}
        </div>
      </td>
      <td className="cell-date" data-label="Date">
        {article.date ? (
          <span className="nowrap">{formatDate(article.date)}</span>
        ) : (
          <span className="muted">No date</span>
        )}
        <div className="muted small nowrap">Edited {formatDate(article.updatedAt)}</div>
      </td>
      <td className="cell-status" data-label="Status">
        <span className={`badge ${state}`}>{STATE_LABELS[state]}</span>
        {article.expiresOn && article.status === 'published' && (
          <div className="muted small nowrap">
            {article.expired ? 'Since' : 'Until'} {formatDate(article.expiresOn)}
          </div>
        )}
      </td>
      <td className="cell-actions">
        <div className="row-actions">
          <Link to={editPath} className="button small">
            Edit
          </Link>
          <button type="button" className="button small danger" onClick={() => onDelete(article)}>
            Delete
          </button>
        </div>
      </td>
    </tr>
  )
}
