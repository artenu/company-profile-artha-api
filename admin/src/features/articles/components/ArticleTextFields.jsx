import { TEXT_LIMITS } from '../lib/articleDraft'
import { looksLikeWholeArticle } from '../lib/parseArticleText'
import { BlockEditor } from './BlockEditor'
import { CharCount } from './CharCount'
import { PasteArticleBox } from './PasteArticleBox'

/** One language's text: title, category, excerpt and body, plus the paste box. `translate`: the
 * TranslateBox shown above the fields. */
export function ArticleTextFields({ locale, text, notice, translate, onChange, onPasteArticle }) {
  return (
    <section className="card tab-panel">
      {translate}
      <PasteArticleBox onPaste={onPasteArticle} />
      {notice && (
        <p className="notice" role="status">
          {notice}
        </p>
      )}
      <label className="field">
        <span className="field-label">
          Title <CharCount value={text.title} max={TEXT_LIMITS.title} />
        </span>
        <input value={text.title} onChange={(e) => onChange('title', e.target.value)} />
      </label>
      <label className="field">
        <span className="field-label">
          Category <CharCount value={text.category} max={TEXT_LIMITS.category} />
        </span>
        <input
          value={text.category}
          onChange={(e) => onChange('category', e.target.value)}
          placeholder={locale === 'en' ? 'Industry Events' : 'Kegiatan Industri'}
        />
      </label>
      <label className="field">
        <span className="field-label">
          Excerpt (1–2 sentences: the card text and the article's opening paragraph)
          <CharCount value={text.excerpt} max={TEXT_LIMITS.excerpt} />
        </span>
        <textarea
          rows={3}
          value={text.excerpt}
          onChange={(e) => onChange('excerpt', e.target.value)}
          onPaste={(e) => {
            // A whole article pasted here is split up instead of landing in the excerpt.
            const pasted = e.clipboardData.getData('text/plain')
            if (!looksLikeWholeArticle(pasted)) return
            e.preventDefault()
            onPasteArticle(pasted)
          }}
        />
      </label>
      <BlockEditor blocks={text.body} onChange={(body) => onChange('body', body)} />
    </section>
  )
}
