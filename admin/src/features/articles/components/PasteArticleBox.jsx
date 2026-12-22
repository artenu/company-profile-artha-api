/** A folded box to paste a whole article into; `onPaste` gets the plain text. */
export function PasteArticleBox({ onPaste }) {
  return (
    <details className="paste-article">
      <summary>Paste a whole article</summary>
      <p className="hint">
        Paste the full text (from Word, Google Docs, an email…). It is split into the title (first
        line), the excerpt (first paragraph) and the body: headings, paragraphs, bullet points
        (lines starting with * or -) and buttons ([Contact us] | [Our services]).
      </p>
      <textarea
        rows={4}
        placeholder="Paste the article here"
        onPaste={(e) => {
          e.preventDefault()
          onPaste(e.clipboardData.getData('text/plain'))
          e.currentTarget.closest('details').open = false
        }}
      />
    </details>
  )
}
