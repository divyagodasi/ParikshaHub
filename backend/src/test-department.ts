import { departmentQueue } from "./queues/department.queue";

async function main() {
  await departmentQueue.add(
    "test-department-failure",
    {
      candidateId: "test-candidate-failure-001",
      departmentId: "test-department-001",
      result: "PASSED",
      simulateFailure: true,
    },
    {
      jobId: `test-department-failure-${Date.now()}`,
      attempts: 1,
    }
  );

  console.log("Department failure test job enqueued.");
  await departmentQueue.close();
}

main().catch(console.error);