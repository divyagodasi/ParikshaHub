
import { Router } from "express";
import prisma from "../db";

const router = Router();

// 1. Create exam with questions
router.post("/", async (req, res) => {
  try {
    const { name, questions } = req.body;

    if (
      typeof name !== "string" ||
      !name.trim() ||
      !Array.isArray(questions) ||
      questions.length === 0
    ) {
      return res.status(400).json({
        message: "Exam name and questions are required",
      });
    }

    const seen = new Set<number>();

    for (const question of questions) {
      if (
        !Number.isInteger(question.questionNumber) ||
        question.questionNumber < 1 ||
        !Number.isInteger(question.marks) ||
        question.marks < 1 ||
        seen.has(question.questionNumber)
      ) {
        return res.status(400).json({
          message: "Invalid or duplicate question number or marks",
        });
      }

      seen.add(question.questionNumber);
    }

    const exam = await prisma.exam.create({
      data: {
        name: name.trim(),
        questions: {
          create: questions.map((question: {
            questionNumber: number;
            marks: number;
          }) => ({
            questionNumber: question.questionNumber,
            marks: question.marks,
          })),
        },
      },
      include: {
        questions: true,
      },
    });

    return res.status(201).json(exam);
  } catch (error) {
    console.error("Create exam error:", error);
    return res.status(500).json({ message: "Failed to create exam" });
  }
});

// 2. Save or update candidate answers
router.post("/:examId/answers", async (req, res) => {
  try {
    const { examId } = req.params;
    const { candidateId, answers } = req.body;

    if (
      typeof candidateId !== "string" ||
      !Array.isArray(answers) ||
      answers.length === 0
    ) {
      return res.status(400).json({
        message: "Candidate ID and answers are required",
      });
    }

    const exam = await prisma.exam.findUnique({
      where: { id: examId },
      include: { questions: true },
    });

    if (!exam) {
      return res.status(404).json({ message: "Exam not found" });
    }

    const candidate = await prisma.candidate.findUnique({
      where: { id: candidateId },
    });

    if (!candidate) {
      return res.status(404).json({ message: "Candidate not found" });
    }

    const questionMap = new Map(
      exam.questions.map((question) => [
        question.questionNumber,
        question.id,
      ])
    );

    const seen = new Set<number>();

    for (const answer of answers) {
      if (
        !Number.isInteger(answer.questionNumber) ||
        typeof answer.selectedOption !== "string" ||
        !questionMap.has(answer.questionNumber) ||
        seen.has(answer.questionNumber)
      ) {
        return res.status(400).json({
          message: "Invalid or duplicate candidate answer",
        });
      }

      seen.add(answer.questionNumber);
    }

    await prisma.$transaction(
      answers.map((answer: {
        questionNumber: number;
        selectedOption: string;
      }) => {
        const questionId = questionMap.get(answer.questionNumber)!;

        return prisma.candidateAnswer.upsert({
          where: {
            candidateId_questionId: {
              candidateId,
              questionId,
            },
          },
          update: {
            selectedOption: answer.selectedOption,
          },
          create: {
            candidateId,
            questionId,
            selectedOption: answer.selectedOption,
          },
        });
      })
    );

    return res.json({
      message: "Candidate answers saved",
      candidateId,
      savedCount: answers.length,
    });
  } catch (error) {
    console.error("Save answers error:", error);
    return res.status(500).json({
      message: "Failed to save candidate answers",
    });
  }
});

// 3. Create a new answer-key revision
router.post("/:examId/answer-key/revisions", async (req, res) => {
  try {
    const { examId } = req.params;
    const { items } = req.body;

    if (!Array.isArray(items) || items.length === 0) {
      return res.status(400).json({
        message: "Answer-key items are required",
      });
    }

    const exam = await prisma.exam.findUnique({
      where: { id: examId },
      include: { questions: true },
    });

    if (!exam) {
      return res.status(404).json({ message: "Exam not found" });
    }

    const existingRevisions = await prisma.answerKeyRevision.findMany({
      where: { examId },
      orderBy: { revisionNumber: "desc" },
      take: 1,
    });

    const revisionNumber =
      (existingRevisions[0]?.revisionNumber ?? 0) + 1;

    if (items.length !== exam.questions.length) {
      return res.status(400).json({
        message: "Every exam question must have an answer-key entry",
      });
    }

    const questionMap = new Map(
      exam.questions.map((question) => [
        question.questionNumber,
        question.id,
      ])
    );

    const seen = new Set<number>();

    for (const item of items) {
      if (
        !Number.isInteger(item.questionNumber) ||
        !questionMap.has(item.questionNumber) ||
        seen.has(item.questionNumber) ||
        typeof item.isDropped !== "boolean" ||
        (!item.isDropped &&
          (typeof item.correctOption !== "string" ||
            !item.correctOption.trim()))
      ) {
        return res.status(400).json({
          message: "Invalid or duplicate answer-key item",
        });
      }

      seen.add(item.questionNumber);
    }

    const revision = await prisma.answerKeyRevision.create({
      data: {
        examId,
        revisionNumber,
        items: {
          create: items.map((item: {
            questionNumber: number;
            correctOption?: string;
            isDropped: boolean;
          }) => ({
            question: {
              connect: {
                id: questionMap.get(item.questionNumber)!,
              },
            },
            correctOption: item.isDropped
              ? null
              : item.correctOption ?? null,
            isDropped: item.isDropped,
          })),
        },
      },
      include: { items: true },
    });

    return res.status(201).json({
      message: "Answer-key revision created",
      revision,
    });
  } catch (error) {
    console.error("Create revision error:", error);
    return res.status(500).json({
      message: "Failed to create answer-key revision",
    });
  }
});

