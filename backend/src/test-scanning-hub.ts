import { scanningHubQueue } from "./queues/scanning-hub.queue";

async function main() {
  await scanningHubQueue.add(
    "test-scan-failure",
    {
      batchId: "test-batch-failure-001",
      sheetNumber: 1,
      fileBase64: Buffer.from("test scan failure").toString("base64"),
      simulateFailure: true,
    },
    {
      jobId: `test-scanning-failure-${Date.now()}`,
      attempts: 1,
    }
  );

  console.log("Scanning Hub failure test job enqueued.");
  await scanningHubQueue.close();
}

main().catch(console.error);