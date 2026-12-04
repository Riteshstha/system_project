# One-click cloud provisioning — isolated lab pilot

This update is based on the allocation, interactive terminal and terminal-page patches. It adds **Approve & Provision** to Admin → Service Requests. An authenticated administrator approves a structured Ubuntu, Debian or Kali Linux request. The compute gateway independently chooses a local immutable operator-approved image and fixed package limits, starts a unique non-root gVisor container, validates it, and atomically records its full ID and limits. The portal creates the assignment, enables access and resolves the original request only after success. The client opens their dedicated terminal page from Cloud Containers. Each exchange still checks the client's session, account, ownership, access and expiry. The gateway still checks isolation and a managed instance's expiry.

## Mandatory deployment boundary

Run the gateway and Docker only on a **separate disposable compute VM** (see CLOUD-CONTAINERS.md). Do not enable auto-provisioning or multi-client interactive sessions on the production web/database host. The portal has no Docker socket for provisioning. Gateway token is server-side only; the existing private authenticated HTTPS `/command` endpoint is used. Never expose the gateway port publicly. `CLOUD_DEDICATED_COMPUTE=true` is an operator acknowledgement, not proof of isolation. Keep all feature flags off until that boundary is verified.

## One-time setup on the dedicated compute VM

1. Install supported Docker and gVisor, update them, configure the private TLS proxy and firewall as in CLOUD-CONTAINERS.md. Use a dedicated registry (root-owned directory 0700, file 0600, initially `{}` if genuinely empty). Do not overwrite any existing registry. Stop the gateway before operator registry changes; it is a single-writer design.
2. Prepare each approved base image once, as the operator. `compute/images/Dockerfile` adds a real UID/GID 1000 account if needed and a workspace home. Replace the example base reference with a verified immutable digest for each distro. Verify the image provenance, architecture, required utilities, and packages before enabling it. No client-supplied image names or automatic remote pulls.

   ```sh
   docker build -f compute/images/Dockerfile --build-arg BASE_IMAGE='ubuntu@sha256:REPLACE_WITH_APPROVED_DIGEST' -t acme-lab-ubuntu:pilot compute/images
   docker image inspect --format '{{.Id}}' acme-lab-ubuntu:pilot
   ```

   Repeat for Debian and Kali using their own approved pinned base references, then record the actual `sha256:...` **local image ID** from each inspection. If a distro is not configured, its request fails safely rather than selecting another OS.
3. Install `compute/broker.py`, `compute/terminal.py`, `compute/provision.py` together in the root-owned gateway service directory. Use the existing systemd service and token. Set the following in its root-only EnvironmentFile (example values only; adjust capacity to the dedicated VM and use the actual image IDs):

   ```env
   CLOUD_AUTO_PROVISION=true
   CLOUD_DEDICATED_COMPUTE=true
   CLOUD_IMAGE_UBUNTU=sha256:REPLACE_WITH_LOCAL_IMAGE_ID
   CLOUD_IMAGE_DEBIAN=sha256:REPLACE_WITH_LOCAL_IMAGE_ID
   CLOUD_IMAGE_KALI=sha256:REPLACE_WITH_LOCAL_IMAGE_ID
   CLOUD_MAX_INSTANCES=3
   CLOUD_MAX_CPU_MILLICORES=2500
   CLOUD_MAX_MEMORY_MIB=3072
   ```

   Keep the token and registry path unchanged. The allocation budget counts all non-retired registry entries including manual labs. It is a conservative configured reservation budget, not a measurement of current VM utilization. Reserve capacity for the OS and gateway. Restart the gateway. The existing TLS proxy must permit up to 45 seconds for this bounded provisioning operation; configure its upstream read timeout to 50 seconds on the **private** compute endpoint. Keep 8 KiB request limit and request logging disabled. Do not change public sites.
4. On the portal, keep the existing secure broker URL/token and exact HTTPS `CLOUD_CLIENT_ORIGIN` (no trailing slash). Set `CLOUD_AUTO_PROVISION=true` only after the isolated gateway is ready. Rebuild and recreate the app. Existing single-instance pilot config can be removed if not needed. No schema migration. If reconstructing from the original ZIP rather than applying the latest patch to your current Git repository, install the pinned xterm dependencies with `npm install --save-exact @xterm/xterm@5.5.0 @xterm/addon-fit@0.10.0` first, then commit the resulting package manifests.

## Daily workflow (after setup)

Client → Request Services → Cloud containers → select OS, package, duration → submit. Admin → Service Requests → Approve & Provision. No instance keys, manual Docker commands, registry edits, or per-client environment changes. Client → Cloud Containers → Open terminal → Connect. Bash shows the actual account and unique hostname (e.g. `ubuntu@ubuntu-abc123...:~$` or `lab@kali-abc123...:~$`), not a fake root prompt. Long deterministic names prevent collisions in ordinary operation. The underlying filesystem remains visible, read-only except the tmpfs workspace and /tmp. No root, sudo, internet, arbitrary package installation, desktop or durable storage.

## Tests and limitations

- Run `cd compute && python3 -m unittest -v`, `npx prisma generate`, `npm run typecheck` and `npm run build` (Node dependencies required). Test on the real dedicated VM: approve once, retry same request, attempt concurrent approval, exhaust resource budget, check wrong-client URLs, disabled and expired assignments, terminal disconnect, lease timeout and gateway restart. Check that an expired managed container is removed. No database migration is needed.
- This is a synchronous pilot using the existing serial HTTP gateway and HTTPS polling, not a WebSocket implementation. An approval can briefly delay existing sessions. It is not ready for public or production multi-tenant use. PTY sessions still have a five-minute limit and a 12-second lease; actual latency is not benchmarked.
- A stable request-derived key and database uniqueness prevent duplicate successful allocations; if a response/database commit is lost, retry the same still-pending request to adopt the already registered live container. Failed post-create validation attempts cleanup. A crash or timeout during Docker creation before registry commit can leave an orphan requiring operator reconciliation. Do not delete containers solely by name; inspect full ID and labels. There is no durable job queue, continuous reconciliation worker, or exactly-once guarantee across Docker and PostgreSQL.
- The gateway checks expiry on every exchange and attempts removal of expired managed instances periodically while running; it retries removal errors. Portal renewal is disabled for managed instances until a coordinated renewal API exists. Suspending access rejects later portal exchanges but is not a guarantee that all processes stop immediately. For revocation, stop/destroy the sandbox on the compute VM; workspace is lost. If a gateway is down, expiry cleanup will resume only when it returns.
- The real Docker image build and live provisioning/browser tests must be completed before using this pilot. All resource limits, image IDs and network restrictions must be verified on the actual runtime. Never market mock/demo package specifications as real resources.

## Disable / roll back

Set `CLOUD_AUTO_PROVISION=false` in portal and broker environments and recreate/restart respectively. Existing managed instances are no longer admitted by the gateway; disable their portal assignments and stop/remove them on the compute VM as appropriate. Do not delete the registry or reuse a managed key for another customer. Keep a backup of the registry and application database before deployment. For source rollback, revert the update commit; independently reconcile containers and database assignments before returning to an older gateway, which will not recognize managed-instance expiry metadata.
