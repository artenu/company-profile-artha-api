/** "120 / 200", red with "· 5 too many" past the limit. Counts like the server: after trimming. */
export function CharCount({ value = '', max }) {
  const length = value.trim().length
  const over = length > max
  return (
    <span className={over ? 'char-count over' : 'char-count'} aria-live={over ? 'polite' : 'off'}>
      {length} / {max}
      {over && ` · ${length - max} too many`}
    </span>
  )
}
