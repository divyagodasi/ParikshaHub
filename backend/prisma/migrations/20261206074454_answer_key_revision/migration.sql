-- CreateTable
CREATE TABLE "Exam" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Exam_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ExamQuestion" (
    "id" TEXT NOT NULL,
    "examId" TEXT NOT NULL,
    "questionNumber" INTEGER NOT NULL,
    "marks" INTEGER NOT NULL DEFAULT 1,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ExamQuestion_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AnswerKeyRevision" (
    "id" TEXT NOT NULL,
    "examId" TEXT NOT NULL,
    "revisionNumber" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "publishedAt" TIMESTAMP(3),

    CONSTRAINT "AnswerKeyRevision_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AnswerKeyItem" (
    "id" TEXT NOT NULL,
    "revisionId" TEXT NOT NULL,
    "questionId" TEXT NOT NULL,
    "correctOption" TEXT,
    "isDropped" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "AnswerKeyItem_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CandidateAnswer" (
    "id" TEXT NOT NULL,
    "candidateId" TEXT NOT NULL,
    "questionId" TEXT NOT NULL,
    "selectedOption" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "CandidateAnswer_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ExamResult" (
    "id" TEXT NOT NULL,
    "candidateId" TEXT NOT NULL,
    "examId" TEXT NOT NULL,
    "revisionId" TEXT NOT NULL,
    "marks" INTEGER NOT NULL,
    "revisionNumber" INTEGER NOT NULL,
    "calculatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ExamResult_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ResultRevisionHistory" (
    "id" TEXT NOT NULL,
    "candidateId" TEXT NOT NULL,
    "examId" TEXT NOT NULL,
    "revisionId" TEXT NOT NULL,
    "previousMarks" INTEGER NOT NULL,
    "newMarks" INTEGER NOT NULL,
    "previousRevision" INTEGER NOT NULL,
    "newRevision" INTEGER NOT NULL,
    "changedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ResultRevisionHistory_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "ExamQuestion_examId_idx" ON "ExamQuestion"("examId");

-- CreateIndex
CREATE UNIQUE INDEX "ExamQuestion_examId_questionNumber_key" ON "ExamQuestion"("examId", "questionNumber");

-- CreateIndex
CREATE INDEX "AnswerKeyRevision_examId_createdAt_idx" ON "AnswerKeyRevision"("examId", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "AnswerKeyRevision_examId_revisionNumber_key" ON "AnswerKeyRevision"("examId", "revisionNumber");

-- CreateIndex
CREATE INDEX "AnswerKeyItem_revisionId_idx" ON "AnswerKeyItem"("revisionId");

-- CreateIndex
CREATE UNIQUE INDEX "AnswerKeyItem_revisionId_questionId_key" ON "AnswerKeyItem"("revisionId", "questionId");

-- CreateIndex
CREATE INDEX "CandidateAnswer_questionId_idx" ON "CandidateAnswer"("questionId");

-- CreateIndex
CREATE UNIQUE INDEX "CandidateAnswer_candidateId_questionId_key" ON "CandidateAnswer"("candidateId", "questionId");

-- CreateIndex
CREATE INDEX "ExamResult_examId_revisionNumber_idx" ON "ExamResult"("examId", "revisionNumber");

-- CreateIndex
CREATE UNIQUE INDEX "ExamResult_candidateId_examId_key" ON "ExamResult"("candidateId", "examId");

-- CreateIndex
CREATE INDEX "ResultRevisionHistory_candidateId_examId_changedAt_idx" ON "ResultRevisionHistory"("candidateId", "examId", "changedAt");

-- AddForeignKey
ALTER TABLE "ExamQuestion" ADD CONSTRAINT "ExamQuestion_examId_fkey" FOREIGN KEY ("examId") REFERENCES "Exam"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AnswerKeyRevision" ADD CONSTRAINT "AnswerKeyRevision_examId_fkey" FOREIGN KEY ("examId") REFERENCES "Exam"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AnswerKeyItem" ADD CONSTRAINT "AnswerKeyItem_revisionId_fkey" FOREIGN KEY ("revisionId") REFERENCES "AnswerKeyRevision"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AnswerKeyItem" ADD CONSTRAINT "AnswerKeyItem_questionId_fkey" FOREIGN KEY ("questionId") REFERENCES "ExamQuestion"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CandidateAnswer" ADD CONSTRAINT "CandidateAnswer_candidateId_fkey" FOREIGN KEY ("candidateId") REFERENCES "Candidate"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CandidateAnswer" ADD CONSTRAINT "CandidateAnswer_questionId_fkey" FOREIGN KEY ("questionId") REFERENCES "ExamQuestion"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ExamResult" ADD CONSTRAINT "ExamResult_candidateId_fkey" FOREIGN KEY ("candidateId") REFERENCES "Candidate"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ExamResult" ADD CONSTRAINT "ExamResult_examId_fkey" FOREIGN KEY ("examId") REFERENCES "Exam"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ExamResult" ADD CONSTRAINT "ExamResult_revisionId_fkey" FOREIGN KEY ("revisionId") REFERENCES "AnswerKeyRevision"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ResultRevisionHistory" ADD CONSTRAINT "ResultRevisionHistory_candidateId_fkey" FOREIGN KEY ("candidateId") REFERENCES "Candidate"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ResultRevisionHistory" ADD CONSTRAINT "ResultRevisionHistory_examId_fkey" FOREIGN KEY ("examId") REFERENCES "Exam"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ResultRevisionHistory" ADD CONSTRAINT "ResultRevisionHistory_revisionId_fkey" FOREIGN KEY ("revisionId") REFERENCES "AnswerKeyRevision"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
