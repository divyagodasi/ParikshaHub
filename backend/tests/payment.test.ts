
import { describe, it, expect } from "vitest";
import request from "supertest";
import app from "../src/app";

describe("Payment API Validation", () => {
  it("should reject a missing candidateId", async () => {
    const response = await request(app)
      .post("/api/payments/create")
      .send({
        amount: 500,
        idempotencyKey: "TEST-PAY-001"
      });

    expect(response.status).toBe(400);
  });

  it("should reject a zero payment amount", async () => {
    const response = await request(app)
      .post("/api/payments/create")
      .send({
        candidateId: "e4318679-295a-4af9-aa7d-a7b2accc6f4a",
        amount: 0,
        idempotencyKey: "TEST-PAY-002"
      });

    expect(response.status).toBe(400);
  });

  it("should reject an invalid payment callback status", async () => {
    const response = await request(app)
      .post("/api/payments/callback")
      .send({
        paymentId: "7898cd0d-9388-4b01-b084-2d5bbd2f0780",
        status: "PENDING",
        providerTransactionId: "TEST-TXN-001"
      });

    expect(response.status).toBe(400);
  });

  it("should reject a missing providerTransactionId", async () => {
    const response = await request(app)
      .post("/api/payments/callback")
      .send({
        paymentId: "7898cd0d-9388-4b01-b084-2d5bbd2f0780",
        status: "SUCCESS"
      });

    expect(response.status).toBe(400);
  });

  it("should prevent duplicate payments with the same idempotency key", async () => {
    const paymentRequest = {
      candidateId: "e4318679-295a-4af9-aa7d-a7b2accc6f4a",
      amount: 123,
      idempotencyKey: "AUTOMATED-IDEMPOTENCY-TEST-001"
    };

    const firstResponse = await request(app)
      .post("/api/payments/create")
      .send(paymentRequest);

    expect([200, 201]).toContain(firstResponse.status);

    const secondResponse = await request(app)
      .post("/api/payments/create")
      .send(paymentRequest);

    expect(secondResponse.status).toBe(200);
    expect(secondResponse.body.payment.id).toBe(
      firstResponse.body.payment.id
    );

    const conflictResponse = await request(app)
      .post("/api/payments/create")
      .send({
        ...paymentRequest,
        amount: 456
      });

    expect(conflictResponse.status).toBe(409);
  });

  it("should prevent duplicate refunds with the same idempotency key", async () => {
    const paymentId = "a162e43e-8b82-4f9c-b25f-1ed8b6a15739";

    const refundRequest = {
      idempotencyKey: "AUTOMATED-REFUND-IDEMPOTENCY-001"
    };

    const firstResponse = await request(app)
      .post(`/api/payments/${paymentId}/refund`)
      .send(refundRequest);

    expect([200, 201]).toContain(firstResponse.status);

    const secondResponse = await request(app)
      .post(`/api/payments/${paymentId}/refund`)
      .send(refundRequest);

    expect(secondResponse.status).toBe(200);
    expect(secondResponse.body.refund.id).toBe(
      firstResponse.body.refund.id
    );
  });

  it("should reject a refund request without an idempotency key", async () => {
    const response = await request(app)
      .post("/api/payments/a162e43e-8b82-4f9c-b25f-1ed8b6a15739/refund")
      .send({});

    expect(response.status).toBe(400);
  });

  it("should return 404 when refund payment does not exist", async () => {
    const response = await request(app)
      .post("/api/payments/00000000-0000-0000-0000-000000000000/refund")
      .send({
        idempotencyKey: "TEST-REFUND-NOT-FOUND"
      });

    expect(response.status).toBe(404);
  });

  it("should reject refund for a payment that is not successful", async () => {
    const paymentResponse = await request(app)
      .post("/api/payments/create")
      .send({
        candidateId: "e4318679-295a-4af9-aa7d-a7b2accc6f4a",
        amount: 250,
        idempotencyKey: "TEST-REFUND-PENDING-PAYMENT"
      });

    expect([200, 201]).toContain(paymentResponse.status);

    const paymentId = paymentResponse.body.payment.id;

    const refundResponse = await request(app)
      .post(`/api/payments/${paymentId}/refund`)
      .send({
        idempotencyKey: "TEST-REFUND-PENDING-001"
      });

    expect(refundResponse.status).toBe(409);
  });

  it("should reject reuse of a refund idempotency key for another payment", async () => {
    const paymentResponse = await request(app)
      .post("/api/payments/create")
      .send({
        candidateId: "e4318679-295a-4af9-aa7d-a7b2accc6f4a",
        amount: 350,
        idempotencyKey: "TEST-REFUND-KEY-CONFLICT-PAYMENT"
      });

    expect([200, 201]).toContain(paymentResponse.status);

    const paymentId = paymentResponse.body.payment.id;

    const refundResponse = await request(app)
      .post(`/api/payments/${paymentId}/refund`)
      .send({
        idempotencyKey: "AUTOMATED-REFUND-IDEMPOTENCY-001"
      });

    expect(refundResponse.status).toBe(409);
  });
});
