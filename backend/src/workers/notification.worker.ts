import { Worker } from "bullmq";
import redisConnection from "../redis";

type NotificationJob = {
  candidateId: string;
  phone: string;
  message: string;
  channel: "SMS" | "WHATSAPP";
  simulateFailure?: boolean;
};

const notificationWorker = new Worker(
  "notification-queue",
  async (job) => {
    const data = job.data as NotificationJob;

    if (
      !data.candidateId ||
      !data.phone ||
      !data.message ||
      !["SMS", "WHATSAPP"].includes(data.channel)
    ) {
      throw new Error("Invalid notification job data");
    }

    if (data.simulateFailure) {
      throw new Error(`Simulated ${data.channel} vendor failure`);
    }

    console.log(
      `[${data.channel} SIMULATOR] Notification accepted`,
      {
        candidateId: data.candidateId,
        phone: data.phone,
        message: data.message,
      }
    );

    return {
      status: "SENT",
      channel: data.channel,
      candidateId: data.candidateId,
      simulated: true,
    };
  },
  {
    connection: redisConnection,
    concurrency: 10,
  }
);

notificationWorker.on("completed", (job) => {
  console.log(`Notification job ${job.id} completed`);
});

notificationWorker.on("failed", (job, error) => {
  console.error(
    `Notification job ${job?.id} failed:`,
    error.message
  );
});

console.log("Notification Simulator Worker is running...");