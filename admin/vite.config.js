import { readFileSync } from 'node:fs'
import { fileURLToPath, URL } from 'node:url'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// In development the admin runs on :5174 (or the next free port) and forwards API calls and images
// to the NestJS app, so the browser sees one origin (the session cookie and the CSRF check need
// that). The API picks a free port from PORT (src/main.ts) and writes it to ../.dev-api-port; start
// the API first. When the API moves to another port, this dev server restarts to follow it.
// In production the NestJS app serves the built files itself.
const PORT_FILE = fileURLToPath(new URL('../.dev-api-port', import.meta.url))

function apiPort() {
  try {
    return Number(readFileSync(PORT_FILE, 'utf8').trim()) || 3001
  } catch {
    return 3001 // the API has not started yet: its default PORT in .env
  }
}

const API = `http://127.0.0.1:${apiPort()}`

/** Restarts the dev server when the API writes a different port. */
function followApiPort() {
  return {
    name: 'follow-api-port',
    configureServer(server) {
      server.config.logger.info(`  API proxy → ${API}`)
      server.watcher.add(PORT_FILE)
      server.watcher.on('all', (_event, file) => {
        if (file === PORT_FILE && `http://127.0.0.1:${apiPort()}` !== API) server.restart()
      })
    },
  }
}

export default defineConfig({
  plugins: [react(), followApiPort()],
  // `@/…` is admin/src, as in the website repo.
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
  // React and the router get a chunk of their own: they rarely change, so browsers keep them
  // cached across CMS updates. Each page is a chunk too (lazy routes in src/app/router.jsx).
  build: {
    rolldownOptions: {
      output: {
        codeSplitting: {
          groups: [
            {
              name: 'vendor',
              test: /[\\/]node_modules[\\/](react|react-dom|react-router|scheduler|cookie|set-cookie-parser)[\\/]/,
            },
          ],
        },
      },
    },
  },
  server: {
    // 127.0.0.1, not localhost: then Vite sees a port taken on IPv4 and moves to the next free one.
    host: '127.0.0.1',
    port: 5174,
    proxy: { '/api': API, '/uploads': API },
  },
})
