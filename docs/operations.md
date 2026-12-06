
# ParikshaHub – Operations Guide

## 1. Prerequisites

Install the following:

- Node.js
- npm
- Docker Desktop
- Git

## 2. Start Infrastructure

From the project root directory, run:

```powershell
docker compose up -d
```

This starts:

- PostgreSQL on port 5432
- Redis on port 6379
- MinIO object storage on ports 9000 and 9001

Ensure the backend `.env` file contains the required PostgreSQL, Redis, and MinIO configuration.

## 3. Install Dependencies and Initialize Storage

Navigate to the backend directory:

```powershell
cd backend
npm install
```

Apply database migrations and generate Prisma Client:

```powershell
npx prisma migrate deploy
npx prisma generate
```

Initialize the MinIO bucket:

```powershell
npx tsx src/storage/init-storage.ts
```

## 4. Start Backend

```powershell
npm run dev
```

Backend URL:

```text
http://localhost:5000
```

Health check:

```text
GET http://localhost:5000/health
```

## 5. Start Background Workers

Open separate terminals in the backend directory.

Outbox Worker:

```powershell
npx tsx src/workers/outbox.worker.ts
```

Payment Worker:

```powershell
npx tsx src/workers/payment.worker.ts
```

Admit Card Worker:

```powershell
npx tsx src/workers/admit-card.worker.ts
```

## 6. Run Automated Tests

Run the complete test suite:

```powershell
npm test
```

Run the assessment scenario tests:

```powershell
npm run scenarios
```

Build the backend:

```powershell
npm run build
```

Run the local candidate registration load test while the backend is running:

```powershell
npm run loadtest
```

The load test uses synthetic candidate registrations and writes test records to the local database.

## 7. Monitor Background Jobs

The Outbox Worker logs pending event processing.

The Payment Worker logs payment job processing and failures.

The Admit Card Worker logs PDF generation and job completion or failure.

To retrieve failed payment jobs:

```text
GET /api/failed-jobs
```

To retry a specific failed job:

```text
POST /api/failed-jobs/{jobId}/retry
```

Replace `{jobId}` with the actual failed job ID.

## 8. Recovery Procedure

If the Outbox Worker stops:

1. Pending events remain stored in PostgreSQL.
2. Restart the Outbox Worker.
3. The worker polls pending events.
4. Jobs are added to the payment queue.

If a payment job permanently fails:

1. Retrieve failed jobs using `GET /api/failed-jobs`.
2. Identify the failed job using its ID.
3. Use the retry endpoint when appropriate.
4. Verify the final state using worker logs and the failed-jobs endpoint.

## 9. Stop Infrastructure

From the project root directory:

```powershell
docker compose down
```

This stops the containers. Persistent PostgreSQL and object storage volumes are retained unless explicitly removed.

## 10. Operational Limitations

- The platform is a local development demonstration, not a production deployment.
- Real payment gateway integration is not configured.
- The 900,000-applicant workload has not been tested.
- Full production crash recovery and monitoring are not verified.
