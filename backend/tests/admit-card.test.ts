
import { describe, it, expect } from "vitest";
import request from "supertest";
import app from "../src/app";
import { admitCardQueue } from "../src/queues/admit-card.queue";

describe("Scenario 4: Admit card batch generation", () => {
  it("should enqueue eligible candidates in cursor-paginated batches", async () => {
    const suffix = `${Date.now()}-${Math.floor(Math.random() * 100000)}`;

    const centreResponse = await request(app)
      .post("/api/allocations/centres")
      .send({
        name: `Admit Test Centre ${suffix}`,
        district: "ADMITTEST",
        capacity: 5,
        accessibleCapacity: 2
      });

    expect(centreResponse.status).toBe(201);

    const candidateIds: string[] = [];

    for (let i = 0; i < 2; i++) {
      const candidateResponse = await request(app)
        .post("/api/candidates/register")
        .send({
          fullName: `Admit Test Candidate ${i} ${suffix}`,
          email: `admit${i}-${suffix}@example.com`,
          phone: `${String(Date.now()).slice(-8)}${i}${Math.floor(Math.random() * 10)}`,
          dateOfBirth: "2000-01-01",
          district: "ADMITTEST",
          requiresAccessibility: false
        });

      expect(candidateResponse.status).toBe(201);
      candidateIds.push(candidateResponse.body.candidate.id);
    }

    const allocationResponse = await request(app)
      .post("/api/allocations/allocate")
      .send({
        candidateIds,
        shift: 3
      });

    expect(allocationResponse.status).toBe(201);

    const paymentResponse = await request(app)
      .post("/api/payments/create")
      .send({
        candidateId: candidateIds[0],
        amount: 500,
        idempotencyKey: `ADMIT-PAY-${suffix}`
      });

    expect(paymentResponse.status).toBe(201);

    const paymentId = paymentResponse.body.payment.id;

    const callbackResponse = await request(app)
      .post("/api/payments/callback")
      .send({
        paymentId,
        status: "SUCCESS",
        providerTransactionId: `ADMIT-TXN-${suffix}`
      });

    expect(callbackResponse.status).toBe(200);

    const firstBatch = await request(app)
      .post("/api/admit-cards/generate-batch")
      .send({ limit: 1 });

    expect(firstBatch.status).toBe(202);
    expect(firstBatch.body.count).toBe(1);
    expect(firstBatch.body.nextCursor).toBeTruthy();

    const firstCandidate = await admitCardQueue.getJob(
      `admit-card-${firstBatch.body.nextCursor}`
    );

    expect(firstCandidate).toBeTruthy();

    const secondBatch = await request(app)
      .post("/api/admit-cards/generate-batch")
      .send({
        limit: 1,
        cursor: firstBatch.body.nextCursor
      });

    expect([200, 202]).toContain(secondBatch.status);

    if (secondBatch.status === 202) {
      expect(secondBatch.body.count).toBe(1);

      const secondCandidate = await admitCardQueue.getJob(
        `admit-card-${secondBatch.body.nextCursor}`
      );

      expect(secondCandidate).toBeTruthy();
    } else {
      expect(secondBatch.body.count).toBe(0);
      expect(secondBatch.body.hasMore).toBe(false);
    }

    // Do not remove jobs here. The active worker may be processing them.
  });
});
