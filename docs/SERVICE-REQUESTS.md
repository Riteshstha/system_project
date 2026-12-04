# Internal service request inbox

Clients can open **Request Services**, select a category, enter a subject and message, and submit a request. The signed-in account is used as the sender; client IDs cannot be supplied by the form. Clients see only their own sent requests, status and latest support reply.

Administrators open **Service Requests** to view sender name, email, phone, account status, reference, category, message and time. They can filter by status and save a reply. The reply is editable (one current reply per request, not a threaded conversation). The New count reflects requests with NEW status, not per-admin read receipts. This is internal portal messaging; no external email or attachments are sent. Refresh the inbox to see new requests.

Messages are plain text, up to 5000 characters; subjects up to 120. Five requests per client per 15 minutes are permitted. Do not send passwords or payment credentials. Admin status/reply updates are audited without copying the message into the audit log. Requests retain their client association and restrict hard deletion of clients with requests; account deactivation is unaffected.

## Deployment

Back up PostgreSQL and verify the backup. Pull the patch, preserving local Compose settings and .env. Build both app and monitoring images so their generated Prisma clients match the additive schema. Run `docker compose run --rm --no-deps app npx prisma db push` without accepting data loss. Recreate app and monitoring with `docker compose up -d --no-deps app monitoring`. No new environment variables or email service required.

Smoke test: sign in as an ordinary client, submit a request, view it in admin, change status and save a reply, then verify the reply in the original client account. Verify a second client cannot see the request. Check existing monitoring and login still work.
