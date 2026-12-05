
import { describe, it, expect } from "vitest";
import prisma from "../src/db";

describe("Transactional Outbox", () => {
  it("should save a payment event as PENDING", async () => {
    const candidateId = "e4318679-295a-4af9-aa7d-a7b2accc6f4a";

    const payment = await prisma.$transaction(async (tx) => {
      const newPayment = await tx.payment.create({
        data: {
          candidateId,
          amount: 275,
          idempotencyKey: `OUTBOX-TEST-${Date.now()}`,
          status: "PENDING"
        }
      });

      const event = await tx.outboxEvent.create({
        data: {
          eventType: "payment.created",
          aggregateId: newPayment.id,
          payload: {
            paymentId: newPayment.id,
            candidateId,
            amount: 275
          }
        }
      });

      return { newPayment, event };
    });

    expect(payment.event.status).toBe("PENDING");
    expect(payment.event.eventType).toBe("payment.created");
    expect(payment.event.aggregateId).toBe(payment.newPayment.id);
    expect(payment.event.payload).toMatchObject({
      paymentId: payment.newPayment.id,
      candidateId,
      amount: 275
    });
  });
});
