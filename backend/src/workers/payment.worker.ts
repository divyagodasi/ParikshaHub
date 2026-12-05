
import { Worker } from "bullmq";
import redisConnection from "../redis";
import { failedQueue } from "../queues/failed.queue";
import prisma from "../db";

const paymentWorker = new Worker(
  "payment-queue",
  async (job) => {
    console.log("Processing payment job:", job.data);

    // Simulate a temporary failure on the first attempt
    if (
      job.data.simulateFailure === true &&
      job.attemptsMade === 0
    ) {
      throw new Error("Simulated worker crash");
    }

    const { paymentId, candidateId, amount } = job.data;

    if (
      typeof paymentId !== "string" ||
      typeof candidateId !== "string" ||
      typeof amount !== "number"
    ) {
      throw new Error("Invalid payment job data");
    }

    // Fetch the actual payment from PostgreSQL
    const payment = await prisma.payment.findUnique({
      where: { id: paymentId }
    });

    if (!payment) {
      throw new Error(`Payment not found: ${paymentId}`);
    }

    // Verify that the queued data matches the database record
    if (
      payment.candidateId !== candidateId ||
      Number(payment.amount) !== amount
    ) {
      throw new Error("Payment job data does not match database");
    }

    // Do not overwrite a final payment status
    if (payment.status !== "PENDING") {
      console.log(
        `Payment ${paymentId} already has status ${payment.status}`
      );

      return {
        message: "Payment already processed",
        paymentId,
        status: payment.status
      };
    }

    console.log(
      `Payment ${paymentId} validated. Awaiting gateway callback.`
    );

    return {
      message: "Payment job validated successfully",
      paymentId,
      status: payment.status
    };
  },
  {
    connection: redisConnection
  }
);

paymentWorker.on("completed", (job) => {
  console.log(`Job ${job.id} completed successfully`);
});

paymentWorker.on("failed", async (job, error) => {
  console.error(`Job ${job?.id} failed:`, error.message);

  if (job && job.attemptsMade >= (job.opts.attempts ?? 1)) {
    try {
      await failedQueue.add(
        "permanently-failed-payment",
        {
          originalJobId: job.id,
          paymentData: job.data,
          error: error.message
        },
        {
          jobId: `failed-${job.id}`
        }
      );

      console.log(`Job ${job.id} moved to failed queue`);
    } catch (dlqError) {
      console.error("Failed to move job to DLQ:", dlqError);
    }
  }
});

console.log("Payment worker is running...");
