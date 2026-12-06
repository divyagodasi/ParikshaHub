import prisma from "./db";

async function main() {
  const results = await prisma.examResult.findMany({
    select: {
      examId: true,
      candidateId: true,
    },
    take: 10,
  });

  console.log("Existing result records:", results.length);
  console.dir(results, { depth: null });
}

main()
  .catch(console.error)
  .finally(async () => {
    await prisma.$disconnect();
  });