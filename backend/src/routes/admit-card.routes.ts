import { Router } from "express";
import prisma from "../db";
import { admitCardQueue } from "../queues/admit-card.queue";

const router = Router();

router.post("/generate-batch", async (req, res) => {
  try {
    const { cursor } = req.body;
    const requestedLimit = req.body.limit ?? 500;

    if (
      !Number.isInteger(requestedLimit) ||
      requestedLimit < 1 ||
      requestedLimit > 500 ||
      (cursor !== undefined &&
        (typeof cursor !== "string" || !cursor.trim()))
    ) {
      return res.status(400).json({
        message: "Limit must be between 1 and 500; cursor must be a valid string"
      });
    }

    const candidates = await prisma.candidate.findMany({
      where: {
        ...(cursor ? { id: { gt: cursor } } : {}),
        allocation: { isNot: null },
        payments: {
          some: {
            status: "SUCCESS",
            refund: {
              isNot: { status: "SUCCESS" }
            }
          }
        },
        OR: [
          { admitCard: { is: null } },
          { admitCard: { is: { status: "FAILED" } } }
        ]
      },
      select: { id: true },
      orderBy: { id: "asc" },
      take: requestedLimit
    });

    if (candidates.length === 0) {
      return res.status(200).json({
        message: "No more eligible candidates found",
        count: 0,
        nextCursor: null,
        hasMore: false
      });
    }

    const jobs = candidates.map((candidate) => ({
      name: "generate-admit-card",
      data: { candidateId: candidate.id },
      opts: {
        jobId: `admit-card-${candidate.id}`
      }
    }));

    await admitCardQueue.addBulk(jobs);

    return res.status(202).json({
      message: "Admit-card generation jobs submitted",
      count: candidates.length,
      nextCursor: candidates[candidates.length - 1]!.id,
      hasMore: candidates.length === requestedLimit
    });
  } catch (error) {
    console.error("ADMIT CARD BATCH ERROR:", error);

    return res.status(500).json({
      message: "Failed to submit admit-card generation batch"
    });
  }
});

export default router;
