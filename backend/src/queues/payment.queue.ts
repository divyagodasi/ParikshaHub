import { Queue } from "bullmq";
import redisConnection from "../redis";

export const paymentQueue = new Queue("payment-queue", {
  connection: redisConnection,
});