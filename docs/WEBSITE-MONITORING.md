# Website monitoring update

This update adds automatic Docker label discovery, HTTP status/response time, TLS certificate status/expiry, container state/start time, and three 24-hour graphs (CPU, memory, container filesystem). It does not change Nginx, pricing, billing, login, orders or website change requests. Existing assigned websites are picked up automatically unless archived. Admins see container name/image; clients see their own website's metrics and container state/start time. No new frontend packages are required.

## Upgrade an existing Docker installation

Back up the database and copy the existing `.env` into the updated project. Keep the original Compose project name and database volume (use the same folder or `docker compose -p ORIGINAL_PROJECT_NAME` consistently). Never run `docker compose down -v` or reset the database. The following assumes the existing Compose DB is healthy and the same project/volume is selected.

```sh
docker compose up -d db
docker compose build app monitoring
docker compose run --rm --no-deps app npx prisma db push
docker compose up -d app monitoring
docker compose logs -f monitoring
```

The schema change adds a new table and index only. Inspect the `db push` output; do not use `--accept-data-loss` if it reports unexpected changes. For a fresh installation follow the original README bootstrap instructions as well. The worker starts even if the new table is not yet present and retries after an error. It needs Linux Docker Engine and the local `/var/run/docker.sock`; rootless Docker needs the correct socket mount and permissions. Docker CLI is not needed inside the worker.

## Label your existing portfolio container

In the portfolio website's own Compose file, add the following under its existing service (keep all existing configuration):

```yaml
services:
  portfolio:
    labels:
      monitoring.enabled: "true"
      monitoring.domain: "portfolio.example.com"
```

Use the real hostname, without `https://`, port, or path. Recreate that service using its actual service name:

```sh
docker compose up -d --force-recreate portfolio
docker ps -a --filter label=monitoring.domain=portfolio.example.com
```

Assign the matching URL in `/admin/websites`. No container name entry is needed. Wait for one collection cycle and use **Refresh monitoring**. The client can view the same charts in `/dashboard/website`. Only one labeled container per hostname is supported: duplicates are flagged rather than guessed. Nginx configuration is not parsed; this avoids ambiguous reverse proxy routes and cross-client metric attribution. Sites with no matching label still receive public HTTP/TLS checks. A stopped labeled container can still be discovered; live CPU/RAM are unavailable when stopped.

## Metrics and limits

- Sampling target: every minute, with up to four concurrent website checks. Large installations may need a longer interval or dedicated time-series storage. Storage is sampled every five minutes; the latest measurement is reused between successful size reads. Samples retained for 30 days, graphs show 24 hours. Missing values are not zero. After three minutes the UI marks current usage/availability as stale or unknown; historical metadata is last observed.
- CPU follows Docker stats convention (100% equals one logical core; may exceed 100%). RAM is usage minus inactive file cache, and Docker memory limit may reflect host capacity if no explicit limit is set. Storage graph measures container root filesystem including image layers; writable layer size is listed separately. Neither includes mounted volumes, host bind mounts, databases outside the container, logs outside the root filesystem or an inferred disk quota. This is not whole-site disk accounting for multi-container sites.
- HTTP checks use a direct GET to the assigned URL, public IPv4 only, default HTTP/HTTPS ports, no redirect following. 2xx/3xx means reachable, other responses or connection failure mean unhealthy. DNS resolution failures or blocked destinations mean unknown. This is a same-server observation, not an independent external uptime service. HTTPS SSL probe obtains the presented leaf certificate and reports validation and expiry (including expired certificates where obtainable). HTTP-only URLs show NOT_HTTPS; use an HTTPS URL to monitor SSL. A CDN's public certificate is what will be observed.
- Docker discovery and URL probing are independent. Only the assigned site's hostname and exact saved URL are used; URL changes clear old samples. No automatic website deployment or changes to Nginx are performed.

## Security

The public Next.js app has no Docker socket. The separate monitoring worker has Docker socket access, which is effectively host-administrator access even with a `:ro` mount; do not treat that mount as an API permission restriction. Run only trusted worker code and keep this service without exposed ports. For hardened production, use a dedicated allowlisting Docker API proxy or a host-side restricted collector and remove the raw socket mount. The worker requires database access but receives no application session secret or payment credentials through `env_file`. HTTP checks reject private/special-use IPv4 addresses, pin the public DNS result, refuse credentials/nonstandard ports, and do not follow redirects. Apply network egress controls for defense in depth. Admin assignment must remain trusted; client access is scoped by the original portal's client ownership query. A private or IPv6-only website will show unknown HTTP status by design.

## Verification checklist

```sh
node --test scripts/monitoring-network.test.cjs
npm run typecheck
npm run build
```

On the server, verify the worker connects, labeled website graphs populate, unrelated clients cannot see that website, stopping the portfolio marks container stopped, HTTPS certificate expiry agrees with the browser, and restarting/recreating the portfolio preserves domain discovery. Verify the old change request workflow and other existing features. Docker/DB integration and the Next.js build were not executed in the authoring environment (Docker unavailable and dependency installation unavailable). Do not treat the update as production-verified until these checks pass.

## Same-host Nginx checks (optional)

If public IP access from the host times out, set `MONITOR_LOCAL_DOMAINS=portfolio.example.com` in the system project's existing `.env` (comma-separated exact hostnames, no scheme). Only a uniquely Docker-label-matched website with an operator-allowlisted hostname uses the fixed `host.docker.internal` gateway. Nginx must listen on that gateway on the default HTTP/HTTPS port, and the firewall must permit the monitoring network. The original hostname is retained for HTTP Host, TLS SNI and certificate validation. No redirect or arbitrary private destination is allowed. Unlisted or unmatched sites retain public IPv4 checks. Local success does not prove public availability. Existing samples have no check scope; new samples record LOCAL or PUBLIC. Apply the nullable schema addition using `prisma db push` before restarting the worker and app.
