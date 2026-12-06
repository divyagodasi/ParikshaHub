import { describe, it, expect } from "vitest";
import request from "supertest";
import app from "../src/app";

describe("Scenario 1: Late payment gateway callback", () => {
  it("should process a late SUCCESS callback exactly once", async () => {
    const createResponse = await request(app)
      .post("/api/payments/create")
      .send({
        candidateId: "e4318679-295a-4af9-aa7d-a7b2accc6f4a",
        amount: 500,
        idempotencyKey: `SCENARIO-1-${Date.now()}`
      });

    expect(createResponse.status).toBe(201);

    const paymentId = createResponse.body.payment.id;

    // Simulate gateway timeout: no callback arrives initially.
    expect(createResponse.body.payment.status).toBe("PENDING");

    // Simulate the delayed SUCCESS callback (one-hour delay,
    // without making the automated test wait for one hour).
    const callbackPayload = {
      paymentId,
      status: "SUCCESS",
      providerTransactionId: `LATE-TXN-${Date.now()}`
    };

    const firstCallback = await request(app)
      .post("/api/payments/callback")
      .send(callbackPayload);

    expect(firstCallback.status).toBe(200);
    expect(firstCallback.body.payment.status).toBe("SUCCESS");

    // Gateway sends the same callback again.
    const duplicateCallback = await request(app)
      .post("/api/payments/callback")
      .send(callbackPayload);

    expect(duplicateCallback.status).toBe(200);
    expect(duplicateCallback.body.message).toBe("Callback already processed");
    expect(duplicateCallback.body.payment.status).toBe("SUCCESS");
  });
});
