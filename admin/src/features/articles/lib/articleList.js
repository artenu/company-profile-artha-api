import { articleState } from './articleState'

// The whole list comes from the API at once (a company site has tens of articles, not thousands):
// search, filters, sort and pages are worked out in the browser, and kept in the URL.
export const LIST_DEFAULTS = {
  q: '',
  status: 'all',
  from: '',
  to: '',
  sort: 'newest',
  page: '1',
  size: '10',
}
export const STATUSES = [
  { value: 'all', label: 'All' },
  { value: 'published', label: 'Published' },
  { value: 'draft', label: 'Draft' },
  { value: 'expired', label: 'Expired' },
]
export const SORTS = [
  { value: 'newest', label: 'Date: newest first' },
  { value: 'oldest', label: 'Date: oldest first' },
  { value: 'updated', label: 'Last edited' },
  { value: 'title', label: 'Title: A–Z' },
]
export const PAGE_SIZES = ['10', '20', '50']

const byDate = (direction) => (a, b) => {
  // Undated articles go last either way, like on the website.
  if (a.date === b.date) return a.articleId - b.articleId
  if (!a.date) return 1
  if (!b.date) return -1
  return a.date < b.date ? -direction : direction
}
const COMPARE = {
  newest: byDate(-1),
  oldest: byDate(1),
  updated: (a, b) => b.updatedAt.localeCompare(a.updatedAt),
  title: (a, b) => a.en.title.localeCompare(b.en.title, 'en', { sensitivity: 'base' }),
}

/** How many articles there are in each status tab. */
export function countByState(articles) {
  const result = { all: 0, published: 0, draft: 0, expired: 0 }
  for (const article of articles) {
    result.all += 1
    result[articleState(article)] += 1
  }
  return result
}

/** The articles that match the search and filters, in the chosen order. */
export function filterArticles(articles, { q, status, from, to, sort }) {
  const words = q.toLowerCase().split(/\s+/).filter(Boolean)
  return articles
    .filter((article) => {
      if (status !== 'all' && articleState(article) !== status) return false
      if ((from || to) && !article.date) return false
      if (from && article.date < from) return false
      if (to && article.date > to) return false
      if (words.length === 0) return true
      const haystack = [
        article.en.title,
        article.id.title,
        article.en.category,
        article.id.category,
        article.slug,
      ]
        .join(' ')
        .toLowerCase()
      return words.every((word) => haystack.includes(word))
    })
    .sort(COMPARE[sort])
}
