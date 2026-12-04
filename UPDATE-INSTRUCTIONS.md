# Client order update
Extract into a fresh folder. Copy your existing .env from your working project into this folder (including the actual Docker mapped database port and session secret). Do not delete or recreate your database. Stop the old Next.js server. Run npm ci, npm run db:generate, npm run dev -- --port 3002. No schema changes from the pricing/order fix release. If the database was never initialized, run npm run db:push and npm run db:seed:local first. Existing admin credentials are unchanged. Test /dashboard/orders/new, submit a valid order, confirm it appears in /dashboard/orders and /admin/orders, and test /order separately. This release has not been runtime tested here.

## Website monitoring update

This release **does** add a database table. Follow `docs/WEBSITE-MONITORING.md` for the monitoring upgrade, preserving the existing database and `.env`. The earlier no-schema-change statement above applies only to the previous client-order update.
