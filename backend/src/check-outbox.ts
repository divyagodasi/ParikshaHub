
import prisma from "./db";

async function checkOutbox() {
  try {
    const events = await prisma.outboxEvent.findMany({
      orderBy: {
        createdAt: "desc"
      },
      take: 5
    });

    console.log("Outbox Events:", events);
  } catch (error) {
    console.error("Outbox check failed:", error);
  } finally {
    await prisma.$disconnect();
  }
}

checkOutbox();
