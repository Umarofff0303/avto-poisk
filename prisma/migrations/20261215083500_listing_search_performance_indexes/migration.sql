CREATE EXTENSION IF NOT EXISTS pg_trgm;

CREATE INDEX IF NOT EXISTS "Listing_status_createdAt_idx"
ON "Listing"("status", "createdAt");

CREATE INDEX IF NOT EXISTS "Listing_title_trgm_idx"
ON "Listing" USING GIN ("title" gin_trgm_ops);

CREATE INDEX IF NOT EXISTS "Listing_normalizedTitle_trgm_idx"
ON "Listing" USING GIN ("normalizedTitle" gin_trgm_ops);

CREATE INDEX IF NOT EXISTS "Listing_oemNumber_trgm_idx"
ON "Listing" USING GIN ("oemNumber" gin_trgm_ops);

CREATE INDEX IF NOT EXISTS "Listing_category_trgm_idx"
ON "Listing" USING GIN ("category" gin_trgm_ops);
