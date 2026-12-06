import { Queue } from "bullmq";
import redisConnection from "../redis";

export const departmentQueue = new Queue("department-queue", {
  connection: redisConnection,
});