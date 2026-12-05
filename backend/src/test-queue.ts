
import { paymentQueue } from "./queues/payment.queue";

async function addTestJob() {
  const job = await paymentQueue.add(
    "test-payment-dlq",
    {
      paymentId: "RECOVERY-DLQ-IDEMPOTENCY-002",
      amount: 500,
      simulateFailure: true,
    },
    {
      jobId: "RECOVERY-DLQ-IDEMPOTENCY-002",
      attempts: 3,
      backoff: {
        type: "fixed",
        delay: 2000,
      },
      removeOnComplete: false,
    }
  );

  console.log("DLQ test job added:", job.id);

  await paymentQueue.close();
}

addTestJob().catch(console.error);
