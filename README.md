# ParikshaHub

A scaled-down examination management platform built using Node.js, Express, TypeScript, PostgreSQL, Prisma, Redis, BullMQ and MinIO.

## Project Overview

ParikshaHub demonstrates backend workflows for a large-scale recruitment examination system, including candidate registration, payments, refunds, centre allocation, admit-card generation, scan-batch tracking and result revisions.

The project focuses on reliable processing, idempotency, asynchronous jobs, data consistency and failure recovery.

## Technology Stack

| Technology | Purpose |
|---|---|
| Node.js | Runtime |
| Express.js | Backend API |
| TypeScript | Type safety |
| PostgreSQL | Relational database |
| Prisma | Database ORM |
| Redis | Queue storage |
| BullMQ | Background job processing |
| MinIO | Object storage |
| PDFKit | PDF generation |
| Docker Compose | Local infrastructure |
| Vitest | Automated testing |
| Supertest | API testing |

## Implemented Features

### Candidate and Payment Management
- Candidate registration and CRUD APIs
- Input validation
- Payment creation and callback handling
- Refund creation and callback handling
- Duplicate callback protection
- Transactional Outbox pattern
- Background payment processing
- Failed-job listing and retry endpoint

### Examination Centre Allocation
- District-based centre allocation
- Centre capacity validation
- Accessibility capacity tracking
- Deterministic allocation ordering
- Duplicate allocation prevention
- Serializable database transactions with bounded retries

### Admit Card Generation
- Paginated batch generation requests
- Background processing using BullMQ
- PDF generation using PDFKit
- MinIO storage
- Deterministic card numbers
- Existing generated-card checks

### Scan Batch Tracking
- Scan batch creation
- Individual sheet upload tracking
- SHA-256 checksum-based duplicate detection
- MinIO object storage
- Missing-sheet tracking
- Upload continuation support

### Answer-Key Revision and Results
- Exam and question creation
- Candidate answer submission
- Sequential answer-key revisions
- Dropped-question handling
- Result recalculation
- Result revision history

## Architecture

```text
                 Candidate / Client
                         |
                         v
                    Express API
                         |
             +-----------+-----------+
             |           |           |
             v           v           v
         PostgreSQL    Redis       MinIO
             |           |
             v           v
        Outbox Worker   BullMQ
                         |
          +--------------+----------------+
          |          |          |          |
          v          v          v          v
       Payment    Admit Card  Scanning  Notification
       Worker      Worker      Worker
          |          |          |
          v          v          v
      Department  Notification  Other
        Worker      Worker     Services
``n
## Local Setup
Run from project root: `docker compose up --build -d`

## Build and Tests
Run inside backend: `npm run build`, `npm test`, `npm run scenarios`, `npm run loadtest`.

Verified: Build passed; 21 tests passed; 6 scenario tests passed.

## Load Test Results
- Requests: 100; successful: 100; failed: 0
- Concurrency: 10
- Average: 121 ms; P50: 49.03 ms; P95: 689.75 ms
- Throughput: 78.59 requests/sec

## Scenario Coverage
Scenarios tested: 1, 2, 4, 7 and 10. Note: selected automated tests, not a separate live fault-injection runner.

## Documentation
- docs/solution.md
- docs/openapi.yaml
- docs/events.md
- docs/operations.md

## Deployment
Local Docker Compose. Public deployment: Not deployed.

## Walkthrough Video
To be added.
