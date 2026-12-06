-- CreateEnum
CREATE TYPE "AdmitCardStatus" AS ENUM ('PENDING', 'GENERATED', 'FAILED');

-- CreateTable
CREATE TABLE "AdmitCard" (
    "id" TEXT NOT NULL,
    "candidateId" TEXT NOT NULL,
    "cardNumber" TEXT,
    "status" "AdmitCardStatus" NOT NULL DEFAULT 'PENDING',
    "storageKey" TEXT,
    "generatedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "AdmitCard_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "AdmitCard_candidateId_key" ON "AdmitCard"("candidateId");

-- CreateIndex
CREATE UNIQUE INDEX "AdmitCard_cardNumber_key" ON "AdmitCard"("cardNumber");

-- CreateIndex
CREATE INDEX "AdmitCard_status_createdAt_idx" ON "AdmitCard"("status", "createdAt");

-- AddForeignKey
ALTER TABLE "AdmitCard" ADD CONSTRAINT "AdmitCard_candidateId_fkey" FOREIGN KEY ("candidateId") REFERENCES "Candidate"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
