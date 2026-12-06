
import { describe, it, expect } from "vitest";
import request from "supertest";
import app from "../src/app";
import prisma from "../src/db";

describe("Scenario 7: Scan upload recovery and duplicate protection", () => {
  it("should resume an interrupted batch and ignore duplicate sheet uploads", async () => {
    const suffix = `${Date.now()}-${Math.floor(Math.random() * 100000)}`;

    // Create a batch with three sheets.
    const createResponse = await request(app)
      .post("/api/scans/batches")
      .send({
        batchKey: `SCAN-BATCH-${suffix}`,
        totalSheets: 3
      });

    expect(createResponse.status).toBe(201);

    const batchId = createResponse.body.batch.id;

    // Upload the first sheet.
    const firstFile = Buffer.from("sample scan sheet one").toString("base64");

    const firstUpload = await request(app)
      .put(`/api/scans/batches/${batchId}/sheets/1`)
      .send({ fileBase64: firstFile });

    expect(firstUpload.status).toBe(201);
    expect(firstUpload.body.uploadedSheets).toBe(1);

    // Simulate retrying the same sheet after an interrupted request.
    const duplicateUpload = await request(app)
      .put(`/api/scans/batches/${batchId}/sheets/1`)
      .send({ fileBase64: firstFile });

    expect(duplicateUpload.status).toBe(200);
    expect(duplicateUpload.body.duplicate).toBe(true);

    // Repeating batch creation with the same key must return the same batch.
    const repeatedBatch = await request(app)
      .post("/api/scans/batches")
      .send({
        batchKey: `SCAN-BATCH-${suffix}`,
        totalSheets: 3
      });

    expect(repeatedBatch.status).toBe(200);
    expect(repeatedBatch.body.batch.id).toBe(batchId);

    // Resume by uploading the remaining sheets.
    for (const sheetNumber of [2, 3]) {
      const file = Buffer.from(`sample scan sheet ${sheetNumber}`).toString("base64");

      const upload = await request(app)
        .put(`/api/scans/batches/${batchId}/sheets/${sheetNumber}`)
        .send({ fileBase64: file });

      expect(upload.status).toBe(201);
    }

    // Verify that all three sheets are tracked exactly once.
    const statusResponse = await request(app)
      .get(`/api/scans/batches/${batchId}`);

    expect(statusResponse.status).toBe(200);
    expect(statusResponse.body.uploadedCount).toBe(3);
    expect(statusResponse.body.missingSheets).toEqual([]);

    const databaseSheets = await prisma.scanSheet.findMany({
      where: { batchId }
    });

    expect(databaseSheets).toHaveLength(3);

    const batch = await prisma.scanBatch.findUnique({
      where: { id: batchId }
    });

    expect(batch?.uploadedSheets).toBe(3);
    expect(batch?.status).toBe("PROCESSING");
  });
});
