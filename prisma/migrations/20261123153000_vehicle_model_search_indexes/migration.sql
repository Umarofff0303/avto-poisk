CREATE EXTENSION IF NOT EXISTS pg_trgm;

CREATE INDEX IF NOT EXISTS "CarModel_name_trgm_idx"
ON "CarModel" USING GIN ("name" gin_trgm_ops);

CREATE INDEX IF NOT EXISTS "CarBrand_name_trgm_idx"
ON "CarBrand" USING GIN ("name" gin_trgm_ops);
