
# ParikshaHub

A recruitment examination management platform backend built with Node.js, Express, TypeScript, PostgreSQL, Prisma, Redis, and BullMQ.

## Project Overview

ParikshaHub provides backend APIs and asynchronous processing for candidate registration, payment management, refunds, and background job processing.

The project demonstrates event-driven architecture, transactional outbox, idempotency, retry handling, and failed-job recovery.

## Technology Stack

| Technology | Purpose |
|---|---|
| Node.js | Runtime |
| Express.js | Backend API |
| TypeScript | Type safety |
| PostgreSQL | Relational database |
| Prisma | Database ORM |
| Redis | Queue storage |
| BullMQ | Background jobs |
| Docker Compose | Infrastructure |
| Vitest | Automated testing |
| Supertest | API testing |

## Implemented Features

- Candidate registration and CRUD APIs
- Candidate input validation using Zod
- Payment creation with idempotency
- Payment gateway callback handling
- Refund creation and callback handling
- Duplicate payment and refund prevention
- Transactional Outbox pattern
- Background payment processing
- Automatic job retries
- Failed job queue and manual retry API
- Automated API and Outbox tests

## Architecture

```text
Candidate / Client
       |
       v
   Express API
       |
       v
   PostgreSQL
       |
       v
   Outbox Worker
       |
       v
   Redis / BullMQ
       |
       v
   Payment Worker
       |
       v
Payment Processing
```

Payment gateway callbacks update payment status through the API.

## Project Structure

```text
ParikshaHub/
|
|-- backend/
|   |-- prisma/
|   |-- src/
|   |   |-- routes/
|   |   |-- queues/
|   |   |-- workers/
|   |   |-- validations/
|   |   |-- app.ts
|   |   |-- server.ts
|   |   |-- db.ts
|   |   |-- redis.ts
|   |
|   |-- tests/
|   |-- package.json
|
|-- frontend/
|-- workers/
|-- docs/
|   |-- solution.md
|   |-- openapi.yaml
|   |-- events.md
|   |-- operations.md
|
|-- docker-compose.yml
|-- README.md
```

## Prerequisites

- Node.js
- npm
- Docker Desktop

## Setup

Clone the repository:

```bash
git clone https://github.com/divyagodasi/ParikshaHub.git
cd ParikshaHub
```

Start infrastructure:

```bash
docker compose up -d
```

Navigate to backend:

```bash
cd backend
npm install
```

Configure the backend `.env` file with the PostgreSQL connection string.

Apply database migrations and generate Prisma Client:

```bash
npx prisma migrate deploy
npx prisma generate
```

Start backend:

```bash
npm run dev
```

Start the Outbox Worker in a separate terminal:

```bash
npx tsx src/workers/outbox.worker.ts
```

Start the Payment Worker in another terminal:

```bash
npx tsx src/workers/payment.worker.ts
```

## Testing

Run automated tests:

```bash
npm test
```

Run TypeScript validation:

```bash
npx tsc --noEmit
```

Latest local test result:

- 4 test files passed
- 15 tests passed

## API Documentation

Detailed API documentation is available in:

- `docs/openapi.yaml`
- `docs/solution.md`
- `docs/events.md`
- `docs/operations.md`

Backend health endpoint:

```text
GET http://localhost:5000/health
```

## Current Scope and Future Work

The current implementation focuses on candidate APIs, payment and refund processing, background workers, and failure recovery.

Future improvements include:

- Examination centre allocation
- Admit card generation
- Document upload and scanning
- Answer sheet evaluation
- Result publication
- Notification services
- Monitoring and distributed tracing
- Frontend integration
