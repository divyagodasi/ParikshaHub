import prisma from "./db";

async function main() {
  const candidates = await prisma.candidate.findMany({
    where: {
      allocation: { isNot: null },
      payments: {
        some: {
          status: "SUCCESS",
          refund: { isNot: { status: "SUCCESS" } },
        },
      },
    },
    select: {
      id: true,
      fullName: true,
      phone: true,
      admitCard: {
        select: {
          status: true,
          cardNumber: true,
        },
      },
    },
    take: 10,
  });

  console.log("Eligible candidates:", candidates.length);
  console.dir(candidates, { depth: null });
}

main()
  .catch(console.error)
  .finally(async () => {
    await prisma.$disconnect();
  });