CREATE TABLE "KitFeedback" (
  id SERIAL PRIMARY KEY,
  "orderId" TEXT NOT NULL REFERENCES "KitOrder"(id) ON DELETE CASCADE,
  rating INTEGER CHECK (rating BETWEEN 1 AND 5),
  comment TEXT NOT NULL,
  submitted TIMESTAMPTZ DEFAULT now()
);
INSERT INTO "KitFeedback" ("orderId", rating, comment, submitted)
SELECT id, rating, review, NULL FROM "KitOrder" WHERE review IS NOT NULL;
