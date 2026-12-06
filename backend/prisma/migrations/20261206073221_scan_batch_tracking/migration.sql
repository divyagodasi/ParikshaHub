-- CreateEnum
CREATE TYPE "ScanBatchStatus" AS ENUM ('UPLOADING', 'PROCESSING', 'COMPLETED', 'FAILED');

-- CreateEnum
CREATE TYPE "ScanSheetStatus" AS ENUM ('PENDING', 'UPLOADED', 'PROCESSED', 'FAILED');

-- CreateTable
CREATE TABLE "ScanBatch" (
    "id" TEXT NOT NULL,
    "batchKey" TEXT NOT NULL,
    "totalSheets" INTEGER NOT NULL,
    "uploadedSheets" INTEGER NOT NULL DEFAULT 0,
    "status" "ScanBatchStatus" NOT NULL DEFAULT 'UPLOADING',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ScanBatch_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ScanSheet" (
    "id" TEXT NOT NULL,
    "batchId" TEXT NOT NULL,
    "sheetNumber" INTEGER NOT NULL,
    "storageKey" TEXT,
    "checksum" TEXT,
    "status" "ScanSheetStatus" NOT NULL DEFAULT 'PENDING',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ScanSheet_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "ScanBatch_batchKey_key" ON "ScanBatch"("batchKey");

-- CreateIndex
CREATE INDEX "ScanBatch_status_createdAt_idx" ON "ScanBatch"("status", "createdAt");

-- CreateIndex
CREATE INDEX "ScanSheet_batchId_status_idx" ON "ScanSheet"("batchId", "status");

-- CreateIndex
CREATE UNIQUE INDEX "ScanSheet_batchId_sheetNumber_key" ON "ScanSheet"("batchId", "sheetNumber");

-- AddForeignKey
ALTER TABLE "ScanSheet" ADD CONSTRAINT "ScanSheet_batchId_fkey" FOREIGN KEY ("batchId") REFERENCES "ScanBatch"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
