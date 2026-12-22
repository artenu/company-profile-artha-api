import { createBrowserRouter, RouterProvider } from 'react-router'
import { routes } from './router'

export function createAppRouter() {
  return createBrowserRouter(routes)
}

export function App({ router }) {
  return <RouterProvider router={router} />
}
