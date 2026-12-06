import { Worker } from "bullmq";
import redisConnection from "../redis";

type DepartmentJob = {
  candidateId: string;
  departmentId: string;
  result: string;
  simulateFailure?: boolean;
};

const departmentWorker = new Worker(
  "department-queue",
  async (job) => {
    const data = job.data as DepartmentJob;

    if (!data.candidateId || !data.departmentId || !data.result) {
      throw new Error("Invalid department job data");
    }

    if (data.simulateFailure) {
      throw new Error("Simulated department endpoint failure");
    }

    console.log("[DEPARTMENT ENDPOINT SIMULATOR] Result received", {
      candidateId: data.candidateId,
      departmentId: data.departmentId,
      result: data.result,
    });

    return { status: "ACCEPTED", simulated: true };
  },
  { connection: redisConnection, concurrency: 5 }
);

departmentWorker.on("completed", (job) => {
  console.log(`Department job ${job.id} completed`);
});

departmentWorker.on("failed", (job, error) => {
  console.error(`Department job ${job?.id} failed:`, error.message);
});

console.log("Department Endpoint Simulator Worker is running...");