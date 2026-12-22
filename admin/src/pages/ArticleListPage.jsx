import { useEffect, useMemo, useState } from 'react'
import { Link, useLocation } from 'react-router'
import { Alert, PageHeader, Spinner } from '@/components/ui'
import { ArticleListFooter } from '@/features/articles/components/ArticleListFooter'
import { ArticleListToolbar } from '@/features/articles/components/ArticleListToolbar'
import { ArticleTable } from '@/features/articles/components/ArticleTable'
import { useListParams } from '@/features/articles/hooks/useListParams'
import { countByState, filterArticles } from '@/features/articles/lib/articleList'
import { rememberListSearch } from '@/features/articles/lib/listState'
import { api } from '@/lib/api'

export function ArticleListPage() {
  const location = useLocation()
  const [articles, setArticles] = useState(null)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState(location.state?.notice ?? '')
  const [publishing, setPublishing] = useState(false)
  const [settings, update] = useListParams()
  const { q, status, from, to, sort, page, size } = settings
  // The search box answers each keystroke itself and reaches the URL after a short pause.
  const [query, setQuery] = useState(q)

  useEffect(() => {
    if (query === q) return
    const timer = setTimeout(() => update({ q: query }), 250)
    return () => clearTimeout(timer)
  }, [query]) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    api.listArticles().then(setArticles, (e) => setError(e.message))
  }, [])

  useEffect(() => {
    rememberListSearch(location.search)
  }, [location.search])

  const counts = useMemo(() => countByState(articles ?? []), [articles])
  const filtered = useMemo(
    () => filterArticles(articles ?? [], { q, status, from, to, sort }),
    [articles, q, status, from, to, sort],
  )

  const pageCount = Math.max(1, Math.ceil(filtered.length / size))
  const currentPage = Math.min(page, pageCount)
  const firstIndex = (currentPage - 1) * size
  const rows = filtered.slice(firstIndex, firstIndex + size)
  const filtersActive = Boolean(q || from || to || status !== 'all')

  async function handleDelete(article) {
    const ok = confirm(
      `Delete "${article.en.title}"?\n\nIt disappears from the website at the next Publish. This cannot be undone.`,
    )
    if (!ok) return
    try {
      await api.deleteArticle(article.articleId)
      setArticles((list) => list.filter((a) => a.articleId !== article.articleId))
      setNotice('Article deleted. Click "Publish to website" to remove it from the site.')
    } catch (e) {
      setError(e.message)
    }
  }

  async function handlePublish() {
    setPublishing(true)
    setError('')
    try {
      await api.publish()
      setNotice(
        'Website update started. The changes are live in about 1 minute: then refresh the website to see them.',
      )
    } catch (e) {
      setError(e.message)
    } finally {
      setPublishing(false)
    }
  }

  function clearFilters() {
    setQuery('')
    update({ q: '', status: 'all', from: '', to: '' })
  }

  return (
    <>
      <PageHeader
        title="Insights articles"
        actions={
          <>
            <button type="button" className="button" onClick={handlePublish} disabled={publishing}>
              {publishing && <Spinner />}
              {publishing ? 'Starting…' : 'Publish to website'}
            </button>
            <Link to="/articles/new" className="button primary">
              + New article
            </Link>
          </>
        }
      >
        <p className="muted">
          Saved changes reach the website only after <strong>Publish to website</strong>.
        </p>
      </PageHeader>

      {notice && <p className="notice">{notice}</p>}
      <Alert messages={error} />

      {articles === null && !error && <p className="muted">Loading…</p>}
      {articles?.length === 0 && (
        <div className="card empty">
          <p>No articles yet.</p>
          <Link to="/articles/new" className="button primary">
            + Write the first one
          </Link>
        </div>
      )}

      {articles?.length > 0 && (
        <div className="card list">
          <ArticleListToolbar
            settings={settings}
            counts={counts}
            query={query}
            onQueryChange={setQuery}
            onChange={update}
          />

          {filtersActive && (
            <div className="filter-summary">
              <span>
                {filtered.length} of {articles.length} articles match
                {(from || to) && ' · articles without a date are hidden while filtering by date'}
              </span>
              <button type="button" className="button small ghost" onClick={clearFilters}>
                Clear filters
              </button>
            </div>
          )}

          {rows.length === 0 ? (
            <p className="empty">No articles match these filters.</p>
          ) : (
            <ArticleTable articles={rows} firstIndex={firstIndex} onDelete={handleDelete} />
          )}

          <ArticleListFooter
            firstIndex={firstIndex}
            shown={rows.length}
            total={filtered.length}
            size={size}
            page={currentPage}
            pageCount={pageCount}
            onChange={update}
          />
        </div>
      )}
    </>
  )
}
