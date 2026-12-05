
import { Router } from "express";
import prisma from "../db";

const router = Router();

// Create a payment request using Transactional Outbox
router.post("/create", async (req, res) => {
  try {
    const { candidateId, amount, idempotencyKey } = req.body;

    const cleanKey =
      typeof idempotencyKey === "string" ? idempotencyKey.trim() : "";

    if (
      typeof candidateId !== "string" ||
      !candidateId.trim() ||
      typeof amount !== "number" ||
      !Number.isFinite(amount) ||
      amount <= 0 ||
      !cleanKey
    ) {
      return res.status(400).json({
        message: "Valid candidateId, amount and idempotencyKey are required"
      });
    }

    const candidate = await prisma.candidate.findUnique({
      where: { id: candidateId }
    });

    if (!candidate) {
      return res.status(404).json({
        message: "Candidate not found"
      });
    }

    const existingPayment = await prisma.payment.findUnique({
      where: { idempotencyKey: cleanKey }
    });

    if (existingPayment) {
      if (
        existingPayment.candidateId !== candidateId ||
        Number(existingPayment.amount) !== amount
      ) {
        return res.status(409).json({
          message: "Idempotency key already used with different payment details"
        });
      }

      return res.status(200).json({
        message: "Payment request already exists",
        payment: existingPayment
      });
    }

    const payment = await prisma.$transaction(async (tx) => {
      const newPayment = await tx.payment.create({
        data: {
          candidateId,
          amount,
          idempotencyKey: cleanKey,
          status: "PENDING"
        }
      });

      await tx.outboxEvent.create({
        data: {
          eventType: "payment.created",
          aggregateId: newPayment.id,
          payload: {
            paymentId: newPayment.id,
            candidateId: newPayment.candidateId,
            amount: Number(newPayment.amount)
          }
        }
      });

      return newPayment;
    });

    return res.status(201).json({
      message: "Payment created and event saved to outbox",
      payment
    });
  } catch (error) {
    console.error("PAYMENT ERROR:", error);

    return res.status(500).json({
      message: "Payment creation failed"
    });
  }
});

// Simulated payment gateway callback
router.post("/callback", async (req, res) => {
  try {
    const { paymentId, status, providerTransactionId } = req.body;

    if (
      typeof paymentId !== "string" ||
      !paymentId.trim() ||
      !["SUCCESS", "FAILED"].includes(status) ||
      typeof providerTransactionId !== "string" ||
      !providerTransactionId.trim()
    ) {
      return res.status(400).json({
        message: "Valid paymentId, status and providerTransactionId are required"
      });
    }

    const payment = await prisma.payment.findUnique({
      where: { id: paymentId }
    });

    if (!payment) {
      return res.status(404).json({
        message: "Payment not found"
      });
    }

    if (payment.status === status) {
      if (payment.providerTransactionId !== providerTransactionId.trim()) {
        return res.status(409).json({
          message: "Transaction ID mismatch for an already processed callback",
          payment
        });
      }

      return res.status(200).json({
        message: "Callback already processed",
        payment
      });
    }

    if (payment.status !== "PENDING") {
      return res.status(409).json({
        message: "Payment already has a final status",
        payment
      });
    }

    const updated = await prisma.payment.updateMany({
      where: {
        id: paymentId,
        status: "PENDING"
      },
      data: {
        status,
        providerTransactionId: providerTransactionId.trim()
      }
    });

    if (updated.count === 0) {
      return res.status(409).json({
        message: "Payment was already processed"
      });
    }

    const result = await prisma.payment.findUnique({
      where: { id: paymentId }
    });

    return res.status(200).json({
      message: "Payment callback processed successfully",
      payment: result
    });
  } catch (error) {
    console.error("PAYMENT CALLBACK ERROR:", error);

    return res.status(500).json({
      message: "Payment callback processing failed"
    });
  }
});

