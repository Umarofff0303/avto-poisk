## 2026-11-04T19:28:01Z
You are teamwork_spec_miner_m1_3.
Your working directory is: /home/umarov-baxtiyor/Avto Poisk/.agents/teamwork/teamwork_spec_miner_m1_3/
Read:
- /home/umarov-baxtiyor/Avto Poisk/.agents/teamwork/ORIGINAL_REQUEST.md
- /home/umarov-baxtiyor/Avto Poisk/.agents/teamwork/PROJECT.md
- /home/umarov-baxtiyor/Avto Poisk/.agents/teamwork/teamwork_spec_miner_survey_2/handoff.md

Mission: Milestone 1 Exploration (Task 3: PostgreSQL 16 Prisma Schema, BigInt Serialization, and Database Seed Script).
1. Review the Prisma schema in `teamwork_spec_miner_survey_2/handoff.md`:
   - All models: User (telegramId BigInt, roles BUYER/SELLER/ADMIN), Listing (priceUsd, priceUzs Decimal), CarBrand, CarModel, ListingCarModel, WalletTransaction, TopUpRequest, PartRequest, RequestOffer, SystemConfig (singleton), EmailOtpToken, NextAuth tables.
2. Formulate database configuration:
   - PostgreSQL 16 production schema (`provider = "postgresql"`).
   - Local/test support: configure schema/client so `npx prisma generate` and `npx prisma db push` or migrations run cleanly.
   - Design `src/lib/prisma.ts` with custom BigInt JSON serialization (`(BigInt.prototype as any).toJSON = function() { return this.toString(); }`) to prevent Next.js runtime crashes.
3. Formulate the database seed script `prisma/seed.ts`:
   - Seeds Uzbekistan car brands: Chevrolet (Cobalt, Gentra, Nexia 1/2/3, Damas, Labo, Tracker, Onix, Malibu, Captiva, Spark) with VIN prefixes; Daewoo; Hyundai; Kia; BYD; Chery.
   - Seeds singleton `SystemConfig` (`freeListingLimit: 20`, `chargeMode: FREE`, `usdToUzsRate: 11911.71`).
   - Seeds initial demo admin and seller accounts.
4. Recommend concrete implementation steps for the Worker. DO NOT implement changes yourself.
5. Write your handoff report to: /home/umarov-baxtiyor/Avto Poisk/.agents/teamwork/teamwork_spec_miner_m1_3/handoff.md and message parent (33aba81e-7522-4f5f-ba60-821d6a30f571).
