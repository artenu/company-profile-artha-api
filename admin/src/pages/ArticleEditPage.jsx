import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { Alert, PageHeader, Spinner } from '@/components/ui'
import { ArticleSettings } from '@/features/articles/components/ArticleSettings'
import { ArticleTextFields } from '@/features/articles/components/ArticleTextFields'
import { LanguageTabs } from '@/features/articles/components/LanguageTabs'
import { TranslateBox } from '@/features/articles/components/TranslateBox'
import { useTranslationUsage } from '@/features/articles/hooks/useTranslationUsage'
import { useUnsavedChangesPrompt } from '@/features/articles/hooks/useUnsavedChangesPrompt'
import { LANGUAGES, emptyArticle, toSlug } from '@/features/articles/lib/articleDraft'
import { articleListPath } from '@/features/articles/lib/listState'
import { parseArticleText } from '@/features/articles/lib/parseArticleText'
import { api } from '@/lib/api'

export function ArticleEditPage() {
  const { id } = useParams()
  const navigate = useNavigate()
  const [article, setArticle] = useState(id ? null : emptyArticle)
  const [saved, setSaved] = useState(id ? null : JSON.stringify(emptyArticle()))
  const [locale, setLocale] = useState('en')
  const [errors, setErrors] = useState([])
  const [saving, setSaving] = useState(false)
  const [slugTouched, setSlugTouched] = useState(Boolean(id))
  // A published article keeps its slug: its URL is live (the API refuses a change too).
  const [slugLocked, setSlugLocked] = useState(false)
  // What the last paste filled in, shown in that language's tab: { locale, message }.
  const [pasteNotice, setPasteNotice] = useState(null)
  const [translationUsage, refreshTranslationUsage] = useTranslationUsage()

  useEffect(() => {
    if (!id) return
    api.getArticle(id).then(
      (loaded) => {
        setArticle(loaded)
        setSaved(JSON.stringify(loaded))
        setSlugLocked(loaded.status === 'published')
      },
      (e) => setErrors(e.messages ?? [e.message]),
    )
  }, [id])

  const dirty = article !== null && JSON.stringify(article) !== saved
  const leaving = useUnsavedChangesPrompt(dirty)

  if (!article) {
    return errors.length > 0 ? <Alert messages={errors} /> : <p className="muted">Loading…</p>
  }

  const set = (field, value) => setArticle((a) => ({ ...a, [field]: value }))

  // Changes the current language's text. A new article's slug follows its English title until
  // the slug is edited by hand.
  function setTexts(changes) {
    setArticle((a) => {
      const next = { ...a, [locale]: { ...a[locale], ...changes } }
      if (locale === 'en' && changes.title !== undefined && !slugTouched) {
        next.slug = toSlug(changes.title)
      }
      return next
    })
  }

  // Splits a whole pasted article into title, excerpt and body blocks (parseArticleText.js).
  // A paste replaces the tab's title and excerpt too: they may still hold the other language's
  // text (e.g. an imported article whose English copy is the Indonesian one).
  function fillFromText(raw) {
    const current = article[locale]
    const parsed = parseArticleText(raw)
    const filled = [parsed.title && 'title', parsed.excerpt && 'excerpt'].filter(Boolean)
    if (parsed.body.length > 0) filled.push(`${parsed.body.length} body blocks`)
    if (filled.length === 0) return
    const replaced = [
      parsed.title && current.title.trim() && current.title.trim() !== parsed.title && 'title',
      parsed.excerpt &&
        current.excerpt.trim() &&
        current.excerpt.trim() !== parsed.excerpt &&
        'excerpt',
      parsed.body.length > 0 && current.body.length > 0 && 'body',
    ].filter(Boolean)
    if (
      replaced.length > 0 &&
      !confirm(`Replace the current ${replaced.join(', ')} with the pasted text?`)
    ) {
      return
    }
    const changes = {}
    if (parsed.title) changes.title = parsed.title
    if (parsed.excerpt) changes.excerpt = parsed.excerpt
    if (parsed.body.length > 0) changes.body = parsed.body
    setTexts(changes)
    setPasteNotice({
      locale,
      message: `Filled in from the pasted text: ${filled.join(', ')}. Check the result, and where the buttons link to, before saving.`,
    })
  }

  async function handleSubmit(event) {
    event.preventDefault()
    setSaving(true)
    setErrors([])
    try {
      if (id) await api.updateArticle(id, article)
      else await api.createArticle(article)
      leaving.current = true
      navigate(articleListPath(), {
        state: { notice: 'Saved. Click "Publish to website" when you want it on the site.' },
      })
    } catch (e) {
      setErrors(e.messages ?? [e.message])
      window.scrollTo({ top: 0, behavior: 'smooth' })
    } finally {
      setSaving(false)
    }
  }

  return (
    <form onSubmit={handleSubmit} noValidate>
      <PageHeader
        title={id ? 'Edit article' : 'New article'}
        back={
          <Link to={articleListPath()} className="back">
            ← All articles
          </Link>
        }
        actions={
          <button className="button primary" disabled={saving || !dirty}>
            {saving && <Spinner />}
            {saving ? 'Saving…' : 'Save'}
          </button>
        }
      />

      <Alert messages={errors} />

      <ArticleSettings
        article={article}
        slugLocked={slugLocked}
        onChange={set}
        onSlugChange={(slug) => {
          setSlugTouched(true)
          set('slug', slug)
        }}
      />

      <LanguageTabs locale={locale} onChange={setLocale} />
      <ArticleTextFields
        key={locale}
        locale={locale}
        text={article[locale]}
        notice={pasteNotice?.locale === locale ? pasteNotice.message : null}
        translate={
          <TranslateBox
            locale={locale}
            source={article[locale === 'en' ? 'id' : 'en']}
            target={article[locale]}
            usage={translationUsage}
            onUsageChange={refreshTranslationUsage}
            onTranslated={(translated) => {
              setTexts(translated)
              setPasteNotice({
                locale,
                message: `Translated by DeepL. Read the ${LANGUAGES[locale]} text through, and check the buttons, before saving.`,
              })
            }}
          />
        }
        onChange={(field, value) => setTexts({ [field]: value })}
        onPasteArticle={fillFromText}
      />
    </form>
  )
}