// 4. Publish revision and recalculate candidate results
router.post(
  "/:examId/answer-key/revisions/:revisionId/publish",
  async (req, res) => {
    try {
      const { examId, revisionId } = req.params;

      const revision = await prisma.answerKeyRevision.findFirst({
        where: { id: revisionId, examId },
        include: {
          items: {
            include: { question: true },
          },
        },
      });

      if (!revision) {
        return res.status(404).json({
          message: "Answer-key revision not found",
        });
      }

      if (revision.publishedAt) {
        return res.status(409).json({
          message: "This revision has already been published",
        });
      }

      const latestRevision = await prisma.answerKeyRevision.findFirst({
        where: {
          examId,
          publishedAt: { not: null },
        },
        orderBy: { revisionNumber: "desc" },
      });

      if (
        revision.revisionNumber !==
        (latestRevision?.revisionNumber ?? 0) + 1
      ) {
        return res.status(409).json({
          message: "Publish revisions in sequential order",
        });
      }

      const answers = await prisma.candidateAnswer.findMany({
        where: {
          question: { examId },
        },
        include: { question: true },
      });

      const answerKey = new Map(
        revision.items.map((item) => [
          item.questionId,
          item,
        ])
      );

      const totalMarks = revision.items.reduce(
        (total, item) =>
          total + (item.isDropped ? 0 : item.question.marks),
        0
      );

      if (totalMarks <= 0) {
        return res.status(400).json({
          message: "No valid questions available for scoring",
        });
      }

      const candidateAnswers = new Map<
        string,
        typeof answers
      >();

      for (const answer of answers) {
        const existing =
          candidateAnswers.get(answer.candidateId) ?? [];

        existing.push(answer);
        candidateAnswers.set(answer.candidateId, existing);
      }

      const publishedAt = new Date();

      const summary = await prisma.$transaction(async (tx) => {
        await tx.answerKeyRevision.update({
          where: { id: revisionId },
          data: { publishedAt },
        });

        let processedCandidates = 0;
        let changedResults = 0;

        for (const [candidateId, candidateResponses] of candidateAnswers) {
          let earnedMarks = 0;

          for (const answer of candidateResponses) {
            const keyItem = answerKey.get(answer.questionId);

            if (
              keyItem &&
              !keyItem.isDropped &&
              keyItem.correctOption === answer.selectedOption
            ) {
              earnedMarks += answer.question.marks;
            }
          }

          const percentage = Number(
            ((earnedMarks / totalMarks) * 100).toFixed(2)
          );

          const previousResult = await tx.examResult.findUnique({
            where: {
              candidateId_examId: {
                candidateId,
                examId,
              },
            },
          });

          if (previousResult) {
            await tx.resultRevisionHistory.create({
              data: {
                candidateId,
                examId,
                revisionId,
                previousMarks: previousResult.marks,
                newMarks: percentage,
                previousRevision: previousResult.revisionNumber,
                newRevision: revision.revisionNumber,
              },
            });

            changedResults++;
          }

          await tx.examResult.upsert({
            where: {
              candidateId_examId: {
                candidateId,
                examId,
              },
            },
            update: {
              marks: percentage,
              revisionId,
              revisionNumber: revision.revisionNumber,
              calculatedAt: publishedAt,
            },
            create: {
              candidateId,
              examId,
              revisionId,
              marks: percentage,
              revisionNumber: revision.revisionNumber,
              calculatedAt: publishedAt,
            },
          });

          processedCandidates++;
        }

        return { processedCandidates, changedResults };
      });

      return res.json({
        message: "Answer key published and results recalculated",
        revisionNumber: revision.revisionNumber,
        droppedQuestions: revision.items
          .filter((item) => item.isDropped)
          .length,
        totalValidMarks: totalMarks,
        ...summary,
      });
    } catch (error) {
      console.error("Publish and rescore error:", error);
      return res.status(500).json({
        message: "Failed to publish answer key and recalculate results",
      });
    }
  }
);

// 5. Get candidate result and revision history
router.get("/:examId/results/:candidateId", async (req, res) => {
  try {
    const { examId, candidateId } = req.params;

    const result = await prisma.examResult.findUnique({
      where: {
        candidateId_examId: {
          candidateId,
          examId,
        },
      },
      include: {
        revision: true,
      },
    });

    if (!result) {
      return res.status(404).json({
        message: "Result not found",
      });
    }

    const history = await prisma.resultRevisionHistory.findMany({
      where: {
        candidateId,
        examId,
      },
      orderBy: { changedAt: "asc" },
    });

    return res.json({
      currentResult: result,
      revisionHistory: history,
    });
  } catch (error) {
    console.error("Get result error:", error);
    return res.status(500).json({
      message: "Failed to fetch result",
    });
  }
});

export default router;
