/** Where an article stands: "draft", "published" (on the website) or "expired" (taken down). */
export const articleState = (article) =>
  article.status === 'draft' ? 'draft' : article.expired ? 'expired' : 'published'

export const STATE_LABELS = { published: 'Published', draft: 'Draft', expired: 'Expired' }
