# Cloud Containers — private pilot

This adds a client purchase inquiry (existing Service Requests, category Cloud containers), admin assignment, console access suspension, 30-day manual renewal, access expiry and a real one-command-at-a-time Linux console. It is not an automated paid hosting product. No invoices, payment collection, recurring billing, automatic provisioning, live PTY, durable storage, public networking, utilization graphs or container lifecycle controls are implemented. Access expires in the portal; the instance itself remains running until the operator stops it. Commands already admitted can complete after access revocation. Do not sell publicly until the isolation, lifecycle, billing and abuse controls have been independently tested.

## Portal deployment

Apply patch after Service Requests. Back up the database; build app and monitoring, run Prisma db push without accepting data loss, then recreate app and monitoring (their generated Prisma clients must match the schema). Preserve the existing Ubuntu Compose port and labels. No changes to Compose are needed. New environment variables are read via the existing app env_file; leave them absent until the compute gateway is installed. With no gateway the console is disabled.

## Dedicated compute VM (not your current Acme/website/database server)

Use a separate disposable Linux VM with no access to the management host, private customer data, Docker socket of other workloads, internal networks or cloud metadata. Install Docker and gVisor (`runsc`) following the official installation documentation, verify runtime support and keep the VM patched. The gateway has Docker administrator access on this VM only. Ordinary Docker on the Acme host is NOT a supported fallback. Restrict ingress to the management server (prefer private tunnel), deny other inbound and outbound connectivity except required operator image pulls and gateway access. Keep the registry and token root-readable only. Provision each client a new unique instance; do not reuse keys or instances for different customers.

On the compute VM, prepare a trusted pinned Linux image containing `/bin/sh`, `/usr/bin/timeout`, and `/bin/sleep` (Ubuntu/Debian base typically includes these; verify). Kali is lab-only and requires the same checks. Pin an operator-approved digest; do not accept arbitrary image names from clients. Example provisioning (replace digest and key):

```bash
KEY=lab-ubuntu-001
IMAGE='ubuntu@sha256:REPLACE_WITH_VERIFIED_DIGEST'
docker run -d --name "$KEY" --label acme.cloud.lab=true --label "acme.cloud.key=$KEY" \
  --runtime=runsc --network=none --read-only --cap-drop=ALL --security-opt=no-new-privileges \
  --ipc=private --cgroupns=private --user 1000:1000 --workdir /workspace \
  --cpus=1 --memory=512m --memory-swap=512m --pids-limit=64 --shm-size=16m \
  --tmpfs /tmp:rw,nosuid,nodev,noexec,size=16m,uid=1000,gid=1000,mode=0700 \
  --tmpfs /workspace:rw,nosuid,nodev,noexec,size=128m,uid=1000,gid=1000,mode=0700 \
  --entrypoint /bin/sleep "$IMAGE" infinity
docker inspect --format '{{.Id}}' "$KEY"
```

Registry `/etc/acme-compute/instances.json` (root-owned mode 600, use actual full container ID):

```json
{"lab-ubuntu-001":{"id":"REPLACE_WITH_FULL_64_HEX_ID","cpuMillicores":1000,"memoryMiB":512,"workspaceMiB":128}}
```

Copy `compute/broker.py` to the separate VM, create a random token (`openssl rand -hex 32`), store it in a root-only systemd EnvironmentFile, and run the gateway as a supervised service using `python3 /opt/acme-compute/broker.py`. It binds only to 127.0.0.1:8765. Configure a dedicated HTTPS reverse proxy to this port, restrict access at the firewall to the management server, use a valid trusted certificate, disable request body logging and set request size limit 8 KiB and upstream timeout at least 15 seconds. Do not expose plain HTTP or bypass certificate verification. Set `CLOUD_BROKER_URL=https://your-private-compute-origin.example` (origin only) and `CLOUD_BROKER_TOKEN` in the management app `.env`, recreate app. Ensure NEXT_PUBLIC_SITE_URL matches the actual browser origin. No token is sent to browsers.

Admin creates a disabled assignment with the exact registry key and limits, verifies ownership and enables it. Client opens Cloud Containers and runs `pwd`, `whoami`, or `ls`. Commands execute in the container as UID 1000, not as host root, with a fresh shell, 8-second in-container timeout, gateway deadline and bounded output. Shell variables/cwd are not persistent. Tmpfs files persist only while the instance is running and are erased on stop. Background processes may survive a command; operator must stop/remove the sandbox on expiry or suspected abuse. The gateway intentionally refuses instances whose inspection does not match its strict policy. If the runtime reports different normalized fields, investigate rather than weaken checks.

## Verification checklist

- Run `cd compute && python3 -m unittest -v` for policy tests. Validate runtime with actual gVisor VM; unit tests use synthetic inspect data.
- Confirm client A cannot run commands using client B's assignment ID; deactivated, expired, disabled, logged-out users cannot execute. Check origin rejection and rate limiting.
- Confirm network is disabled, host paths and devices unavailable, CPU/memory/PID/tmpfs limits enforced, and no secrets in output or logs.
- Verify separate VM is disposable; inspect actual resource use and destroy instances at expiry. Test runaway commands, concurrent users, gateway outages and recovery.
- Full browser terminal, root/package install, persistent disk, lifecycle automation, paid plans, usage metering and hardened tenant isolation are future work; do not advertise them as available.

## Private package UI test
Set `CLOUD_DEMO_PLANS=true` in the portal `.env` and recreate the app to show clearly marked demo cards. Basic/Standard/Premium display mock 1/2/4 vCPU, 1/2/4 GB RAM and 2/5/10 GB disk. Actual lab limits are 250/500/1000 millicores, 256/512/1024 MiB RAM and 64/128/256 MiB tmpfs workspace. Enter the matching real limits when provisioning, in the compute registry and in admin assignment; no automatic provisioning or persistent storage is added. Tmpfs consumes RAM. Existing assignments are unchanged. Disable this flag outside private UI testing.

## Structured requests
Select Cloud containers in Request Services to choose OS, package and access duration. The admin inbox shows actual lab limits and can create a disabled assignment using a pre-provisioned instance key. Provision the instance and registry first, then enable console access in Cloud Containers. Existing requests without structured details remain readable. The schema adds nullable request fields and a unique optional assignment link; apply `npx prisma db push` after backup and build, before deployment. Demo specifications are illustrative only.
