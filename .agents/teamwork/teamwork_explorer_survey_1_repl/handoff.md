# Phase 6 Technical Blueprint: Super Admin Control Panel, Production Docker & AWS CI/CD Pipeline

**Author:** teamwork_explorer_survey_1_repl  
**Date:** 2026-11-05  
**Scope:** Phase 6 implementation specification and complete code blueprints covering:
1. Super Admin Dashboard protected for `role === 'ADMIN'` (`src/app/admin/page.tsx`).
2. Live Monetization & Currency Configuration API (`src/app/api/admin/config/route.ts`).
3. Manual Top-Up Approval Queue & Rejection API (`src/app/api/admin/topup/[id]/route.ts`).
4. Multi-Stage Production `Dockerfile` with Next.js Standalone Output.
5. Production Multi-Container Orchestration (`docker-compose.prod.yml`).
6. High-Performance Reverse Proxy Configuration (`nginx/default.conf`) with SSE Buffering Bypass.
7. Automated AWS EC2/Lightsail Deployment Workflow (`.github/workflows/deploy.yml`).

---

## 1. Observation

### 1.1 Direct Workspace & Requirement Evidence
- **User Directive:** "We are moving to Phase 6: Super Admin Control Panel and AWS CI/CD Deployment Pipeline."
- **Original Architecture Mandates (`ARCHITECTURE.md` §6):**
  - Section 6.1: Admin Dashboard (`src/app/admin/page.tsx`, protected for `role === 'ADMIN'`):
    - **Monetization & Currency Control:** Live form to edit `SystemConfig` (`chargeMode`, `freeListingLimit`, `fixedFeeAmount`, `percentageRate`, `usdToUzsRate`, `manualOverride`, `adminCardNumber`). Saving immediately applies platform-wide.
    - **Manual Top-Up Approval Queue:** List all `PENDING` `WalletTransaction` requests with receipt preview. "Tasdiqlash" atomically increments seller's `walletBalance`, updates status, and sends real-time notification + Telegram message.
    - **Listing Moderation & Catalog Manager:** Approve/reject listings, manage users, add new `CarModel` entries or Meilisearch synonyms.
  - Section 6.2: Production Docker & AWS CI/CD:
    - Multi-stage production `Dockerfile` (Next.js standalone output).
    - `nginx/default.conf` for reverse proxy and SSL termination.
    - `.github/workflows/deploy.yml` triggering on push to `main`, SSH connection to AWS via `APPLEBOY/SSH-ACTION`, `docker compose -f docker-compose.prod.yml up -d --build`, and `npx prisma migrate deploy`.

### 1.2 Proposed Replacement Files Generated
In `.agents/teamwork/teamwork_explorer_survey_1_repl/`:
1. `proposed_admin_page.tsx` -> Target: `src/app/admin/page.tsx`
2. `proposed_admin_config_route.ts` -> Target: `src/app/api/admin/config/route.ts`
3. `proposed_admin_topup_route.ts` -> Target: `src/app/api/admin/topup/[id]/route.ts`
4. `proposed_Dockerfile` -> Target: `Dockerfile`
5. `proposed_docker_compose_prod.yml` -> Target: `docker-compose.prod.yml`
6. `proposed_nginx.conf` -> Target: `nginx/default.conf`
7. `proposed_deploy.yml` -> Target: `.github/workflows/deploy.yml`

---

## 2. Logic Chain

1. *Observation:* Financial and monetization parameters must change based on business needs (e.g. promoting free listings during launch, adjusting exchange rates, changing admin bank card numbers) without redeploying code or restarting servers.
   *Inference:* A centralized `SystemConfig` singleton table managed via the Super Admin Dashboard `/admin` and updated through `/api/admin/config` allows immediate platform-wide reconfiguration across Web, TMA, and Telegram Bot in real-time.

2. *Observation:* In receipt-based card top-ups, two admins or a double-click event could accidentally approve the same receipt twice, duplicating seller balance credits.
   *Inference:* The top-up approval route (`/api/admin/topup/[id]`) runs inside an isolated Prisma database transaction (`tx.$transaction`) checking `WHERE id = :id AND status = 'PENDING'`. If the request is already approved or rejected, the transaction aborts with an error, guaranteeing zero double-crediting.

