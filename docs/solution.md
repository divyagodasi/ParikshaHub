
# ParikshaHub – Solution Design

## 1. Project Overview

ParikshaHub is a scaled-down recruitment examination management platform demonstrating candidate registration, payment and refund processing, centre allocation, admit-card generation, scan-batch tracking, and answer-key revision workflows.

The backend uses Node.js, Express, TypeScript, PostgreSQL, Prisma, Redis, BullMQ, and MinIO.

The design focuses on data consistency, idempotency, asynchronous processing, retry handling, and traceable result revisions.

## 2. Technology Stack

- Backend: Node.js, Express.js, TypeScript
- Database: PostgreSQL
- ORM: Prisma
- Queue: BullMQ
- Message Broker: Redis
- Object Storage: MinIO
- PDF Generation: PDFKit
- Validation: Zod
- Testing: Vitest and Supertest
- Containerization: Docker Compose

## 3. Architecture

The platform follows a modular backend architecture.

Main components:

- Candidate API – manages candidate registration and records.
- Payment and Refund APIs – manage payment creation, callbacks, and refunds.
- Allocation API – allocates candidates to examination centres while respecting capacity and accessibility constraints.
- Admit Card API and Worker – enqueue generation requests and generate PDF admit cards.
- Scan API – tracks scan batches, uploaded sheets, checksums, and missing sheets.
- Result API – manages exams, candidate answers, answer-key revisions, and result recalculation.
- Outbox Worker – publishes pending database events to BullMQ.
- Payment Worker – processes payment jobs asynchronously.
- PostgreSQL – stores application and examination data.
- Redis/BullMQ – manages background jobs.
- MinIO – stores generated admit cards and uploaded scan objects.

## 4. Transactional Outbox and Background Processing

When a payment is created:

1. A database transaction creates the payment record.
2. The same transaction creates a payment-created outbox event.
3. The Outbox Worker reads pending events.
4. The worker publishes corresponding jobs to BullMQ.
5. After successful queue insertion, the event is marked processed.

This reduces the risk of payment records and event publication becoming inconsistent.

BullMQ workers process background jobs with configured retry and failure handling.

## 5. Idempotency and Data Consistency

The implementation includes:

- Idempotency protection for payment and refund creation.
- Duplicate payment callback protection.
- Unique constraints for candidate allocation and admit-card records.
- Deterministic allocation ordering.
- Capacity and accessibility capacity validation.
- Duplicate scan upload detection using SHA-256 checksums.
- Sequential answer-key revisions.
- Transactional result recalculation and revision history.

## 6. Failure Handling and Recovery

- Background jobs use retry policies.
- Failed payment jobs can be listed through an API.
- A manual retry endpoint can enqueue a failed job again.
- Outbox events remain stored in PostgreSQL until processed.
- Allocation transactions use bounded retries for serialization conflicts.
- Scan batches track uploaded and missing sheets.

These mechanisms demonstrate selected failure-handling workflows. Full production crash-recovery and large-scale resilience have not been verified.

## 7. Database and Storage Design

The database includes models for:

- Candidates
- Payments and refunds
- Outbox events
- Examination centres and allocations
- Admit cards
- Scan batches and scan sheets
- Exams and questions
- Answer-key revisions
- Candidate answers
- Exam results and result revision history

PostgreSQL stores structured application data. MinIO stores generated PDF admit cards and uploaded scan objects.

## 8. Testing and Verification

Automated tests use Vitest and Supertest.

Assessment scenario coverage:

- Scenario 1: Payment callback idempotency.
- Scenario 2: Centre allocation, capacity, and accessibility constraints.
- Scenario 4: Admit-card batch generation workflow.
- Scenario 7: Scan-batch upload tracking and duplicate detection.
- Scenario 10: Answer-key revision and result recalculation.

Latest verified results:

- Complete test suite: 9 test files passed, 21 tests passed.
- Assessment scenarios: 5 test files passed, 6 tests passed.
- TypeScript production build: passed.

A local admit-card PDF was generated and its MinIO object was verified.

## 9. Limitations and Scaling Approach

The current implementation is a scaled-down local demonstration.

- No production deployment has been performed.
- The 900,000-applicant workload has not been load tested.
- Real payment gateway integration is not configured.
- Full scan-processing and evaluation pipeline is not verified.
- Production notification delivery is not implemented or verified.
- Worker crash-and-resume behaviour has not been fully load tested.

For the full target workload, the proposed scaling approach includes:

- Multiple stateless API instances behind a load balancer.
- Horizontal worker scaling based on queue depth.
- Database connection pooling, indexing, and transaction monitoring.
- Object storage for scans and generated admit cards.
- Idempotent processing and retry policies.
- Monitoring API latency, errors, queue delays, and database load.
- Staged load testing before production deployment.
