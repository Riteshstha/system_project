# Acme Web Studio — Sky Blue unified edition

One Next.js application serves the public website, admin portal and client portal. The approved sky-blue theme and CSS animation system are preserved. This is a source-code upgrade candidate, not a certified production release. See `VERIFICATION.md` before deployment.

## Local development (Node.js 22, npm, PostgreSQL 16)

1. Copy `.env.example` to `.env`. Use an existing local PostgreSQL database or create a new `system_website` database and dedicated login. Set `DATABASE_URL` to its connection string. Replace all secret/password placeholders with unique strong values. Use `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"` for session and cron secrets.
2. Install and initialize (for a **new empty database**):

```sh
npm ci
npm run db:generate
npm run db:push
npm run db:seed:local
npm run dev
```

3. Open `http://localhost:3000/` (public website), `/admin/login` (administrator), or `/login` (client). For the local seed command, sign in with `admin@acme.local` / `AcmeAdmin@12345`. These defaults are development-only. If that account already exists and you explicitly want to reset its password, run `npm run db:reset-admin:local` (existing sessions revoked). For deployment use `npm run db:seed` with unique credentials instead. Use Admin > Clients to create a client and securely share the unique initial password. Existing administrator passwords are not overwritten by seed.
4. Use `/api/health` and `/api/health/db` for liveness and database checks.

**Existing databases:** back up first. Review a schema diff in a staging copy before applying changes. The schema adds DNS requests, website URLs and subscription renewal amount/cycle. No migration history was included in the original ZIP; do not use `db push --accept-data-loss` on existing production data. Generate and review a migration for your own deployed schema.

## Docker / deployment

The included compose file starts PostgreSQL and a single application. Fill `.env`, including `POSTGRES_PASSWORD` (use a hex string to avoid URL escaping issues), `NEXT_PUBLIC_SITE_URL` and the Turnstile keys. Run:

```sh
docker compose up -d db
docker compose build app
docker compose run --rm app npx prisma db push
docker compose run --rm app node scripts/bootstrap.cjs
docker compose up -d app
```

The database commands above are for a fresh database only. The application listens on host loopback port 3000. Run Caddy on the host with the supplied Caddyfile and set `DOMAIN` to the real domain. Use HTTPS for deployed sign-in. For isolated HTTP smoke testing only, set `COOKIE_SECURE=false`; never use that setting on a public deployment. The separate port-3200 portal was intentionally removed to eliminate conflicting authentication and schemas. Update old bookmarks and proxy rules. Do not reuse the old deployment scripts or database dumps.

## Feature walkthrough

- Admin: create a client, change roles/status, edit service packages, view orders, send a quote, assign orders to existing matching clients, set website URLs, issue invoices, configure recurring service, process DNS requests and inspect audit history.
- Client: log in, change password, view own projects, accept quotes, view invoices, view website links, request DNS changes, see recurring services and cancel future renewals.
- Public: browse database-backed services, submit an order or quote request, and track basic order status. Pricing is indicative until confirmed by the agency.
- Billing: the administrator may record money actually received offline using a unique bank receipt reference. The invoice settlement transaction also advances the renewal period when appropriate. No money is collected by this manual action.

## Integrations

Resend and Cloudflare Turnstile require valid keys. Turnstile is required for public forms in production. Email delivery is best effort and requires a verified sender. eSewa and Khalti are disabled by default: do not enable before confirming the provider contracts, callbacks, amount checks and sandbox flows with your merchant account. Fonepay is deliberately disabled. DNS is a managed request workflow, not live provider API control. Hosting provisioning, domain registration, real uptime monitoring, automated gateway refunds and recurring card/wallet charging are not implemented. The website status reflects the agency's project status, not a live monitoring service.

For renewal processing, schedule a daily authenticated request to `/api/cron/renewals` using your server scheduler. The bearer credential is `CRON_SECRET`. No scheduler is automatically installed. Do not enable until billing rules have been validated in staging.

## Verification

```sh
npm run typecheck
npm run test:unit
npm run build
```

Run the integration suite only against a disposable database with `test` in its database name. Start a development server on port 3100 with the same test secret and database, enable `ENABLE_MOCK_PAYMENTS=true` only in that isolated test environment, and set `TEST_SERVER_URL=http://localhost:3100`. Run `npm test -- --maxWorkers=1 --minWorkers=1`. The legacy integration tests may need adaptation to the changed workflows. See `VERIFICATION.md` for the exact checks performed and remaining checks.

## Assign existing hosted websites
Back up the existing PostgreSQL database, copy the previous `.env` into this project, run `npm ci`, `npm run db:generate`, and `npm run db:push` (stop if prompted about data loss). Restart the app. Admin → Manage Websites → select the existing client by name and email → enter the actual hosted URL and save. The client sees it in My Websites. Change requests and administrator replies are stored in the database. Archive a website to hide it from the client. Assignment is metadata only: it does not transfer hosting, change DNS, create invoices, or confer access to the external host. Status and renewal dates are manually managed; live monitoring, screenshot generation, analytics and hosting-provider integrations are not included. No demo client or placeholder URL is seeded.

## Website monitoring

For automatic same-host Docker monitoring, SSL expiry and CPU/memory/storage charts in the admin and client portals, see [Website monitoring setup](docs/WEBSITE-MONITORING.md).
