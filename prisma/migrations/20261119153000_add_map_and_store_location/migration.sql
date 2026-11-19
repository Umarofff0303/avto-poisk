-- AlterTable User
ALTER TABLE "User"
  ADD COLUMN IF NOT EXISTS "storeName" TEXT,
  ADD COLUMN IF NOT EXISTS "marketName" TEXT,
  ADD COLUMN IF NOT EXISTS "marketRow" TEXT,
  ADD COLUMN IF NOT EXISTS "shopNumber" TEXT,
  ADD COLUMN IF NOT EXISTS "marketAddress" TEXT,
  ADD COLUMN IF NOT EXISTS "locationUrl" TEXT,
  ADD COLUMN IF NOT EXISTS "latitude" DOUBLE PRECISION,
  ADD COLUMN IF NOT EXISTS "longitude" DOUBLE PRECISION,
  ADD COLUMN IF NOT EXISTS "addressNote" TEXT,
  ADD COLUMN IF NOT EXISTS "isVerified" BOOLEAN NOT NULL DEFAULT false;

-- AlterTable SellerApplication
ALTER TABLE "SellerApplication"
  ADD COLUMN IF NOT EXISTS "marketName" TEXT,
  ADD COLUMN IF NOT EXISTS "marketRow" TEXT,
  ADD COLUMN IF NOT EXISTS "shopNumber" TEXT,
  ADD COLUMN IF NOT EXISTS "locationUrl" TEXT,
  ADD COLUMN IF NOT EXISTS "latitude" DOUBLE PRECISION,
  ADD COLUMN IF NOT EXISTS "longitude" DOUBLE PRECISION,
  ADD COLUMN IF NOT EXISTS "addressNote" TEXT;

-- CreateTable SellerReview
CREATE TABLE IF NOT EXISTS "SellerReview" (
    "id" TEXT NOT NULL,
    "sellerId" TEXT NOT NULL,
    "buyerId" TEXT,
    "buyerName" TEXT,
    "requestId" TEXT,
    "rating" INTEGER NOT NULL DEFAULT 5,
    "comment" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "SellerReview_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX IF NOT EXISTS "SellerReview_sellerId_idx" ON "SellerReview"("sellerId");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "SellerReview_buyerId_idx" ON "SellerReview"("buyerId");

-- AddForeignKey
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'SellerReview_sellerId_fkey'
  ) THEN
    ALTER TABLE "SellerReview" ADD CONSTRAINT "SellerReview_sellerId_fkey" FOREIGN KEY ("sellerId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
END $$;

-- AddForeignKey
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'SellerReview_buyerId_fkey'
  ) THEN
    ALTER TABLE "SellerReview" ADD CONSTRAINT "SellerReview_buyerId_fkey" FOREIGN KEY ("buyerId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
  END IF;
END $$;
