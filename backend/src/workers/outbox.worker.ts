
import prisma from "../db";
import { paymentQueue } from "../queues/payment.queue";

const POLLING_INTERVAL = 3000;
const BATCH_SIZE = 10;

async function processOutboxEvents() {
  await prisma.$transaction(async (tx) => {
    // Lock pending rows so other workers skip them
    const events = await tx.$queryRaw<
      {
        id: string;
        eventType: string;
        aggregateId: string;
        payload: any;
      }[]
    >`
      SELECT "id", "eventType", "aggregateId", "payload"
      FROM "OutboxEvent"
      WHERE "status" = 'PENDING'::"OutboxStatus"
      ORDER BY "createdAt" ASC
      LIMIT ${BATCH_SIZE}
      FOR UPDATE SKIP LOCKED
    `;

    for (const event of events) {
      try {
        if (event.eventType === "payment.created") {
          const payload = event.payload as {
            paymentId: string;
            candidateId: string;
            amount: number;
          };

          await paymentQueue.add(
            "process-payment",
            payload,
            {
              jobId: event.aggregateId,
              attempts: 3,
              backoff: {
                type: "fixed",
                delay: 2000
              },
              removeOnComplete: false
            }
          );
        } else {
          throw new Error(
            `Unsupported event type: ${event.eventType}`
          );
        }

        await tx.outboxEvent.update({
          where: { id: event.id },
          data: {
            status: "PROCESSED",
            processedAt: new Date(),
            lastError: null
          }
        });

        console.log(`Outbox event ${event.id} processed`);
      } catch (error) {
        await tx.outboxEvent.update({
          where: { id: event.id },
          data: {
            attempts: { increment: 1 },
            lastError:
              error instanceof Error
                ? error.message
                : "Unknown error"
          }
        });

        console.error(`Outbox event ${event.id} failed:`, error);
      }
    }
  });
}

async function startOutboxWorker() {
  console.log("Safe Outbox Worker started...");

  while (true) {
    try {
      await processOutboxEvents();
    } catch (error) {
      console.error("Outbox polling error:", error);
    }

    await new Promise((resolve) =>
      setTimeout(resolve, POLLING_INTERVAL)
    );
  }
}

startOutboxWorker().catch(console.error);
