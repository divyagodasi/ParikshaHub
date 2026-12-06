import minioClient, { bucketName } from "./minio.client";

const sleep = (ms: number) =>
  new Promise((resolve) => setTimeout(resolve, ms));

async function initializeStorage() {
  for (let attempt = 1; attempt <= 10; attempt++) {
    try {
      const exists = await minioClient.bucketExists(bucketName);

      if (!exists) {
        await minioClient.makeBucket(bucketName);
        console.log(`Created MinIO bucket: ${bucketName}`);
      } else {
        console.log(`MinIO bucket already exists: ${bucketName}`);
      }

      return;
    } catch (error) {
      console.error(`MinIO connection attempt ${attempt}/10 failed`);

      if (attempt === 10) {
        throw error;
      }

      await sleep(3000);
    }
  }
}

initializeStorage()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error("MinIO initialization failed:", error);
    process.exit(1);
  });
