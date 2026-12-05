import { Queue } from "bullmq";
import redisConnection from "../redis";

export const failedQueue = new Queue("failed-payment-queue", {
  connection: redisConnection,
});