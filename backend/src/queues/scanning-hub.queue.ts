import { Queue } from "bullmq";
import redisConnection from "../redis";

export const scanningHubQueue = new Queue("scanning-hub-queue", {
  connection: redisConnection,
});