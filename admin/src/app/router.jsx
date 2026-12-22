import { redirect } from 'react-router'
import { AppLayout } from '@/components/layout'
import { PageLoading, RouteError } from '@/components/ui'
import { api } from '@/lib/api'

// Every page is code-split, like the website's router: its chunk loads when the route is first
// visited, so the sign-in page doesn't download the article editor. `name` is the named export.
function lazyPage(load, name) {
  return {
    lazy: async () => {
      const module = await load()
      return { Component: module[name] }
    },
  }
}

// Every page except Login needs a signed-in admin; the signed-in user is the layout's loader data.
async function requireUser() {
  try {
    return await api.me()
  } catch {
    throw redirect('/login')
  }
}

export const routes = [
  {
    path: '/login',
    ...lazyPage(() => import('@/pages/LoginPage'), 'LoginPage'),
    HydrateFallback: PageLoading,
    ErrorBoundary: RouteError,
  },
  {
    path: '/',
    id: 'app',
    loader: requireUser,
    // Not again when only the query string changes (the article list's search and filters).
    shouldRevalidate: ({ currentUrl, nextUrl, defaultShouldRevalidate }) =>
      currentUrl.pathname === nextUrl.pathname ? false : defaultShouldRevalidate,
    Component: AppLayout,
    HydrateFallback: PageLoading,
    ErrorBoundary: RouteError,
    children: [
      { index: true, ...lazyPage(() => import('@/pages/ArticleListPage'), 'ArticleListPage') },
      {
        path: 'articles/new',
        ...lazyPage(() => import('@/pages/ArticleEditPage'), 'ArticleEditPage'),
      },
      {
        path: 'articles/:id',
        ...lazyPage(() => import('@/pages/ArticleEditPage'), 'ArticleEditPage'),
      },
      { path: '*', ...lazyPage(() => import('@/pages/NotFoundPage'), 'NotFoundPage') },
    ],
  },
]
