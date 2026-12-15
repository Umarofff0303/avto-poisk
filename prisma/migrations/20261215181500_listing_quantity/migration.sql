ALTER TABLE "Listing" ADD COLUMN "quantity" INTEGER,
  ADD CONSTRAINT "Listing_quantity_nonnegative" CHECK ("quantity" >= 0);
UPDATE "Listing" SET "quantity" = 0 WHERE "status" = 'SOLD';
