import { notificationQueue } from "./queues/notification.queue";

async function main() {
  const candidateId = "notification-failure-test";

  await notificationQueue.addBulk([
    {
      name: "test-sms-failure",
      data: {
        candidateId,
        phone: "9999999999",
        message: "Test SMS failure",
        channel: "SMS",
        simulateFailure: true,
      },
      opts: {
        jobId: `test-sms-failure-${Date.now()}`,
        attempts: 1,
      },
    },
    {
      name: "test-whatsapp-failure",
      data: {
        candidateId,
        phone: "9999999999",
        message: "Test WhatsApp failure",
        channel: "WHATSAPP",
        simulateFailure: true,
      },
      opts: {
        jobId: `test-whatsapp-failure-${Date.now()}`,
        attempts: 1,
      },
    },
  ]);

  console.log("Notification failure test jobs enqueued.");
  await notificationQueue.close();
}

main().catch(console.error);