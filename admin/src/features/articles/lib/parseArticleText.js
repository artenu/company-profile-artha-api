// Turns a whole article pasted as plain text (from Word, Google Docs, WhatsApp, an email…) into
// the article's fields: its title, its excerpt and the body blocks of BlockEditor.jsx.
//
// What is recognised:
// - the first line: the title (when the title field is empty or holds the same text)
// - the first real paragraph: the excerpt (when the excerpt field is empty or holds the same text)
// - "* point", "- point", "• point", "1. point": bullet points; "Lead: rest" puts "Lead:" in bold
// - "[Button] | [Other button]": a row of buttons, linked to the matching page of the website
// - "# Heading", or a short line without a full stop at the end: a heading
// - every other line: a paragraph

const EXCERPT_MAX = 600 // article.schema.ts
const HEADING_MAX = 120

const BULLET = /^(?:[*\-•●▪◦–]|\d{1,2}[.)])\s+(.+)$/
const MARKDOWN_HEADING = /^#{1,6}\s+(.+)$/
const BUTTONS = /^\[[^\]]+\](?:\s*[|·,/]?\s*\[[^\]]+\])*$/

// The page a button most likely means, from words in its label (English and Indonesian).
const BUTTON_LINKS = [
  [/career|karier|karir|job|lowongan/i, '/careers'],
  [/insight|news|berita|artikel|article/i, '/insight'],
  [/subsidiar|anak perusahaan|business|bisnis|unit usaha|company|perusahaan/i, '/subsidiaries'],
  [/structure|struktur|holding/i, '/corporate-structure'],
  [/milestone|history|sejarah|perjalanan/i, '/milestone'],
  [/about|tentang|profil|contact|hubungi|kontak/i, '/about'],
]

const same = (a, b) => a.trim().toLowerCase() === b.trim().toLowerCase()

function linkFor(label, taken) {
  const match = BUTTON_LINKS.find(([words, to]) => words.test(label) && !taken.has(to))
  if (match) return match[1]
  // Two buttons may not lead to the same page (the website uses the link as the button's key).
  return ['/about', '/subsidiaries', '/'].find((to) => !taken.has(to)) ?? '/'
}

function toButtons(line) {
  const taken = new Set()
  return [...line.matchAll(/\[([^\]]+)\]/g)].map(([, label]) => {
    const to = linkFor(label, taken)
    taken.add(to)
    return { label: label.trim(), to }
  })
}

// "Trusted Shipping Agency: Delivering fast…" → bold "Trusted Shipping Agency:" + the rest.
function toPoint(text) {
  const plain = text.replace(/\*\*(.+?)\*\*/g, '$1')
  const colon = plain.indexOf(':')
  if (colon > 0 && colon <= 80 && plain.slice(colon + 1).trim()) {
    return { lead: plain.slice(0, colon + 1).trim(), text: plain.slice(colon + 1).trim() }
  }
  return { lead: '', text: plain.trim() }
}

const looksLikeHeading = (line) => line.length <= HEADING_MAX && !/[.,;:!"”'’)]$/.test(line)

export function parseArticleText(raw, current = { title: '', excerpt: '' }) {
  const chunks = raw
    .replace(/\r\n?/g, '\n')
    .replace(/[   ]/g, ' ')
    .split(/\n\s*\n/)
    .map((chunk) =>
      chunk
        .split('\n')
        .map((line) => line.replace(/\s+/g, ' ').trim())
        .filter(Boolean),
    )
    .filter((lines) => lines.length > 0)

  const result = { title: null, excerpt: null, body: [] }
  const body = result.body
  const addPoint = (point) => {
    const last = body[body.length - 1]
    // Points split by blank lines still belong to one list.
    if (last && typeof last === 'object' && 'list' in last) last.list.push(point)
    else body.push({ list: [point] })
  }

  chunks.forEach((lines, chunkIndex) => {
    lines.forEach((line, lineIndex) => {
      const atStart = chunkIndex === 0 && lineIndex === 0
      if (atStart && !BULLET.test(line) && !BUTTONS.test(line) && line.length <= 200) {
        const title = line.replace(MARKDOWN_HEADING, '$1')
        if (!current.title.trim()) {
          result.title = title
          return
        }
        if (same(current.title, title)) return
      }

      if (BUTTONS.test(line)) return body.push({ actions: toButtons(line) })
      const bullet = line.match(BULLET)
      if (bullet) return addPoint(toPoint(bullet[1]))
      const heading = line.match(MARKDOWN_HEADING)
      if (heading) return body.push({ heading: heading[1] })
      // The lines under the title (e.g. "Breakbulk Asia 2026 | 19 November 2026") stay text.
      if (chunkIndex > 0 && looksLikeHeading(line)) return body.push({ heading: line })
      body.push(line)
    })
  })

  // The first real paragraph becomes the excerpt, which the website shows as the article's
  // opening paragraph: it leaves the body so it is not shown twice.
  const first = body.findIndex((block) => typeof block === 'string' && /[.!?]$/.test(block))
  if (first !== -1 && body[first].length <= EXCERPT_MAX) {
    if (!current.excerpt.trim()) {
      result.excerpt = body[first]
      body.splice(first, 1)
    } else if (same(current.excerpt, body[first])) {
      body.splice(first, 1)
    }
  }

  return result
}

/** True for text that is clearly a whole article rather than a sentence or two. */
export function looksLikeWholeArticle(text) {
  const paragraphs = text.split(/\n\s*\n/).filter((part) => part.trim())
  return paragraphs.length >= 3 || (text.length > EXCERPT_MAX && text.includes('\n'))
}
