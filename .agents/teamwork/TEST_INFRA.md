# E2E Test Infra: AvtoPoisk Marketplace

## Test Philosophy
- Opaque-box, requirement-driven testing derived strictly from `ORIGINAL_REQUEST.md` and user-facing specifications, completely independent of implementation internals.
- Verification Mechanism: Uses standard test runners (Vitest / Node test runner / Bash execution harness), API HTTP requests, and headless client assertions.
- Methodology: Category-Partition + Boundary Value Analysis (BVA) + Pairwise Combinatorial Testing + Real-World Workload Testing.

---

## Feature Inventory & Test Coverage Mapping
| # | Feature | Requirement | Tier 1 (Coverage) | Tier 2 (Boundaries) | Tier 3 (Combinations) | Tier 4 (Workloads) |
|---|---------|-------------|:-----------------:|:-------------------:|:---------------------:|:------------------:|
| 1 | Next.js 15 App Router & Layout | R1 | 5 tests | 5 tests | ✓ | ✓ |
| 2 | Global Currency Toggle [UZS \| USD] | R1 | 5 tests | 5 tests | ✓ | ✓ |
| 3 | PostgreSQL 16 & Prisma Schema | R2 | 5 tests | 5 tests | ✓ | ✓ |
| 4 | Auth.js (Google & Email OTP) | R3 | 5 tests | 5 tests | ✓ | ✓ |
| 5 | ZERO Paid SMS OTP Audit | R3 | 5 tests | 5 tests | ✓ | ✓ |
| 6 | Telegram Mini App HMAC Validation | R3 | 5 tests | 5 tests | ✓ | ✓ |
| 7 | grammY Bot Integration | R3 | 5 tests | 5 tests | ✓ | ✓ |
| 8 | CBU Exchange Rate Engine | R4 | 5 tests | 5 tests | ✓ | ✓ |
| 9 | Dynamic Monetization Rules | R4 | 5 tests | 5 tests | ✓ | ✓ |
| 10 | Humo/Uzcard TopUp & Admin Approval | R4 | 5 tests | 5 tests | ✓ | ✓ |
| 11 | Meilisearch Synonyms (UZ/RU/EN) | R5 | 5 tests | 5 tests | ✓ | ✓ |
| 12 | Redis Pub/Sub & SSE `/api/realtime` | R5 | 5 tests | 5 tests | ✓ | ✓ |
| 13 | Telegram Bot PartRequest Broadcast | R5 | 5 tests | 5 tests | ✓ | ✓ |
| 14 | CSV Pre-Filter & 50-row Gemini Batch | R5 | 5 tests | 5 tests | ✓ | ✓ |
| 15 | Client WebP Compression (<150KB) | R5 | 5 tests | 5 tests | ✓ | ✓ |

Total identified features: 15.
- Tier 1 minimum: 15 × 5 = 75 test cases
- Tier 2 minimum: 15 × 5 = 75 test cases
- Tier 3 minimum: 15 cross-feature pair interactions
- Tier 4 minimum: max(5, 15 ÷ 2) = 8 real-world application scenarios
- **Total Minimum Target: ≥173 test cases across Tiers 1-4.**

---

## Test Architecture
- **Test Runner:** Vitest with TypeScript / tsx runner executing `npm run test` or `npx vitest run`.
- **Fixtures Directory:** `tests/fixtures/` (sample CSVs, mock CBU JSON payloads, valid/tampered `initData` strings, test image buffers).
- **Test Suites Layout:**
  ```
  tests/
  ├── tier1-feature/
  │   ├── schema.test.ts
  │   ├── auth.test.ts
  │   ├── currency.test.ts
  │   ├── monetization.test.ts
  │   ├── meilisearch.test.ts
  │   ├── sse-realtime.test.ts
  │   ├── csv-prefilter.test.ts
  │   └── webp-compression.test.ts
  ├── tier2-boundary/
  │   ├── telegram-hmac-limits.test.ts
  │   ├── currency-drift-boundary.test.ts
  │   ├── wallet-zero-negative.test.ts
  │   ├── csv-malformed-rows.test.ts
  │   └── sse-disconnect-leak.test.ts
  ├── tier3-pairwise/
  │   ├── currency-switch-with-filter.test.ts
  │   ├── csv-import-with-monetization.test.ts
  │   ├── part-request-sse-bot-dispatch.test.ts
  │   └── topup-approval-listing-unlock.test.ts
  ├── tier4-workloads/
  │   ├── end-to-end-buyer-part-request.test.ts
  │   ├── end-to-end-seller-csv-onboarding.test.ts
  │   ├── end-to-end-admin-monetization-cycle.test.ts
  │   └── end-to-end-tma-instant-procurement.test.ts
  └── tier5-adversarial/
      └── (created in Final Milestone Phase 2 by Challenger)
  ```

---

## Real-World Application Scenarios (Tier 4)
| # | Scenario | Features Exercised | Expected Outcome |
|---|----------|--------------------|------------------|
| 1 | Full Buyer VIN Search & Seller Offer Flow | VIN Decoder, Meilisearch, SSE, Telegram Bot | Buyer submits PartRequest, seller notified via bot, submits bid, buyer sees live price update without refresh |
| 2 | Seller Bulk Ingestion with Quota & Monetization | CSV Pre-filter, Gemini 50-row batch, SystemConfig fee | 100 rows uploaded; 10 invalid rows dropped before AI; remaining 90 processed; fees deducted from wallet |
| 3 | Humo/Uzcard Top-Up & Admin Approval Workflow | TopUpRequest, Receipt upload, Admin approval, Wallet | Seller uploads receipt; admin approves in /admin; balance atomically credited; seller creates paid listing |
| 4 | CBU Live Rate Fluctuation & UI Currency Toggle | CBU API fetch, Price Recalculator, CurrencyContext | Exchange rate shifts from 11,911 to 12,800; listing prices update; UI toggle instantly renders prices in UZS or USD |
| 5 | Telegram Mini App Mobile Purchase Journey | TMA initData HMAC, mobile layout, @twa-dev/sdk | User opens Mini App inside Telegram; seamless auth; view listings; contacts seller via Telegram |
| 6 | Zero Paid SMS & Email OTP Authentication | NextAuth v5, Nodemailer OTP, Dev console fallback | User requests 6-digit OTP; received & validated; session cookie issued; SMS packages verified 0 |
| 7 | Client Image Compression to S3/Local Storage | browser-image-compression, WebP, Storage fallback | 5MB JPEG photo compressed client-side to <150KB WebP; uploaded successfully to local storage |
| 8 | Multi-Language Synonyms Auto-Parts Search | Meilisearch synonyms (UZ Latin, Cyrillic, RU, EN) | Searching "stoyka", "amortizator", "амортизатор" returns identical relevant Chevrolet/Cobalt parts |
