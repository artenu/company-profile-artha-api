/** A small spinning ring inside a button or next to a message; screen readers skip it (the
 * text beside it says what is happening). */
export function Spinner() {
  return <span className="spinner" aria-hidden="true" />
}
