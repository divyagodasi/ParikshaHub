
import { Worker } from "bullmq";
import redisConnection from "../redis";
import prisma from "../db";
import { generateAdmitCardPdf } from "../storage/admit-card-pdf.service";
import { uploadAdmitCardPdf } from "../storage/admit-card-storage.service";
import { notificationQueue } from "../queues/notification.queue";

async function enqueueNotifications(
  candidateId: string,
  phone: string,
  cardNumber: string
) {
  const message = `Your ParikshaHub admit card ${cardNumber} has been generated.`;

  await notificationQueue.addBulk([
    {
      name: "send-sms",
      data: {
        candidateId,
        phone,
        message,
        channel: "SMS"
      },
      opts: {
        jobId: `sms-${candidateId}`,
        attempts: 3,
        backoff: { type: "fixed", delay: 2000 },
        removeOnComplete: false
      }
    },
    {
      name: "send-whatsapp",
      data: {
        candidateId,
        phone,
        message,
        channel: "WHATSAPP"
      },
      opts: {
        jobId: `whatsapp-${candidateId}`,
        attempts: 3,
        backoff: { type: "fixed", delay: 2000 },
        removeOnComplete: false
      }
    }
  ]);
}

const admitCardWorker = new Worker(
  "admit-card-queue",
  async (job) => {
    const { candidateId } = job.data;

    if (typeof candidateId !== "string" || !candidateId.trim()) {
      throw new Error("Invalid candidateId in admit-card job");
    }

    const candidate = await prisma.candidate.findUnique({
      where: { id: candidateId },
      include: {
        payments: {
          include: { refund: true }
        },
        allocation: {
          include: { centre: true }
        },
        admitCard: true
      }
    });

    if (!candidate) {
      throw new Error(`Candidate not found: ${candidateId}`);
    }

    const hasValidPayment = candidate.payments.some(
      (payment) =>
        payment.status === "SUCCESS" &&
        payment.refund?.status !== "SUCCESS"
    );

    if (!hasValidPayment) {
      throw new Error("Candidate does not have a valid successful payment");
    }

    if (!candidate.allocation) {
      throw new Error("Candidate has no examination centre allocation");
    }

    if (candidate.admitCard?.status === "GENERATED") {
      await enqueueNotifications(
        candidateId,
        candidate.phone,
        candidate.admitCard.cardNumber!
      );

      return {
        message: "Admit card already generated; notifications queued",
        candidateId,
        cardNumber: candidate.admitCard.cardNumber
      };
    }

    const cardNumber = `PH-${candidate.id.replace(/-/g, "").toUpperCase()}`;

    const admitCard = await prisma.admitCard.upsert({
      where: { candidateId },
      create: {
        candidateId,
        cardNumber,
        status: "PENDING"
      },
      update: {
        cardNumber,
        status: "PENDING"
      }
    });

    const pdfBuffer = await generateAdmitCardPdf({
      cardNumber,
      candidateId,
      fullName: candidate.fullName,
      district: candidate.district,
      centreName: candidate.allocation.centre.name,
      centreDistrict: candidate.allocation.centre.district,
      shift: candidate.allocation.shift
    });

    const storageKey = await uploadAdmitCardPdf(
      candidateId,
      pdfBuffer
    );

    await prisma.admitCard.update({
      where: { id: admitCard.id },
      data: {
        status: "GENERATED",
        storageKey,
        generatedAt: new Date()
      }
    });

    await enqueueNotifications(
      candidateId,
      candidate.phone,
      cardNumber
    );

    console.log(`Admit card generated: ${cardNumber}`);

    return {
      candidateId,
      cardNumber,
      storageKey,
      status: "GENERATED",
      notificationsQueued: true
    };
  },
  {
    connection: redisConnection,
    concurrency: 10
  }
);

admitCardWorker.on("completed", (job) => {
  console.log(`Admit-card job ${job.id} completed`);
});

admitCardWorker.on("failed", async (job, error) => {
  console.error(`Admit-card job ${job?.id} failed:`, error.message);

  if (job && job.attemptsMade >= (job.opts.attempts ?? 1)) {
    const candidateId = job.data?.candidateId;

    if (typeof candidateId === "string") {
      try {
        await prisma.admitCard.updateMany({
          where: {
            candidateId,
            status: "PENDING"
          },
          data: { status: "FAILED" }
        });
      } catch (dbError) {
        console.error("Failed to update admit-card status:", dbError);
      }
    }
  }
});

console.log("Admit Card Worker is running...");