// Create a refund request safely with row locking
router.post("/:id/refund", async (req, res) => {
  try {
    const paymentId = req.params.id;
    const { idempotencyKey } = req.body;

    const cleanKey =
      typeof idempotencyKey === "string" ? idempotencyKey.trim() : "";

    if (!cleanKey) {
      return res.status(400).json({
        message: "A valid idempotencyKey is required"
      });
    }

    const result = await prisma.$transaction(async (tx) => {
      // Lock the payment row to serialize refund requests
      const lockedPayment = await tx.$queryRaw<{ id: string }[]>`
        SELECT "id"
        FROM "Payment"
        WHERE "id" = ${paymentId}
        FOR UPDATE
      `;

      if (lockedPayment.length === 0) {
        throw new Error("PAYMENT_NOT_FOUND");
      }

      const payment = await tx.payment.findUnique({
        where: { id: paymentId }
      });

      if (!payment) {
        throw new Error("PAYMENT_NOT_FOUND");
      }

      // Check idempotency key inside the transaction
      const existingByKey = await tx.refund.findUnique({
        where: { idempotencyKey: cleanKey }
      });

      if (existingByKey) {
        if (existingByKey.paymentId !== paymentId) {
          throw new Error("IDEMPOTENCY_KEY_CONFLICT");
        }

        return {
          created: false,
          refund: existingByKey
        };
      }

      if (payment.status !== "SUCCESS") {
        throw new Error("PAYMENT_NOT_REFUNDABLE");
      }

      // Prevent multiple refunds for the same payment
      const existingRefund = await tx.refund.findUnique({
        where: { paymentId }
      });

      if (existingRefund) {
        throw new Error("REFUND_ALREADY_EXISTS");
      }

      const refund = await tx.refund.create({
        data: {
          paymentId,
          amount: payment.amount,
          idempotencyKey: cleanKey,
          status: "PENDING"
        }
      });

      return {
        created: true,
        refund
      };
    });

    return res.status(result.created ? 201 : 200).json({
      message: result.created
        ? "Refund request created successfully"
        : "Refund request already exists",
      refund: result.refund
    });
  } catch (error) {
    if (error instanceof Error) {
      if (error.message === "PAYMENT_NOT_FOUND") {
        return res.status(404).json({
          message: "Payment not found"
        });
      }

      if (error.message === "IDEMPOTENCY_KEY_CONFLICT") {
        return res.status(409).json({
          message: "Refund idempotency key already used for another payment"
        });
      }

      if (error.message === "PAYMENT_NOT_REFUNDABLE") {
        return res.status(409).json({
          message: "Only successful payments can be refunded"
        });
      }

      if (error.message === "REFUND_ALREADY_EXISTS") {
        return res.status(409).json({
          message: "A refund request already exists for this payment"
        });
      }
    }

    // Handle database unique constraint conflicts
    if (
      typeof error === "object" &&
      error !== null &&
      "code" in error &&
      error.code === "P2002"
    ) {
      return res.status(409).json({
        message: "Refund already exists or idempotency key is already used"
      });
    }

    console.error("REFUND ERROR:", error);

    return res.status(500).json({
      message: "Refund request creation failed"
    });
  }
});

// Simulated refund gateway callback
router.post("/refund-callback", async (req, res) => {
  try {
    const { refundId, status, providerRefundId } = req.body;

    if (
      typeof refundId !== "string" ||
      !refundId.trim() ||
      !["SUCCESS", "FAILED"].includes(status) ||
      typeof providerRefundId !== "string" ||
      !providerRefundId.trim()
    ) {
      return res.status(400).json({
        message: "Valid refundId, status and providerRefundId are required"
      });
    }

    const refund = await prisma.refund.findUnique({
      where: { id: refundId }
    });

    if (!refund) {
      return res.status(404).json({
        message: "Refund not found"
      });
    }

    if (refund.status === status) {
      if (refund.providerRefundId !== providerRefundId.trim()) {
        return res.status(409).json({
          message: "Provider refund ID mismatch for an already processed callback",
          refund
        });
      }

      return res.status(200).json({
        message: "Refund callback already processed",
        refund
      });
    }

    if (refund.status !== "PENDING") {
      return res.status(409).json({
        message: "Refund already has a final status",
        refund
      });
    }

    const result = await prisma.$transaction(async (tx) => {
      const updatedRefund = await tx.refund.updateMany({
        where: {
          id: refundId,
          status: "PENDING"
        },
        data: {
          status,
          providerRefundId: providerRefundId.trim()
        }
      });

      if (updatedRefund.count === 0) {
        throw new Error("REFUND_ALREADY_PROCESSED");
      }

      if (status === "SUCCESS") {
        const updatedPayment = await tx.payment.updateMany({
          where: {
            id: refund.paymentId,
            status: "SUCCESS"
          },
          data: {
            status: "REFUNDED"
          }
        });

        if (updatedPayment.count === 0) {
          throw new Error("PAYMENT_STATE_CONFLICT");
        }
      }

      return tx.refund.findUnique({
        where: { id: refundId }
      });
    });

    return res.status(200).json({
      message: "Refund callback processed successfully",
      refund: result
    });
  } catch (error) {
    console.error("REFUND CALLBACK ERROR:", error);

    if (error instanceof Error) {
      if (error.message === "REFUND_ALREADY_PROCESSED") {
        return res.status(409).json({
          message: "Refund was already processed"
        });
      }

      if (error.message === "PAYMENT_STATE_CONFLICT") {
        return res.status(409).json({
          message: "Payment state does not allow this refund"
        });
      }
    }

    return res.status(500).json({
      message: "Refund callback processing failed"
    });
  }
});

// Get payment details by ID
router.get("/:id", async (req, res) => {
  try {
    const payment = await prisma.payment.findUnique({
      where: { id: req.params.id },
      include: { refund: true }
    });

    if (!payment) {
      return res.status(404).json({
        message: "Payment not found"
      });
    }

    return res.status(200).json({
      message: "Payment details fetched successfully",
      payment
    });
  } catch (error) {
    console.error("PAYMENT FETCH ERROR:", error);

    return res.status(500).json({
      message: "Unable to fetch payment details"
    });
  }
});

export default router;
