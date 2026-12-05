
# ParikshaHub – Solution Design

## 1. Project Overview

ParikshaHub is a government recruitment examination management platform designed to manage candidate registration, payments, refunds, and background payment processing.

The backend is built using Node.js, Express, TypeScript, PostgreSQL, Prisma, Redis, and BullMQ.

## 2. Technology Stack

- Backend: Node.js, Express.js, TypeScript
- Database: PostgreSQL
- ORM: Prisma
- Queue: BullMQ
- Message Broker: Redis
- Testing: Vitest and Supertest
- Containerization: Docker Compose

## 3. Architecture

The backend follows a modular architecture.

Main components:

- Candidate API – manages candidate registration and candidate records.
- Payment API – creates payments, processes payment callbacks, and manages refunds.
- Payment Worker – processes payment jobs asynchronously.
- Outbox Worker – reads pending events from PostgreSQL and publishes jobs to BullMQ.
- Redis – stores and manages background job queues.
- PostgreSQL – stores candidates, payments, refunds, and outbox events.

## 4. Transactional Outbox Pattern

When a payment is created:

1. A database transaction creates the payment record.
2. The same transaction creates a payment.created outbox event.
3. The Outbox Worker reads pending events.
4. The worker publishes payment jobs to BullMQ.
5. After successful queue insertion, the event is marked PROCESSED.

This prevents payment creation and event recording from becoming separate database operations.

## 5. Idempotency

Idempotency keys are used to prevent duplicate payment and refund creation.

- Repeated payment requests with the same key return the existing payment.
- Repeated refund requests with the same key return the existing refund.
- Reusing a key with conflicting details is rejected.

Payment and refund callbacks are also handled idempotently.

## 6. Failure Handling and Recovery

BullMQ retry configuration supports up to three attempts with a fixed two-second backoff.

Permanently failed payment jobs are moved to a failed queue.

A manual retry API allows failed jobs to be retried.

The Outbox Worker polls PostgreSQL for pending events. If it is stopped, pending events remain available and can be processed after the worker restarts.

## 7. Database Design

Main database models:

- Candidate
- Payment
- Refund
- OutboxEvent

Payment and refund records use status fields to track their lifecycle.

OutboxEvent stores event type, aggregate ID, payload, processing status, attempts, and error information.

## 8. Testing

Automated tests are implemented using Vitest and Supertest.

Current test coverage includes:

- Health API
- Candidate API validation
- Payment API validation
- Payment idempotency
- Refund idempotency
- Refund validation
- Transactional Outbox event creation

Current test result: 15 tests passed across 4 test files.

TypeScript validation also passes using `npx tsc --noEmit`.

## 9. Limitations and Future Improvements

- Implement remaining examination centre allocation workflows.
- Add admit card generation and document upload processing.
- Implement answer sheet scanning and evaluation workflows.
- Add notification services with SMS and WhatsApp fallback.
- Add monitoring, structured logging, and distributed tracing.
- Add integration and load tests for large-scale workloads.
