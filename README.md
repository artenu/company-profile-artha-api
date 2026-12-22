# Artha CMS

Manages the **Insights** articles of the Artha Company (PT. Artha Lintas Samudera) website
(`Company-Profile-Artha` repo). Started as a copy of the Armada CMS (a partner company's CMS);
the two share no server, database or accounts. One NestJS app (a monolith) serves:

| Path | What |
|---|---|
| `/` | Admin page (React, built from `admin/`) |
| `/api/...` | API: sign-in, articles, uploads, publish |
| `/uploads/...` | Cover images |

The website stays static: its build downloads the published articles from `GET /api/articles`
(`npm run news:pull` in the website repo). **Publish to website** in the admin asks GitHub Actions
to rebuild and deploy the website (`repository_dispatch`, type `cms-publish`).

```
Admin page ─► NestJS API ─► PostgreSQL                 GitHub Actions (website repo)
                  │  └─► uploads/ (cover images)   ┌─► news:pull from /api/articles
                  └── Publish ─────────────────────┘   build + prerender → FTPS to cPanel
```

Stack: NestJS 12 (ESM), PostgreSQL with Drizzle (`@nestjs/drizzle`), `@nestjs/authentication`
(cookie sessions stored in PostgreSQL), Zod validation, Vitest. Admin: React 19 + Vite.

## Folders

```
src/
  main.ts, app.module.ts, app.setup.ts   bootstrapping (app.setup.ts is shared with the e2e test)
  config/env.ts        environment variables, validated at startup
  db/                  schema.ts (tables) and database.ts (connection + migrations at startup)
  auth/                sign-in, sessions (PostgresSessionStore), the admin user type
  articles/            article.schema.ts (the article shape) + public and admin controllers
  uploads/             cover image upload
  cli/                 create-admin.ts, import-news.ts
drizzle/               SQL migrations (generated, committed, applied at startup)
admin/                 the admin page (own package.json); its build goes to admin/dist
  src/app/             router: every page is a lazy route (own chunk), as in the website repo
  src/pages/           Login, article list, article editor, not found
  src/features/articles/  the article list and editor pieces (components/, hooks/, lib/)
  src/components/      layout/ (top bar, logo) and ui/ (alerts, page header, pagination…)
  src/lib/             api.js (calls to the NestJS API), dates.js
seed/news/             the 7 articles that used to live in the website repo, for import-news
test/                  e2e test
```

The **article shape** (`src/articles/article.schema.ts`) is the contract with the website: it is
exactly what the website's `ArticleBody.jsx` renders. A new block type means changing three
places: that schema, `admin/src/features/articles/components/BlockEditor.jsx`, and the website's `ArticleBody.jsx`.

## Local development

Needs Node 22.12+ and Docker (or any PostgreSQL 13+; production on ARMADA-SRV is PostgreSQL 17).

```bash
# 1. Settings: copy .env.example to .env and set NODE_ENV=development, PORT=3001,
#    PUBLIC_URL=http://127.0.0.1:3001, DB_PASSWORD=<a password> and DATABASE_URL with it:
#    postgresql://artha_cms:<password>@127.0.0.1:5436/artha_cms
#    (127.0.0.1, not localhost: on this Windows machine "localhost" resolves to IPv6, which Docker doesn't answer)

# 2. Database (docker-compose.yml): PostgreSQL 13, on port 5436
#    so it doesn't clash with other PostgreSQL servers (the Armada CMS uses 5435).
#    It starts again with Docker Desktop. Never run `docker compose down -v`: it deletes the data.
docker compose up -d --wait

# 3. Install, build, create your admin, import the existing articles
npm install && npm --prefix admin install
npm run build
npm run create-admin -- you@artha.co.id "a long password"
npm run import-news

# 4. Run, API first: it listens on PORT (3001), or the next free port when another project
#    uses it, and writes that port to .dev-api-port. The admin page (hot reload, :5174 or the
#    next free port) reads that file to forward /api to the API, and restarts when it changes.
npm run start:dev
npm run admin:dev
```

Open the admin URL Vite prints (normally http://127.0.0.1:5174) and sign in. The API serves the
built admin page too, at the URL it logs (normally http://127.0.0.1:3001)
(`npm run admin:build`).

## Scripts

| Command | Purpose |
|---|---|
| `npm run start:dev` | API with reload |
| `npm run build` | Compile to `dist/` |
| `npm run start:prod` | Run `dist/main.js` |
| `npm run admin:dev` / `admin:build` | Admin page dev server / build to `admin/dist` |
| `npm test` | Unit tests + the session store contract tests (uses `DATABASE_URL`) |
| `npm run test:e2e` | Signs in through the real app and saves an article (uses `DATABASE_URL`, cleans up) |
| `npm run lint` | oxlint |
| `npm run db:generate -- --name=<change>` | After editing `src/db/schema.ts`: writes a migration to `drizzle/`. Read it, commit it |
| `npm run create-admin -- <email> "<password>"` | Create an admin, or set a new password (signs them out everywhere). Build first |
| `npm run import-news` | Import `seed/news` (skips slugs that exist). Build first |

## Rules the code enforces

- Every route needs a signed-in admin unless marked `@Public()`. Public: `GET /api/articles`,
  `GET /api/health`, `POST /api/auth/sign-in` (10 attempts per 15 minutes per IP).
- Sessions: `HttpOnly`, `Secure` cookie; expire after 2 hours idle or 1 day at most.
  Cross-site state-changing requests are refused (`enableCsrfProtection`).
- A **published** article's slug cannot change (its URL is live). Duplicate slugs: 409.
- **Take-down date** (optional, `expires_on`): from 00:00 WIB that day the article is no longer in
  `GET /api/articles`, so the next website build leaves it out. The website rebuilds every night
  at 00:05 WIB (its deploy.yml), so it leaves the live site that night without anyone clicking
  Publish. It stays in the CMS as **Expired**; clear the date or pick a later one to bring it
  back. The date must be after the publication date. Logic: `src/articles/expiry.ts`.
- Button links in articles must be paths of the website (`/contact`), never other sites.
- Uploads: JPG, PNG or WebP up to 10 MB, checked to really be images, turned upright, resized to
  at most 1600 px wide and saved as WebP (sharp) under random names. Older JPG/PNG covers keep working.
- Deleting an article or replacing a cover does not delete the image file: the live website
  keeps using it until the next Publish.

## Deploy (ARMADA-SRV)

Production runs on ARMADA-SRV beside the Armada CMS, with the same setup: immutable releases in
`D:\ARMADA_SYSTEM\ArthaCMS`, a private PM2, the shared nginx, local PostgreSQL 17, a backup before
every deploy and automatic rollback. The website `artha.co.id` stays on the cPanel host.
`deploy/windows/README.md` has the one-time setup and the commands.

| | |
|---|---|
| URL | `https://cms.artha.co.id` (DNS A record → ARMADA-SRV) |
| App / smoke-test port | `127.0.0.1:4310` / `4311` |
| PM2 app | `artha-cms` |
| Settings | `D:\ARMADA_SYSTEM\ArthaCMS\config\.env` (template: `deploy/windows/config.env.example`) |

CD is pull-based: a scheduled task on the server checks `main` every 2 minutes and deploys a
commit once its **Lint, build & test** check has passed. GitHub never connects to the server.

## Backups

Back up **both** the PostgreSQL database and the `uploads/` folder (`deploy/windows/backup.ps1`; every deploy also makes one). The covers
exist only there.