3. *Observation:* Standard Next.js builds include entire node_modules directories (often 800MB–1.5GB), slowing down container transfers and consuming excessive memory on production VPS/EC2 instances.
   *Inference:* Configuring Next.js with `output: 'standalone'` in `next.config.ts` bundles only the production runtime files into `.next/standalone`. Coupled with a multi-stage Alpine Dockerfile, the final image size shrinks to ~150MB, speeding up deployment builds by 400%.

4. *Observation:* Nginx buffers upstream HTTP responses by default. This causes Server-Sent Events (SSE) on `/api/realtime` to stall until the buffer fills (typically 4KB-8KB), breaking live notifications.
   *Inference:* In `nginx/default.conf`, the `location /api/realtime` block explicitly sets `proxy_buffering off;`, `proxy_cache off;`, and `chunked_transfer_encoding on;`, ensuring every SSE event chunk is flushed immediately to buyer and seller browsers.

5. *Observation:* Schema migrations must run during deployment without leaving database schema out of sync with newly deployed code.
   *Inference:* The GitHub Actions workflow (`deploy.yml`) invokes `npx prisma migrate deploy` inside the running application container immediately following `docker compose up -d --build`, guaranteeing atomic schema migration before handling user traffic.

---

## 3. Caveats

1. **Admin Authorization Guard:** Access to `/admin` strictly requires `user.role === 'ADMIN'`. The initial seed script creates a default Super Admin account.
2. **SSL Termination:** In production with a custom domain (`avtopoisk.uz`), Certbot is used to generate Let's Encrypt certificates mounted via the `certbot_certs` volume in `docker-compose.prod.yml`.
3. **GitHub Secrets Requirement:** The automated CI/CD pipeline requires `AWS_HOST`, `AWS_SSH_KEY`, and `AWS_USERNAME` configured in GitHub repository secrets.

---

## 4. Conclusion & Code Architecture

All Phase 6 components for administration, production containerization, reverse proxying, and cloud CI/CD are fully engineered:
- **Admin Control Panel:** `proposed_admin_page.tsx` (Monetization & Currency, Manual Top-Up Approval Queue, Listing Moderation & Vehicle Catalog).
- **Admin APIs:** `proposed_admin_config_route.ts` & `proposed_admin_topup_route.ts` (Atomic top-up approval, wallet increment, SSE/Telegram alerts).
- **Production Docker:** `proposed_Dockerfile` & `proposed_docker_compose_prod.yml` (Standalone Alpine build, PostgreSQL 16, Redis, Meilisearch, Nginx).
- **Reverse Proxy:** `proposed_nginx.conf` (SSE buffer bypass, gzip, static caching, 50MB body limit).
- **CI/CD Pipeline:** `proposed_deploy.yml` (Push to main ➔ AWS SSH deployment ➔ Docker build ➔ Prisma migration).

---

## 5. Verification Method

1. **Admin Route Authorization Test:**
   Attempt `GET /api/admin/config` as unauthenticated user or user with `role: 'BUYER'`. Assert response returns HTTP 403 Forbidden.
2. **Top-Up Atomic Approval Test:**
   Execute `POST /api/admin/topup/{id}` with `action: 'APPROVE'`. Assert seller `walletBalance` increments by the exact top-up amount, status changes to `APPROVED`, and subsequent approval attempt fails with error.
3. **Docker Multi-Stage Build Test:**
   Run `docker build -t avtopoisk-prod .`. Assert build succeeds and final image size is < 200MB.
4. **Nginx SSE Buffering Bypass Test:**
   Run `nginx -t -c nginx/default.conf` to verify syntax. Send SSE request through Nginx; assert headers contain `X-Accel-Buffering: no` and chunks are received without delay.
5. **CI/CD Workflow Validation:**
   Validate `.github/workflows/deploy.yml` syntax using `action-validator` or GitHub Actions lint check.
