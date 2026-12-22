import { todayInJakarta } from '@/lib/dates'

export const LANGUAGES = { en: 'English', id: 'Bahasa Indonesia' }
// The server's limits (src/articles/article.schema.ts), counted after trimming like the server does.
export const TEXT_LIMITS = { title: 200, category: 80, excerpt: 600 }

const EMPTY_TEXT = { title: '', category: '', excerpt: '', body: [] }

/** A new, unsaved article. */
export function emptyArticle() {
  return {
    slug: '',
    date: todayInJakarta(),
    expiresOn: null,
    featured: false,
    status: 'draft',
    cover: null,
    en: EMPTY_TEXT,
    id: EMPTY_TEXT,
  }
}

// "Artha Hadiri Indonesia Maritime Week 2026!" → "artha-hadiri-indonesia-maritime-week-2026"
export function toSlug(text) {
  return text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 120)
}
