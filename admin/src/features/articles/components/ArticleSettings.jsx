import { formatDate, nextDay, todayInJakarta } from '@/lib/dates'
import { CoverField } from './CoverField'

/** The fields both languages share: slug, dates, status, featured and the cover image. */
export function ArticleSettings({ article, slugLocked, onChange, onSlugChange }) {
  // Worked out here, so the hint follows the date while it is being changed.
  const expiresOn = article.expiresOn || null
  const pastTakeDown = expiresOn !== null && expiresOn <= todayInJakarta()

  return (
    <section className="card">
      <h2>Settings (both languages)</h2>
      <div className="grid">
        <label className="field">
          Slug (the URL: /insight/…)
          <input
            value={article.slug}
            readOnly={slugLocked}
            onChange={(e) => onSlugChange(e.target.value)}
            placeholder="beyond-business-dampak-nyata-artha"
          />
          <span className="hint">
            {slugLocked
              ? 'Locked: this article is published, so its URL must not change.'
              : 'Lowercase letters, numbers and dashes. Cannot change after publishing.'}
          </span>
        </label>
        <label className="field">
          Publication date
          <input
            type="date"
            value={article.date ?? ''}
            onChange={(e) => onChange('date', e.target.value)}
          />
          <span className="hint">
            Leave empty if there is no date yet: the site then shows none.
          </span>
        </label>
        <label className="field">
          Take down on (optional)
          <input
            type="date"
            value={article.expiresOn ?? ''}
            min={article.date ? nextDay(article.date) : undefined}
            onChange={(e) => onChange('expiresOn', e.target.value)}
          />
          {pastTakeDown && article.status === 'published' ? (
            <span className="hint warning">
              Taken down since {formatDate(expiresOn)}: not on the website. Clear the date or pick a
              later one to bring it back.
            </span>
          ) : (
            <span className="hint">
              {expiresOn
                ? `Removed from the website from ${formatDate(expiresOn)} (00:00 WIB), automatically. It stays here in the CMS.`
                : 'Leave empty to keep the article on the website with no end date.'}
            </span>
          )}
        </label>
        <label className="field">
          Status
          <select value={article.status} onChange={(e) => onChange('status', e.target.value)}>
            <option value="draft">Draft (not on the website)</option>
            <option value="published">Published (on the website after Publish)</option>
          </select>
        </label>
        <label className="field checkbox">
          <input
            type="checkbox"
            checked={article.featured}
            onChange={(e) => onChange('featured', e.target.checked)}
          />
          Featured: the lead story on the Insights page (the newest featured article is used)
        </label>
      </div>
      <CoverField cover={article.cover} onChange={(cover) => onChange('cover', cover)} />
    </section>
  )
}
