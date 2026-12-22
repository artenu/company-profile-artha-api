// Helpers for the Translate button (TranslateBox.jsx). DeepL counts the characters it translates;
// button links are not sent, so they do not count.

/** The characters one language's text uses of the DeepL quota. */
export function translatableCharacters(text) {
  const parts = [text.title, text.category, text.excerpt]
  for (const block of text.body) {
    if (typeof block === 'string') parts.push(block)
    else if ('heading' in block) parts.push(block.heading)
    else if ('subheading' in block) parts.push(block.subheading)
    else if ('quote' in block) parts.push(block.quote)
    else if ('callout' in block) parts.push(block.callout.heading, block.callout.text)
    else if ('list' in block) block.list.forEach((point) => parts.push(point.lead, point.text))
    else block.actions.forEach((action) => parts.push(action.label))
  }
  return parts.filter((part) => part.trim()).reduce((sum, part) => sum + part.length, 0)
}

/** True when nothing has been written in this language yet. */
export function isEmptyText(text) {
  return translatableCharacters(text) === 0 && text.body.length === 0
}

const numbers = new Intl.NumberFormat('en-US')
export const formatNumber = (value) => numbers.format(value)
