import "dotenv/config";
import { performance } from "node:perf_hooks";
import prisma from "../src/db";

const API_URL = process.env.LOAD_TEST_API_URL ?? "http://localhost:5000";
const TOTAL_REQUESTS = 100;
const CONCURRENCY = 10;

interface Result {
  success: boolean;
  status: number;
  durationMs: number;
}

async function runLoadTest() {
  try {
    const records = await prisma.examResult.findMany({
      select: {
        examId: true,
        candidateId: true,
      },
      take: 100,
    });

    if (records.length === 0) {
      throw new Error("No exam results found.");
    }

    console.log("Starting result lookup load test...");
    console.log(`Target: ${API_URL}`);
    console.log(`Available result records: ${records.length}`);
    console.log(`Total requests: ${TOTAL_REQUESTS}`);
    console.log(`Concurrency: ${CONCURRENCY}`);

    const results: Result[] = [];
    let nextIndex = 0;

    async function lookupResult(index: number): Promise<Result> {
      const record = records[index % records.length];
      const startedAt = performance.now();

      try {
        const response = await fetch(
          `${API_URL}/api/results/${record.examId}/results/${record.candidateId}`
        );

        return {
          success: response.status === 200,
          status: response.status,
          durationMs: performance.now() - startedAt,
        };
      } catch (error) {
        console.error(`Request ${index + 1} failed:`, error);

        return {
          success: false,
          status: 0,
          durationMs: performance.now() - startedAt,
        };
      }
    }

    const startedAt = performance.now();

    async function worker() {
      while (true) {
        const index = nextIndex++;
        if (index >= TOTAL_REQUESTS) return;
        results.push(await lookupResult(index));
      }
    }

    await Promise.all(
      Array.from({ length: CONCURRENCY }, () => worker())
    );

    const totalDurationMs = performance.now() - startedAt;
    const successful = results.filter((r) => r.success);
    const failed = results.filter((r) => !r.success);

    const durations = results
      .map((r) => r.durationMs)
      .sort((a, b) => a - b);

    const average =
      durations.reduce((sum, value) => sum + value, 0) / durations.length;

    const percentile = (p: number) =>
      durations[
        Math.min(
          Math.ceil((p / 100) * durations.length) - 1,
          durations.length - 1
        )
      ];

    const statusCounts = results.reduce<Record<number, number>>(
      (counts, result) => {
        counts[result.status] = (counts[result.status] ?? 0) + 1;
        return counts;
      },
      {}
    );

    console.log("\n========== RESULT LOOKUP LOAD TEST ==========");
    console.log(`Total requests: ${TOTAL_REQUESTS}`);
    console.log(`Successful: ${successful.length}`);
    console.log(`Failed: ${failed.length}`);
    console.log(`Total duration: ${totalDurationMs.toFixed(2)} ms`);
    console.log(`Average response time: ${average.toFixed(2)} ms`);
    console.log(`P50 response time: ${percentile(50).toFixed(2)} ms`);
    console.log(`P95 response time: ${percentile(95).toFixed(2)} ms`);
    console.log(
      `Throughput: ${(successful.length / (totalDurationMs / 1000)).toFixed(2)} requests/sec`
    );
    console.log("HTTP status counts:", statusCounts);
    console.log("=============================================\n");

    if (failed.length > 0) {
      process.exitCode = 1;
    }
  } finally {
    await prisma.$disconnect();
  }
}

runLoadTest().catch((error) => {
  console.error("Load test failed:", error);
  process.exitCode = 1;
});