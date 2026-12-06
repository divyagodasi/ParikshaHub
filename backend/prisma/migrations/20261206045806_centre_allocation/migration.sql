-- AlterTable
ALTER TABLE "Candidate" ADD COLUMN     "district" TEXT NOT NULL DEFAULT 'UNASSIGNED',
ADD COLUMN     "requiresAccessibility" BOOLEAN NOT NULL DEFAULT false;

-- CreateTable
CREATE TABLE "Centre" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "district" TEXT NOT NULL,
    "capacity" INTEGER NOT NULL,
    "accessibleCapacity" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Centre_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CentreAllocation" (
    "id" TEXT NOT NULL,
    "candidateId" TEXT NOT NULL,
    "centreId" TEXT NOT NULL,
    "shift" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "CentreAllocation_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "Centre_district_idx" ON "Centre"("district");

-- CreateIndex
CREATE UNIQUE INDEX "CentreAllocation_candidateId_key" ON "CentreAllocation"("candidateId");

-- CreateIndex
CREATE INDEX "CentreAllocation_centreId_shift_idx" ON "CentreAllocation"("centreId", "shift");

-- AddForeignKey
ALTER TABLE "CentreAllocation" ADD CONSTRAINT "CentreAllocation_candidateId_fkey" FOREIGN KEY ("candidateId") REFERENCES "Candidate"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CentreAllocation" ADD CONSTRAINT "CentreAllocation_centreId_fkey" FOREIGN KEY ("centreId") REFERENCES "Centre"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
