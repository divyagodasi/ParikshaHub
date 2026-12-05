import { paymentQueue } from "./queues/payment.queue";

async function checkJob() {
  const job = await paymentQueue.getJob(
    "c1f32142-a288-4bbb-a925-e61e60aa977c"
  );

  if (!job) {
    console.log("Job not found");
  } else {
    console.log("Job ID:", job.id);
    console.log("Job State:", await job.getState());
    console.log("Attempts Made:", job.attemptsMade);
    console.log("Job Data:", job.data);
    console.log("Job Options:", job.opts);
  }

  await paymentQueue.close();
}

checkJob().catch(console.error);