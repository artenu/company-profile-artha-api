import { useEffect, useRef, useState } from 'react'
import { Link, NavLink, Outlet, useLoaderData, useLocation, useNavigate } from 'react-router'
import { api } from '@/lib/api'
import { articleListPath } from '@/features/articles/lib/listState'
import { BrandLogo } from './BrandLogo'

export function AppLayout() {
  const user = useLoaderData()
  const navigate = useNavigate()
  const { pathname } = useLocation()
  const [menuOpen, setMenuOpen] = useState(false)
  const headerRef = useRef(null)

  // "Articles" stays highlighted while an existing article is open; "New article" has its own link.
  const onArticles =
    pathname === '/' || (pathname.startsWith('/articles/') && pathname !== '/articles/new')

  // Close the phone menu after moving to another page, on Escape, and on a tap outside it.
  useEffect(() => setMenuOpen(false), [pathname])
  useEffect(() => {
    if (!menuOpen) return
    const onKey = (e) => e.key === 'Escape' && setMenuOpen(false)
    const onClick = (e) => !headerRef.current?.contains(e.target) && setMenuOpen(false)
    document.addEventListener('keydown', onKey)
    document.addEventListener('click', onClick)
    return () => {
      document.removeEventListener('keydown', onKey)
      document.removeEventListener('click', onClick)
    }
  }, [menuOpen])

  async function handleSignOut() {
    await api.signOut().catch(() => null)
    navigate('/login')
  }

  return (
    <>
      <header className="topbar" ref={headerRef}>
        <div className="topbar-inner">
          <Link to={articleListPath()} className="brand" title="All articles">
            <BrandLogo />
          </Link>

          <button
            type="button"
            className="menu-toggle"
            aria-expanded={menuOpen}
            aria-controls="main-menu"
            aria-label={menuOpen ? 'Close menu' : 'Open menu'}
            onClick={() => setMenuOpen((open) => !open)}
          >
            <span className="menu-icon" aria-hidden="true" />
          </button>

          <div id="main-menu" className={menuOpen ? 'menu open' : 'menu'}>
            <nav className="nav" aria-label="Main">
              <NavLink
                to={articleListPath()}
                className={onArticles ? 'nav-link active' : 'nav-link'}
                aria-current={onArticles ? 'page' : undefined}
              >
                Articles
              </NavLink>
              <NavLink to="/articles/new" className="nav-link">
                New article
              </NavLink>
            </nav>

            <div className="user">
              <span className="avatar" aria-hidden="true">
                {user.email[0].toUpperCase()}
              </span>
              <span className="user-email" title={user.email}>
                {user.email}
              </span>
              <button type="button" className="button small" onClick={handleSignOut}>
                Sign out
              </button>
            </div>
          </div>
        </div>
      </header>
      <main className="page">
        <Outlet />
      </main>
    </>
  )
}
