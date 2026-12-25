-- Listing views (one per person per day). Additive: a new column with a default, so existing rows and the code on
-- main are unaffected.
ALTER TABLE "Listing" ADD COLUMN "viewCount" INTEGER NOT NULL DEFAULT 0;

-- Added by hand: a count can't go negative.
ALTER TABLE "Listing" ADD CONSTRAINT "Listing_viewCount_nonnegative" CHECK ("viewCount" >= 0);
