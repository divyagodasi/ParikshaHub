# ParikshaHub – Solution Design

## 1. Project Overview

ParikshaHub is a scaled-down examination management platform demonstrating candidate registration, payment and refund processing, centre allocation, admit-card generation, scan tracking, and result recalculation.

The implementation focuses on data consistency, idempotency, asynchronous processing, fault handling, and traceable result revisions.

## 2. Technology Stack

- Node.js, Express.js, TypeScript
- PostgreSQL and Prisma
- Redis and BullMQ
- MinIO object storage
- PDFKit
- Zod
- Vitest and Supertest
- Docker Compose

## 3. Architecture

The platform contains:

- Candidate, Payment, Refund and Allocation APIs.
- Admit Card API and background worker.
- Scan API and Scanning Hub simulator worker.
- Result API and result recalculation workflow.
- Transactional Outbox worker.
- Payment worker.
- SMS and WhatsApp notification simulator.
- Department endpoint simulator.
- PostgreSQL, Redis/BullMQ and MinIO.

Workers communicate asynchronously through Redis-backed BullMQ queues.

## 4. Transactional Outbox

Payment creation and outbox event creation happen in the same database transaction.

1. Payment record is created.
2. Payment-created event is stored in the outbox.
3. Outbox worker reads pending events.
4. A BullMQ job is created.
5. The outbox event is marked processed.

This reduces inconsistencies between database transactions and background job publishing.

## 5. Idempotency and Data Consistency

Implemented mechanisms include:

- Payment and refund idempotency.
- Duplicate payment callback protection.
- Unique constraints for allocations and admit cards.
- Centre capacity and accessibility validation.
- SHA-256 scan checksum validation and duplicate detection.
- Sequential answer-key revisions.
- Transactional result recalculation and revision history.
- Bounded retry for allocation serialization conflicts.

## 6. Workers and Simulators

The project includes:

- Outbox worker for event publishing.
- Payment worker for asynchronous payment processing.
- Admit-card worker for PDF generation.
- Notification worker simulating SMS and WhatsApp vendors.
- Scanning Hub worker simulating scan-sheet receipt.
- Department worker simulating result submission to a department endpoint.

The notification, scanning and department simulators support failure injection through `simulateFailure`.

Normal processing and injected failures were verified through worker logs.

These are local simulations, not real external vendor integrations.

## 7. Failure Handling

- BullMQ retry and failure handling.
- Failed payment job tracking and manual retry endpoint.
- Persistent outbox events.
- Bounded allocation transaction retries.
- Scan duplicate detection and missing-sheet tracking.
- Simulator failure injection for notification, scanning and department workers.

## 8. Database and Storage

PostgreSQL stores candidates, payments, refunds, outbox events, centres, allocations, admit cards, scan batches, exams, questions, answers, results and revision history.

MinIO stores generated admit-card PDFs and uploaded scan objects.

## 9. Automated Testing

Assessment scenario coverage:

- Scenario 1: Payment callback idempotency.
- Scenario 2: Centre allocation and capacity constraints.
- Scenario 4: Admit-card generation.
- Scenario 7: Scan-batch recovery and duplicate detection.
- Scenario 10: Answer-key revision and result recalculation.

Latest verified scenario run:
- 5 scenario test files passed.
- 6 tests passed.

## 10. Result Lookup Load Test

A local result lookup load test was executed against the running API.

Configuration:
- Total requests: 100
- Concurrency: 10
- Existing result records used: 8

Measured results:
- Successful requests: 100
- Failed requests: 0
- Average response time: 166.53 ms
- P50: 37.91 ms
- P95: 1296.89 ms
- Throughput: 58.49 requests/second
- HTTP status: 200 for all requests

These measurements represent a local scaled-down test, not the full target workload.

## 11. Limitations and Scaling Approach

- No production deployment has been performed.
- Real payment gateway integration is not configured.
- SMS and WhatsApp are simulated, not real deliveries.
- Scanning Hub and Department endpoints are simulated.
- The 900,000-applicant workload has not been tested.
- Full production crash recovery and large-scale resilience are not verified.

Proposed scaling approach:

- Multiple stateless API instances behind a load balancer.
- Horizontal worker scaling based on queue depth.
- Database connection pooling and indexing.
- Object storage for generated and uploaded files.
- Monitoring API latency, errors, queue delays and database performance.
- Staged load testing before production deployment.