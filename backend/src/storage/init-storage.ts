import minioClient, { bucketName } from "./minio.client";

async function initializeStorage() {
  const exists = await minioClient.bucketExists(bucketName);

  if (!exists) {
    await minioClient.makeBucket(bucketName);
    console.log(`Created MinIO bucket: ${bucketName}`);
  } else {
    console.log(`MinIO bucket already exists: ${bucketName}`);
  }
}

initializeStorage()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error("MinIO initialization failed:", error);
    process.exit(1);
  });
