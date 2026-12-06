import { paymentQueue } from "./queues/payment.queue";

async function checkQueue() {
  try {
    const jobId = "a6d4156f-3ab2-4470-b9e8-1b0b3e5f2785";
    const job = await paymentQueue.getJob(jobId);

    console.log("Job found:", !!job);

    if (job) {
      console.log("Job state:", await job.getState());
      console.log("Attempts:", job.attemptsMade);
      console.log("Job data:", job.data);
    }
  } catch (error) {
    console.error("Queue check failed:", error);
  } finally {
    await paymentQueue.close();
  }
}

checkQueue();