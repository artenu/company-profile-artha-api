import { useState } from 'react'
import { Alert, Spinner } from '@/components/ui'
import { api } from '@/lib/api'
import { LANGUAGES } from '../lib/articleDraft'
import { formatNumber, isEmptyText, translatableCharacters } from '../lib/translation'

// Above the fields of one language: fills them with a DeepL translation of the other language,
// and shows how much of the DeepL quota is used. Nothing is saved until "Save". When the quota
// is used up the button only shows a message; the article can still be written by hand.
// `locale`: the language of this tab (the target); `source`: the other language's text;
// `usage`: useTranslationUsage(), `onUsageChange`: reads it again.
export function TranslateBox({ locale, source, target, usage, onUsageChange, onTranslated }) {
  const [translating, setTranslating] = useState(false)
  const [error, setError] = useState('')

  // No DEEPL_API_KEY on the server: no button at all.
  if (usage && !usage.configured) return null

  const from = locale === 'en' ? 'id' : 'en'
  const characters = translatableCharacters(source)
  const remaining = usage?.configured ? usage.limit - usage.used : null
  const overQuota = remaining !== null && characters > remaining

  async function handleClick() {
    if (
      !isEmptyText(target) &&
      !confirm(
        `Replace the ${LANGUAGES[locale]} text with a translation of the ${LANGUAGES[from]} text?`,
      )
    ) {
      return
    }
    setTranslating(true)
    setError('')
    try {
      onTranslated(await api.translate(from, source))
    } catch (e) {
      setError(e.message)
    } finally {
      setTranslating(false)
      onUsageChange()
    }
  }

  return (
    <div className="translate-box">
      <div className="translate-row">
        <button
          type="button"
          className="button small"
          onClick={handleClick}
          disabled={translating || characters === 0}
        >
          {translating && <Spinner />}
          {translating ? 'Translating…' : `Translate from ${LANGUAGES[from]}`}
        </button>
        <span className="hint">
          {characters === 0
            ? `Write the ${LANGUAGES[from]} text first.`
            : `Uses about ${formatNumber(characters)} characters of the DeepL quota. Check the result before saving.`}
        </span>
      </div>
      {usage?.configured && (
        <p className={overQuota ? 'hint warning' : 'hint'}>
          DeepL quota: {formatNumber(usage.used)} of {formatNumber(usage.limit)} characters used (
          {formatNumber(Math.max(remaining, 0))} left).
          {overQuota && ' Not enough left for this text: fill it in by hand.'}
        </p>
      )}
      <Alert messages={error} className="alert small" />
    </div>
  )
}
