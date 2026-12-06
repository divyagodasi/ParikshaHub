import "dotenv/config";
import { Client } from "minio";

const endpoint = process.env.MINIO_ENDPOINT;
const port = Number(process.env.MINIO_PORT);
const accessKey = process.env.MINIO_ACCESS_KEY;
const secretKey = process.env.MINIO_SECRET_KEY;

if (!endpoint || !port || !accessKey || !secretKey) {
  throw new Error("MinIO environment configuration is missing");
}

const minioClient = new Client({
  endPoint: endpoint,
  port,
  useSSL: process.env.MINIO_USE_SSL === "true",
  accessKey,
  secretKey
});

export const bucketName = process.env.MINIO_BUCKET || "admit-cards";

export default minioClient;
