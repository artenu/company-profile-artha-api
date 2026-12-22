import { Link } from 'react-router'
import { articleListPath } from '@/features/articles/lib/listState'

export function NotFoundPage() {
  return (
    <div className="card empty">
      <h1>Page not found</h1>
      <p className="muted">There is no page at this address in the CMS.</p>
      <Link to={articleListPath()} className="button primary">
        All articles
      </Link>
    </div>
  )
}
