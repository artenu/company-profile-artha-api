// Edits an article body: the list of blocks the website's ArticleBody.jsx renders.
// A paragraph is a string; the other blocks are { heading }, { subheading }, { quote },
// { callout: { heading, text } }, { list: [{ lead, text }] } and { actions: [{ label, to }] }.
// Keep this in step with the API's article.schema.ts.

const BLOCK_TYPES = {
  paragraph: { label: 'Paragraph', create: () => '' },
  heading: { label: 'Heading', create: () => ({ heading: '' }) },
  subheading: { label: 'Subheading', create: () => ({ subheading: '' }) },
  quote: { label: 'Quote', create: () => ({ quote: '' }) },
  list: { label: 'Bullet list', create: () => ({ list: [{ lead: '', text: '' }] }) },
  callout: { label: 'Callout box', create: () => ({ callout: { heading: '', text: '' } }) },
  buttons: { label: 'Buttons', create: () => ({ actions: [{ label: '', to: '/about' }] }) },
}

function typeOf(block) {
  if (typeof block === 'string') return 'paragraph'
  if ('heading' in block) return 'heading'
  if ('subheading' in block) return 'subheading'
  if ('quote' in block) return 'quote'
  if ('callout' in block) return 'callout'
  if ('list' in block) return 'list'
  return 'buttons'
}

export function BlockEditor({ blocks, onChange }) {
  const replace = (index, block) => onChange(blocks.map((b, i) => (i === index ? block : b)))
  const remove = (index) => onChange(blocks.filter((_, i) => i !== index))
  const insert = (index, type) =>
    onChange([...blocks.slice(0, index), BLOCK_TYPES[type].create(), ...blocks.slice(index)])
  function move(index, step) {
    const target = index + step
    if (target < 0 || target >= blocks.length) return
    const next = [...blocks]
    ;[next[index], next[target]] = [next[target], next[index]]
    onChange(next)
  }

  return (
    <div className="blocks">
      <h3>Article body</h3>
      {blocks.length === 0 && (
        <p className="hint">
          No body yet: the website shows the excerpt with a “being prepared” note and keeps the page
          out of search engines until the body is written.
        </p>
      )}
      {blocks.map((block, index) => (
        <div key={index} className="block">
          <div className="block-bar">
            <span className="block-type">{BLOCK_TYPES[typeOf(block)].label}</span>
            <button
              type="button"
              className="icon"
              onClick={() => move(index, -1)}
              disabled={index === 0}
              aria-label="Move up"
            >
              ↑
            </button>
            <button
              type="button"
              className="icon"
              onClick={() => move(index, 1)}
              disabled={index === blocks.length - 1}
              aria-label="Move down"
            >
              ↓
            </button>
            <button
              type="button"
              className="icon danger"
              onClick={() => remove(index)}
              aria-label="Remove block"
            >
              ✕
            </button>
          </div>
          <BlockFields block={block} onChange={(value) => replace(index, value)} />
        </div>
      ))}
      <div className="add-block">
        <span className="muted">Add:</span>
        {Object.entries(BLOCK_TYPES).map(([type, { label }]) => (
          <button
            type="button"
            key={type}
            className="button small"
            onClick={() => insert(blocks.length, type)}
          >
            + {label}
          </button>
        ))}
      </div>
    </div>
  )
}

function BlockFields({ block, onChange }) {
  switch (typeOf(block)) {
    case 'paragraph':
      return (
        <textarea
          rows={4}
          value={block}
          onChange={(e) => onChange(e.target.value)}
          placeholder="Paragraph text. Wrap a foreign term in *asterisks* to show it in italics."
        />
      )
    case 'heading':
      return (
        <input
          className="heading-input"
          value={block.heading}
          onChange={(e) => onChange({ heading: e.target.value })}
          placeholder="Section heading"
        />
      )
    case 'subheading':
      return (
        <input
          value={block.subheading}
          onChange={(e) => onChange({ subheading: e.target.value })}
          placeholder="Subheading inside a section, e.g. “1. Commodities as a source of value”"
        />
      )
    case 'quote':
      return (
        <textarea
          rows={3}
          value={block.quote}
          onChange={(e) => onChange({ quote: e.target.value })}
          placeholder="A sentence shown large, in a highlighted box"
        />
      )
    case 'callout':
      return (
        <div className="rows">
          <input
            value={block.callout.heading}
            onChange={(e) => onChange({ callout: { ...block.callout, heading: e.target.value } })}
            placeholder="Callout heading, e.g. “Interested in working with us?”"
          />
          <textarea
            rows={3}
            value={block.callout.text}
            onChange={(e) => onChange({ callout: { ...block.callout, text: e.target.value } })}
            placeholder="Callout text. The website shows it in a dark box."
          />
        </div>
      )
    case 'list':
      return (
        <RowsEditor
          rows={block.list}
          fields={[
            {
              name: 'lead',
              placeholder: 'Bold start (optional), e.g. “Shipping Agency:”',
              size: 'narrow',
            },
            { name: 'text', placeholder: 'Rest of the point' },
          ]}
          addLabel="+ Point"
          onChange={(list) => onChange({ list })}
        />
      )
    default:
      return (
        <RowsEditor
          rows={block.actions}
          fields={[
            { name: 'label', placeholder: 'Button text' },
            { name: 'to', placeholder: 'Website path, e.g. /about or /careers', size: 'narrow' },
          ]}
          addLabel="+ Button"
          hint="The first button is filled, the others are outlined. Links go to pages of the website."
          onChange={(actions) => onChange({ actions })}
        />
      )
  }
}

// One row per bullet point or per button.
function RowsEditor({ rows, fields, addLabel, hint, onChange }) {
  const update = (index, name, value) =>
    onChange(rows.map((row, i) => (i === index ? { ...row, [name]: value } : row)))
  const blank = Object.fromEntries(fields.map(({ name }) => [name, name === 'to' ? '/' : '']))

  return (
    <div className="rows">
      {rows.map((row, index) => (
        <div key={index} className="row">
          {fields.map(({ name, placeholder, size }) => (
            <input
              key={name}
              className={size}
              value={row[name]}
              placeholder={placeholder}
              onChange={(e) => update(index, name, e.target.value)}
            />
          ))}
          <button
            type="button"
            className="icon danger"
            disabled={rows.length === 1}
            onClick={() => onChange(rows.filter((_, i) => i !== index))}
            aria-label="Remove row"
          >
            ✕
          </button>
        </div>
      ))}
      <button type="button" className="button small" onClick={() => onChange([...rows, blank])}>
        {addLabel}
      </button>
      {hint && <p className="hint">{hint}</p>}
    </div>
  )
}
