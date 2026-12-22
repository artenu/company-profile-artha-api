/**
 * An error message. Several messages (e.g. the API's validation errors) become a list under
 * `title`; one is shown on its own.
 */
export function Alert({ messages, title = 'Please fix:', className = 'alert' }) {
  const list = [messages].flat().filter(Boolean)
  if (list.length === 0) return null
  if (list.length === 1) {
    return (
      <p className={className} role="alert">
        {list[0]}
      </p>
    )
  }
  return (
    <div className={className} role="alert">
      <strong>{title}</strong>
      <ul>
        {list.map((message) => (
          <li key={message}>{message}</li>
        ))}
      </ul>
    </div>
  )
}
