import { isRouteErrorResponse, Link, useRouteError } from 'react-router'

// Shown when a page fails to load. The usual cause is a CMS update while the admin was open: the
// old page files are gone from the server, and reloading fetches the new ones.
export function RouteError() {
  const error = useRouteError()
  const message = isRouteErrorResponse(error)
    ? `${error.status} ${error.statusText}`
    : (error?.message ?? String(error))

  return (
    <main className="page">
      <div className="card empty">
        <h1>This page could not be loaded</h1>
        <p className="muted">
          The CMS may have been updated while it was open. Reload the page to get the new version.
        </p>
        <p className="muted small">{message}</p>
        <div className="actions">
          <button type="button" className="button primary" onClick={() => window.location.reload()}>
            Reload
          </button>
          <Link to="/" className="button" reloadDocument>
            All articles
          </Link>
        </div>
      </div>
    </main>
  )
}
