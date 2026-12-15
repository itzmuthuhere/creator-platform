-- CreateTable
CREATE TABLE "ShopFile" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "body" BYTEA NOT NULL,

    CONSTRAINT "ShopFile_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ShopProduct" (
    "id" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "image" TEXT NOT NULL,
    "amount" INTEGER NOT NULL,
    "physical" BOOLEAN NOT NULL,
    "affiliate" TEXT,
    "clicks" INTEGER NOT NULL DEFAULT 0,
    "active" BOOLEAN NOT NULL,
    "fileId" TEXT,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ShopProduct_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ShopOrder" (
    "id" TEXT NOT NULL,
    "productId" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "amount" INTEGER NOT NULL,
    "email" TEXT NOT NULL,
    "phone" TEXT NOT NULL,
    "address" TEXT,
    "fileId" TEXT,
    "payment" TEXT,
    "paid" TIMESTAMP(3),
    "refunded" BOOLEAN NOT NULL DEFAULT false,
    "sent" TIMESTAMP(3),
    "shipped" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ShopOrder_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "ShopOrder_payment_key" ON "ShopOrder"("payment");

-- CreateIndex
CREATE INDEX "ShopOrder_paid_idx" ON "ShopOrder"("paid");

-- AddForeignKey
ALTER TABLE "ShopProduct" ADD CONSTRAINT "ShopProduct_fileId_fkey" FOREIGN KEY ("fileId") REFERENCES "ShopFile"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ShopOrder" ADD CONSTRAINT "ShopOrder_productId_fkey" FOREIGN KEY ("productId") REFERENCES "ShopProduct"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ShopOrder" ADD CONSTRAINT "ShopOrder_fileId_fkey" FOREIGN KEY ("fileId") REFERENCES "ShopFile"("id") ON DELETE SET NULL ON UPDATE CASCADE;
