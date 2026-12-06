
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
              +----------+----------+
              |                     |
              v                     v
        Payment Worker       Admit Card Worker
              |                     |
              v                     v
       Payment Processing    PDF Generation
                                    |
                                    v
                                  MinIO
```

## Project Structure

```text
ParikshaHub/
|-- backend/
|   |-- prisma/
|   |-- src/
|   |   |-- routes/
|   |   |-- queues/
|   |   |-- workers/
|   |   |-- storage/
|   |   |-- validations/
|   |-- scripts/
|   |-- tests/
|   |-- package.json
|-- docs/
|   |-- solution.md
|   |-- openapi.yaml
|   |-- events.md
|   |-- operations.md
|-- frontend/
|-- workers/
|-- docker-compose.yml
|-- README.md
```

## Prerequisites

- Node.js
- npm
- Docker Desktop

## Local Setup

Clone the repository:

```bash
git clone https://github.com/divyagodasi/ParikshaHub.git
cd ParikshaHub
```

Start infrastructure:

```bash
docker compose up -d
```

Install backend dependencies:

```bash
cd backend
npm install
```

Configure the backend `.env` file with local PostgreSQL, Redis and MinIO settings.

Apply migrations and generate Prisma Client:

```bash
npx prisma migrate deploy
npx prisma generate
```

Initialize MinIO storage:

```bash
npx tsx src/storage/init-storage.ts
```

## Running the Services

Run each service in a separate terminal from the backend directory.

Backend API:

```bash
npm run dev
```

Outbox Worker:

```bash
npx tsx src/workers/outbox.worker.ts
```

Payment Worker:

```bash
npx tsx src/workers/payment.worker.ts
```

Admit Card Worker:

```bash
npx tsx src/workers/admit-card.worker.ts
```

Health endpoint:

```text
GET http://localhost:5000/health
```

## Testing

Run all automated tests:

```bash
npm test
```

Run assessment scenario tests:

```bash
npm run scenarios
```

Build the backend:

```bash
npm run build
```

Run the local load test:

```bash
npm run loadtest
```

### Verified Local Test Results

- Complete test suite: 9 test files passed, 21 tests passed.
- Assessment scenarios: 5 test files passed, 6 tests passed.
- TypeScript build: passed.

### Local Load Test

Candidate registration API was tested with 100 requests and concurrency of 10.

| Metric | Result |
|---|---:|
| Total requests | 100 |
| Successful | 100 |
| Failed | 0 |
| Total duration | 878.55 ms |
| Average response time | 82.71 ms |
| P50 response time | 16.29 ms |
| P95 response time | 667.42 ms |
| Throughput | 113.82 requests/sec |

These results are from a local development environment. They are not a production capacity guarantee or a 900,000-applicant load test.

## Assessment Scenarios

| Scenario | Implementation |
|---|---|
| 1. Payment callbacks | Duplicate callback protection and automated test |
| 2. Centre allocation | Capacity, accessibility and deterministic allocation tests |
| 4. Admit cards | Batch generation, PDF creation and MinIO storage |
| 7. Scan uploads | Batch tracking, duplicate detection and continuation |
| 10. Answer-key revision | Recalculation and result revision history |

## Scaling Approach

The current implementation is a scaled-down local demonstration.

For the full examination workload, the proposed approach includes:

- Multiple stateless API instances behind a load balancer.
- Horizontal scaling of workers based on queue depth.
- Database connection pooling, indexing and transaction monitoring.
- Object storage for uploaded scans and generated admit cards.
- Idempotent processing and retry policies.
- Monitoring API latency, errors, queue delays and database load.
- Staged load testing before production deployment.

## Known Scope Limitations

- No production deployment has been performed.
- The 900,000-applicant workload has not been load tested.
- Real payment gateway integration is not configured.
- Full scan-processing and evaluation pipeline is not verified.
- Production notification delivery is not implemented or verified.
- Worker crash-and-resume behaviour has not been fully load tested.

## Documentation

- `docs/solution.md` — Architecture and scaling approach.
- `docs/openapi.yaml` — API specification.
- `docs/events.md` — Event documentation.
- `docs/operations.md` — Operational procedures.
