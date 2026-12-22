import { useSearchParams } from 'react-router'
import { LIST_DEFAULTS, PAGE_SIZES, SORTS, STATUSES } from '../lib/articleList'

const DAY = /^\d{4}-\d{2}-\d{2}$/

/**
 * The article list's search, filters, sort and page, read from the URL (values that aren't
 * allowed fall back to the defaults), and a function to change them.
 */
export function useListParams() {
  const [params, setParams] = useSearchParams()
  const read = (key, allowed) => {
    const value = params.get(key) ?? LIST_DEFAULTS[key]
    return !allowed || allowed.includes(value) ? value : LIST_DEFAULTS[key]
  }
  const settings = {
    q: read('q'),
    status: read(
      'status',
      STATUSES.map((s) => s.value),
    ),
    from: DAY.test(read('from')) ? read('from') : '',
    to: DAY.test(read('to')) ? read('to') : '',
    sort: read(
      'sort',
      SORTS.map((s) => s.value),
    ),
    page: Math.max(1, Number.parseInt(read('page'), 10) || 1),
    size: Number(read('size', PAGE_SIZES)),
  }

  /** Changes some settings. Anything but the page itself sends the list back to page 1. */
  function update(changes) {
    setParams(
      (previous) => {
        const next = new URLSearchParams(previous)
        const all = 'page' in changes ? changes : { ...changes, page: 1 }
        for (const [key, value] of Object.entries(all)) {
          if (String(value) === LIST_DEFAULTS[key]) next.delete(key)
          else next.set(key, String(value))
        }
        return next
      },
      { replace: true, preventScrollReset: true },
    )
  }

  return [settings, update]
}
