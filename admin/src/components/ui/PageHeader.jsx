/** A page's title row: an optional link above the title, text under it, and buttons on the right. */
export function PageHeader({ title, back, children, actions }) {
  return (
    <div className="page-head">
      <div>
        {back}
        <h1>{title}</h1>
        {children}
      </div>
      {actions && <div className="actions">{actions}</div>}
    </div>
  )
}
