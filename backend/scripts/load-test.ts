
import "dotenv/config";
import { performance } from "node:perf_hooks";

const API_URL =
  process.env.LOAD_TEST_API_URL ?? "http://localhost:5000";

const TOTAL_REQUESTS = 100;
const CONCURRENCY = 10;

interface Result {
  success: boolean;
  status: number;
  durationMs: number;
}

async function registerCandidate(index: number): Promise<Result> {
  const startedAt = performance.now();

  try {
    const response = await fetch(`${API_URL}/api/candidates/register`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        fullName: `Load Test Candidate ${Date.now()}-${index}`,
        email: `load-${Date.now()}-${index}@example.com`,
        phone: `7${String(index).padStart(9, "0")}`,
        dateOfBirth: "2000-01-01",
        district: "LOADTEST",
        requiresAccessibility: false
      })
    });

    return {
      success: response.status === 201,
      status: response.status,
      durationMs: performance.now() - startedAt
    };
  } catch (error) {
    console.error(`Request ${index + 1} connection error:`, error);

    return {
      success: false,
      status: 0,
      durationMs: performance.now() - startedAt
    };
  }
}

async function runLoadTest() {
  const results: Result[] = [];
  let nextIndex = 0;

  console.log("Starting local candidate registration load test...");
  console.log(`Target: ${API_URL}`);
  console.log(`Total requests: ${TOTAL_REQUESTS}`);
  console.log(`Concurrency: ${CONCURRENCY}`);

  const startedAt = performance.now();

  async function worker() {
    while (true) {
      const index = nextIndex++;

      if (index >= TOTAL_REQUESTS) return;

      results.push(await registerCandidate(index));
    }
  }

  await Promise.all(
    Array.from({ length: CONCURRENCY }, () => worker())
  );

  const totalDurationMs = performance.now() - startedAt;
  const successful = results.filter((result) => result.success);
  const failed = results.filter((result) => !result.success);

  const durations = results
    .map((result) => result.durationMs)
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

  console.log("\n========== LOAD TEST RESULTS ==========");
  console.log(`Total requests: ${TOTAL_REQUESTS}`);
  console.log(`Successful: ${successful.length}`);
  console.log(`Failed: ${failed.length}`);
  console.log(`Total duration: ${totalDurationMs.toFixed(2)} ms`);
  console.log(`Average response time: ${average.toFixed(2)} ms`);
  console.log(`P50 response time: ${percentile(50).toFixed(2)} ms`);
  console.log(`P95 response time: ${percentile(95).toFixed(2)} ms`);
  console.log(
    `Throughput: ${(successful.length / (totalDurationMs / 1000)).toFixed(2)} successful requests/sec`
  );
  console.log("HTTP status counts:", statusCounts);
  console.log("=======================================\n");

  if (failed.length > 0) {
    process.exitCode = 1;
  }
}

runLoadTest().catch((error) => {
  console.error("Load test failed:", error);
  process.exitCode = 1;
});
