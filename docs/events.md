
# ParikshaHub – Event Documentation

## 1. Overview

ParikshaHub uses an event-driven approach for asynchronous payment processing.

PostgreSQL stores outbox events, and BullMQ with Redis manages background jobs.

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

The payment worker validates the payment job using the payment ID, candidate ID, and amount.

The worker does not directly mark the payment as successful. The payment gateway callback updates the payment status.

## 5. Retry and Failure Handling

- BullMQ retries failed jobs up to three attempts.
- A fixed two-second backoff is configured.
- Permanently failed jobs are moved to the failed payment queue.
- Failed jobs can be manually retried through the failed-job API.
- Deterministic job IDs help prevent duplicate queue jobs.

## 6. Idempotency

Payment creation, refund creation, and gateway callbacks include idempotency protections.

Repeated requests are handled without creating duplicate payment or refund records.

## 7. Recovery

If the Outbox Worker stops, pending events remain stored in PostgreSQL.

After the worker restarts, it polls the database and processes pending events.

The queue and database are separate systems, so this design does not claim distributed exactly-once delivery. Consumers must remain safe when jobs are delivered more than once.
