// The article list keeps its search, filters, sort and page in the URL (?q=…&status=…). The last one
// is remembered here so "← All articles" and Save on the edit page go back to the same view.

const KEY = 'artha-cms:article-list'

export function rememberListSearch(search) {
  try {
    sessionStorage.setItem(KEY, search)
  } catch {
    // Storage blocked: the list simply opens unfiltered.
  }
}

/** Path of the article list as the admin last left it, e.g. "/?status=draft&page=2". */
export function articleListPath() {
  try {
    return `/${sessionStorage.getItem(KEY) ?? ''}`
  } catch {
    return '/'
  }
}
