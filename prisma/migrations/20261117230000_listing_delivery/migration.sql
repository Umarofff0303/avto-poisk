ALTER TABLE "Listing"
  ADD COLUMN "deliveryAvailable" BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN "deliveryDetails" TEXT;
