
import { Router } from "express";
import { failedQueue } from "../queues/failed.queue";
import { paymentQueue } from "../queues/payment.queue";

const router = Router();

// Get all permanently failed payment jobs
router.get("/", async (_req, res) => {
  try {
    const jobs = await failedQueue.getJobs(
      ["waiting", "active", "completed", "failed", "delayed"],
      0,
      49
    );

    const failedJobs = await Promise.all(
      jobs.map(async (job) => ({
        id: job.id,
        name: job.name,
        state: await job.getState(),
        data: job.data,
        timestamp: job.timestamp,
      }))
    );

    return res.status(200).json({
      message: "Failed jobs fetched successfully",
      count: failedJobs.length,
      jobs: failedJobs,
    });
  } catch (error) {
    console.error("Failed to fetch failed jobs:", error);

    return res.status(500).json({
      message: "Failed to fetch failed jobs",
    });
  }
});

// Retry a permanently failed payment job safely
router.post("/:jobId/retry", async (req, res) => {
  try {
    const { jobId } = req.params;

    // Deterministic ID prevents duplicate retry jobs
    const retryJobId = `retry-${jobId}`;

    const failedJob = await failedQueue.getJob(jobId);

    // If the original DLQ job was already removed,
    // check whether its retry job already exists
    if (!failedJob) {
      const existingRetryJob = await paymentQueue.getJob(retryJobId);

      if (existingRetryJob) {
        return res.status(200).json({
          message: "Retry job already exists",
          retryJobId: existingRetryJob.id,
          state: await existingRetryJob.getState(),
        });
      }

      return res.status(404).json({
        message: "Failed job not found",
      });
    }

    const retryJob = await paymentQueue.add(
      "retry-payment",
      failedJob.data.paymentData,
      {
        jobId: retryJobId,
        attempts: 3,
        backoff: {
          type: "fixed",
          delay: 2000,
        },
        removeOnComplete: false,
      }
    );

    // Remove original DLQ job after enqueueing
    await failedJob.remove();

    return res.status(200).json({
      message: "Failed payment job queued for retry",
      retryJobId: retryJob.id,
    });
  } catch (error) {
    console.error("DLQ retry failed:", error);

    return res.status(500).json({
      message: "Failed to retry payment job",
    });
  }
});

export default router;
