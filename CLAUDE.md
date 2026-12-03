# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Repository layout

Two independent npm projects (no workspace tooling at the root; run commands inside each folder):

- `darcrm/` — Next.js 16 / React 19 / Tailwind front: a real-estate agency CRM (`/crm`, staff) plus the public listing site (`/`, `/annonces`; no visitor accounts, `/connexion` is the staff login) in one app. UI text and routes are in French.
- `server/` — NestJS 11 API for the same app, served under `/api` (default port 4000).

## Commands

Front (`darcrm/`):
```bash
npm run dev          # http://localhost:3000
npm run build
npm run typecheck    # tsc --noEmit; there is no linter and no test suite
```

Server (`server/`):
```bash
cp .env.example .env                 # JWT_SECRET is required
npm run start:dev                    # http://localhost:4000/api
npm run typecheck
npm test                             # jest: test/*.spec.ts (e2e via supertest on the in-memory DB + DB contract)
npx jest test/app.e2e.spec.ts -t "<test name>"   # single test
MONGODB_TEST_URI=mongodb://localhost:27017 npm test   # also runs the DB contract against Mongo
npm run seed / npm run seed:reset    # seed the configured database (reset wipes it first)
npm run import:excel -- --dry-run    # parse ../location.xlsx + ../vente.xlsx, write import-report.txt, touch nothing
npm run import:excel                 # WIPES MONGODB_DB and imports the agency spreadsheets (needs ADMIN_EMAIL/ADMIN_PASSWORD)
                                     # real photos: one sub-folder per ref in ../2/bien dispo + ../transfer-01a231fa/bien louee (or --photos <dir>, repeatable),
                                     # uploaded to Cloudinary (newbridge/listings/<REF>/<n>) when CLOUDINARY_URL is set — incremental via server/.cloudinary-manifest.json, done before the DB wipe — else copied to ../darcrm/public/photos/<REF>/ (git-ignored; not deployed). Front resizes Cloudinary URLs with lib/photo-url.ts. Only refs WITH photos are imported (--all keeps the rest
                                     # with stand-in "photo d'illustration" images); folders named "… loué"/"… vendu" → status closed (CRM only); --drafts keeps them off the site
```
The spreadsheets are the agency's real data (owner names/phones): `*.xlsx` and `import-report*.txt` are git-ignored and must never be committed or copied into seed files. Import logic: `src/infrastructure/import/` (`agency-workbook.ts` reads each sheet layout, `listing-mapper.ts` turns a row into a draft `Listing`; tests in `test/listing-mapper.spec.ts`).
`npm run test:e2e` points at a `jest.e2e.config.js` that does not exist; use `npm test`.

Demo accounts (both mock front and seeded server), password `demo1234`: `admin@darcrm.tn` (admin), `sami@darcrm.tn` / `leila@darcrm.tn` (agents), `user@darcrm.tn` (public user).

## Architecture

Both projects use the same Clean/Hexagonal layering, dependencies pointing inward:

- `src/domain/` — pure business rules and types (listings, leads, matching score, commissions, templates). No framework imports.
- `src/application/` — use cases. Each takes a `Deps` object (all ports, defined in `application/ports.ts`) and a domain `Session`. **Authorisation (role checks, agent-only-sees-own-records scoping) lives here** (`application/guards.ts`), not in pages or controllers.
- `src/infrastructure/` — adapters implementing the ports, plus the composition root that builds `Deps`.

**`domain/` and `application/` are duplicated between front and server.** `domain/` is byte-identical (except front-only `domain/shared/tone.ts`); `application/` is nearly identical, with server-only `application/crm/records.ts`, `application/crm/reminders.ts`, `application/account/upsert-saved-search.ts`. When changing a business rule, change it in both copies. Import styles differ: front `application/` imports via the `@/` alias, server code uses relative paths only (no alias configured), so rewrite imports when copying a file across.

Public-facing code only ever receives the `PublicListing` projection, which structurally omits owner, commission, mandate, keys, private notes, and drafts/closed listings. Preserve that guarantee when adding fields.

### Front (`darcrm/`)

- Composition root: `src/infrastructure/container.ts` → `getDeps()`. `API_MODE=mock` (default) uses `infrastructure/mock/*` (in-memory store seeded from `mock/seed.ts`, reset on restart); `API_MODE=http` + `API_BASE_URL` uses `infrastructure/http/*` against the server. Nothing else knows which mode is active, so any new port needs both a Mock and an Http adapter.
- Data flow: pages are server components calling use cases with `getDeps()` and `readSession()`; mutations go through server actions in `src/app/actions/*`, wrapped in `run()` (`actions/run.ts`) which converts `ForbiddenError` / `NotFoundError` / `ApiError` into a `Result` for the form.
- CRM pages use `requireStaffPage` / `requireAdminPage` / `loadOrRedirect` from `src/app/(crm)/crm/_lib/guard.ts` (401 from the API → `/session-expiree`).
- Session: JSON in the httpOnly `darcrm_session` cookie (`infrastructure/session.ts`). In http mode it also carries the backend JWT, and the backend is the authority.
- HTTP contract the front expects: `docs/API_CONTRACT.md`; product/route plan: `docs/FRONTEND_PLAN.md`.

### Server (`server/`)

- `src/app.module.ts` is the Nest composition root: registers controllers, picks the `Database` (`DB_DRIVER=memory|mongo`), alert gateway (WhatsApp Cloud API if configured, else logging), and builds `Deps` via `infrastructure/composition.ts`. Global guards: throttler + `SessionGuard`; global `DomainExceptionFilter`.
- Persistence: repositories in `infrastructure/persistence/repositories/*` are written against a minimal document store (`persistence/database.ts`: `Collection` get/put/remove/all + counters). Memory and Mongo adapters both implement it and must satisfy `test/database.contract.spec.ts`. New collections must be added to `COLLECTIONS`.
- HTTP layer (`interface/http/`): controllers validate input with zod (`schemas.ts`, `zod.ts`), resolve the JWT into a domain `Session`, and call a use case. Error shape: `{ message, fields? }` with 400/401/403/404/422.
- `configure-app.ts` holds shared HTTP setup (global `api` prefix, 12 MB JSON body for data-URL photos, helmet, CORS) used by both `main.ts` and the e2e tests.
- Startup (`DatabaseLifecycle`) seeds an empty DB (demo data if `SEED_DEMO_DATA=true`) and creates `ADMIN_EMAIL`/`ADMIN_PASSWORD` admin if missing. `interface/scheduler/reminder-scheduler.ts` dispatches due reminders (disabled in tests via `REMINDERS_ENABLED=false`).
- Listing photos: the CRM sends new photos as data URLs; `infrastructure/media/PhotoStoringListingRepository` wraps the listing repository so every save uploads them through the `PhotoStorage` port (Cloudinary `newbridge/crm/<ref>/<photoId>` when `CLOUDINARY_URL` is set, else kept inline) and deletes photos dropped from a listing. It only ever deletes under `newbridge/crm/`: imported photos (`newbridge/listings/`) are shared across imports. Upload failure → `PhotoStorageError` → 502, nothing saved. `npm run photos:migrate` moves old inline photos out of Mongo.
- e2e tests set env vars before importing `AppModule` and override `ALERT_GATEWAY` and `PHOTO_STORAGE` to capture WhatsApp messages; login is rate-limited (20/min), so tests cache one token per account.
