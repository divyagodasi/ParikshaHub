import { failedQueue } from "./queues/failed.queue";

async function checkFailedJobs() {
  const jobs = await failedQueue.getJobs([
    "waiting",
    "active",
    "completed",
    "failed",
  ]);

  console.log(
    "Failed queue jobs:",
    jobs.map((job) => ({
      id: job.id,
      data: job.data,
    }))
  );

  await failedQueue.close();
}

checkFailedJobs().catch(console.error);