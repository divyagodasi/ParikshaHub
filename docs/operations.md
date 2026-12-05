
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
- MinIO-compatible object storage on port 9000

## 3. Start Backend

Open a terminal and navigate to the backend directory:

```powershell
cd backend
npm install
npm run dev
```

Backend URL:

```text
http://localhost:5000
```

Health check:

```text
http://localhost:5000/health
```

## 4. Start Workers

Open separate terminals in the backend directory.

Start the Outbox Worker:

```powershell
npx tsx src/workers/outbox.worker.ts
```

Start the Payment Worker:

```powershell
npx tsx src/workers/payment.worker.ts
```

## 5. Run Automated Tests

From the backend directory:

```powershell
npm test
```

Run TypeScript validation:

```powershell
npx tsc --noEmit
```

## 6. Monitor Background Jobs

The Outbox Worker logs pending event processing.

The Payment Worker logs payment job processing and failures.

Failed jobs can be inspected using the failed-job queue and retried through:

```text
POST /api/failed-jobs/{jobId}/retry
```

## 7. Recovery Procedure

If the Outbox Worker stops:

1. Pending events remain in PostgreSQL.
2. Restart the Outbox Worker.
3. The worker polls pending events.
4. Jobs are added to the payment queue.

If a payment job permanently fails:

1. Inspect the failed queue.
2. Identify the failed job.
3. Use the retry API when appropriate.
4. Verify the job's final state.

## 8. Stop Infrastructure

From the project root directory:

```powershell
docker compose down
```

This stops the containers. Persistent PostgreSQL and object storage volumes are retained.
