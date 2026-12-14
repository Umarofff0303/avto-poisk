CREATE TYPE "PartOrigin" AS ENUM ('ORIGINAL', 'ANALOG');
CREATE TYPE "FitmentStatus" AS ENUM ('UNKNOWN', 'CONFIRMED', 'INCOMPATIBLE');

ALTER TABLE "Listing" ADD COLUMN "origin" "PartOrigin";
UPDATE "Listing" SET "origin" = 'ORIGINAL' WHERE "condition" = 'ORIGINAL';
UPDATE "Listing" SET "origin" = 'ANALOG' WHERE "condition" = 'ANALOG';
UPDATE "Listing" SET "condition" = 'NEW' WHERE "condition" IN ('ORIGINAL', 'ANALOG');

ALTER TABLE "ListingCarModel"
  ADD COLUMN "status" "FitmentStatus" NOT NULL DEFAULT 'UNKNOWN',
  ADD COLUMN "yearFrom" INTEGER,
  ADD COLUMN "yearTo" INTEGER,
  ADD COLUMN "engineCodes" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
  ADD COLUMN "bodyStyles" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
  ADD COLUMN "source" TEXT,
  ADD COLUMN "verifiedAt" TIMESTAMP(3),
  ADD COLUMN "verifiedById" TEXT;

CREATE TABLE "GarageEntry" (
  "id" TEXT NOT NULL,
  "userId" TEXT NOT NULL,
  "carModelId" TEXT NOT NULL,
  "year" INTEGER,
  "isActive" BOOLEAN NOT NULL DEFAULT false,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "GarageEntry_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "Favorite" (
  "id" TEXT NOT NULL,
  "userId" TEXT NOT NULL,
  "listingId" TEXT NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "Favorite_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "VehicleImage" (
  "id" TEXT NOT NULL,
  "carModelId" TEXT NOT NULL,
  "imageUrl" TEXT NOT NULL,
  "yearFrom" INTEGER,
  "yearTo" INTEGER,
  "bodyStyle" TEXT,
  "sourceUrl" TEXT NOT NULL,
  "usageBasis" TEXT NOT NULL,
  "isVerified" BOOLEAN NOT NULL DEFAULT false,
  "verifiedAt" TIMESTAMP(3),
  "verifiedById" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "VehicleImage_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "GarageEntry_userId_carModelId_year_key" ON "GarageEntry"("userId", "carModelId", "year");
CREATE UNIQUE INDEX "GarageEntry_one_active_per_user_key" ON "GarageEntry"("userId") WHERE "isActive" = true;
CREATE INDEX "GarageEntry_userId_isActive_idx" ON "GarageEntry"("userId", "isActive");
CREATE UNIQUE INDEX "Favorite_userId_listingId_key" ON "Favorite"("userId", "listingId");
CREATE INDEX "Favorite_userId_createdAt_idx" ON "Favorite"("userId", "createdAt");
CREATE INDEX "VehicleImage_carModelId_isVerified_idx" ON "VehicleImage"("carModelId", "isVerified");
CREATE INDEX "ListingCarModel_status_carModelId_idx" ON "ListingCarModel"("status", "carModelId");

ALTER TABLE "ListingCarModel" ADD CONSTRAINT "ListingCarModel_verifiedById_fkey"
  FOREIGN KEY ("verifiedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "GarageEntry" ADD CONSTRAINT "GarageEntry_userId_fkey"
  FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "GarageEntry" ADD CONSTRAINT "GarageEntry_carModelId_fkey"
  FOREIGN KEY ("carModelId") REFERENCES "CarModel"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "Favorite" ADD CONSTRAINT "Favorite_userId_fkey"
  FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "Favorite" ADD CONSTRAINT "Favorite_listingId_fkey"
  FOREIGN KEY ("listingId") REFERENCES "Listing"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "VehicleImage" ADD CONSTRAINT "VehicleImage_carModelId_fkey"
  FOREIGN KEY ("carModelId") REFERENCES "CarModel"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "VehicleImage" ADD CONSTRAINT "VehicleImage_verifiedById_fkey"
  FOREIGN KEY ("verifiedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
