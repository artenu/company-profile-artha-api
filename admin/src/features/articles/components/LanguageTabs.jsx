import { LANGUAGES } from '../lib/articleDraft'

/** English / Bahasa Indonesia switch above the article text. */
export function LanguageTabs({ locale, onChange }) {
  return (
    <div className="tabs" role="tablist">
      {Object.entries(LANGUAGES).map(([code, name]) => (
        <button
          type="button"
          role="tab"
          key={code}
          aria-selected={locale === code}
          className={locale === code ? 'tab active' : 'tab'}
          onClick={() => onChange(code)}
        >
          {name}
        </button>
      ))}
    </div>
  )
}
