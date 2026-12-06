import { Worker } from "bullmq";
import redisConnection from "../redis";

type ScanningJob = {
  batchId: string;
  sheetNumber: number;
  fileBase64: string;
  simulateFailure?: boolean;
};

const scanningHubWorker = new Worker(
  "scanning-hub-queue",
  async (job) => {
    const data = job.data as ScanningJob;

    if (
      !data.batchId ||
      !Number.isInteger(data.sheetNumber) ||
      data.sheetNumber < 1 ||
      !data.fileBase64
    ) {
      throw new Error("Invalid scanning job data");
    }

    if (data.simulateFailure) {
      throw new Error("Simulated scanning hub failure");
    }

    console.log("[SCANNING HUB SIMULATOR] Sheet received", {
      batchId: data.batchId,
      sheetNumber: data.sheetNumber,
    });

    return {
      status: "RECEIVED",
      batchId: data.batchId,
      sheetNumber: data.sheetNumber,
      simulated: true,
    };
  },
  {
    connection: redisConnection,
    concurrency: 5,
  }
);

scanningHubWorker.on("completed", (job) => {
  console.log(`Scanning job ${job.id} completed`);
});

scanningHubWorker.on("failed", (job, error) => {
  console.error(`Scanning job ${job?.id} failed:`, error.message);
});

console.log("Scanning Hub Simulator Worker is running...");