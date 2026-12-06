import { Queue } from "bullmq";
import redisConnection from "../redis";

export const admitCardQueue = new Queue("admit-card-queue", {
  connection: redisConnection,
  defaultJobOptions: {
    attempts: 5,
    backoff: {
      type: "exponential",
      delay: 2000
    },
    removeOnComplete: false,
    removeOnFail: false
  }
});
