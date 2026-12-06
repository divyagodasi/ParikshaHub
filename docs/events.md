
# ParikshaHub – Event Documentation

## 1. Overview

ParikshaHub uses event-driven and asynchronous processing for selected backend workflows.

PostgreSQL stores application records and transactional outbox events. Redis and BullMQ manage background jobs. MinIO stores generated admit cards and uploaded scan objects.

The current implementation includes payment processing, refund handling, centre allocation, admit-card generation, scan-batch tracking, and answer-key revision workflows.

## 2. payment.created

This event is created whenever a new payment is successfully saved.

### Event Structure

```json
{
  "eventType": "payment.created",
  "aggregateId": "payment-uuid",
  "payload": {
    "paymentId": "payment-uuid",
    "candidateId": "candidate-uuid",
    "amount": 500
  }
}
```

### Event Flow

1. Payment API creates a payment.
2. Payment API saves the event in the OutboxEvent table within the same database transaction.
3. Outbox Worker retrieves pending events.
4. Outbox Worker adds a job to the BullMQ payment queue.
5. The event status changes from PENDING to PROCESSED.
6. Payment Worker processes the queued job.

## 3. Outbox Event Status

| Status | Description |
|---|---|
| PENDING | Event is waiting to be published |
| PROCESSED | Event has been added to the queue |

## 4. Payment Job

The Payment Worker validates job data using the payment ID, candidate ID, and amount.

The worker does not directly mark a payment as successful. Payment status is updated through the payment callback API.

## 5. Retry and Failure Handling

- BullMQ retries failed jobs according to the configured retry policy.
- The Payment Worker uses up to three attempts with a fixed two-second backoff.
- Permanently failed jobs can be inspected through the failed-job API.
- A manual retry endpoint can enqueue a failed job again.
- Deterministic job IDs help prevent duplicate queue jobs.

## 6. Idempotency

Payment creation, refund creation, and payment callbacks include idempotency protections.

Repeated requests are handled without creating duplicate payment or refund records.

## 7. Other Implemented Workflows

### Centre Allocation

- Candidates are allocated using district preference and centre availability.
- Capacity and accessibility capacity are checked.
- Deterministic ordering and database constraints help prevent duplicate allocations.

### Admit Card Generation

- The API enqueues candidate admit-card generation jobs.
- The Admit Card Worker generates PDF files.
- Generated PDFs are stored in MinIO.
- Admit-card records track generation status and storage keys.

### Scan Batch Tracking

- Scan batches track expected and uploaded sheets.
- Uploaded sheet content is stored in MinIO.
- SHA-256 checksums help detect duplicate uploads.
- Batch status and missing-sheet information can be retrieved through the API.

### Answer-Key Revision and Results

- Answer-key revisions are stored sequentially.
- Publishing a revision triggers result calculation.
- Previous results are preserved in revision history.
- Dropped questions are excluded from the scoring denominator.

These workflows are currently implemented through their respective APIs, database transactions, and worker/storage components. They are not all published through the transactional Outbox mechanism.

## 8. Recovery and Delivery Guarantees

If the Outbox Worker stops, pending events remain stored in PostgreSQL.

After the worker restarts, it polls the database and processes pending events.

The queue and database are separate systems, so this design does not claim distributed exactly-once delivery. Consumers must remain safe when jobs are delivered more than once.

The current implementation demonstrates selected retry, duplicate-prevention, and recovery workflows. Full production failure recovery has not been verified.
