
import { Router } from "express";
import { createHash } from "crypto";
import prisma from "../db";
import minioClient, { bucketName } from "../storage/minio.client";

const router = Router();

function isPrismaUniqueError(error: unknown): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    error.code === "P2002"
  );
}

// Create a batch safely using its idempotency key.
router.post("/batches", async (req, res) => {
  try {
    const { batchKey, totalSheets } = req.body;

    if (
      typeof batchKey !== "string" ||
      !batchKey.trim() ||
      !Number.isInteger(totalSheets) ||
      totalSheets < 1 ||
      totalSheets > 500
    ) {
      return res.status(400).json({
        message: "Valid batchKey and totalSheets between 1 and 500 are required"
      });
    }

    try {
      const batch = await prisma.scanBatch.create({
        data: {
          batchKey: batchKey.trim(),
          totalSheets
        }
      });

      return res.status(201).json({
        message: "Scan batch created",
        batch
      });
    } catch (error) {
      if (!isPrismaUniqueError(error)) {
        throw error;
      }

      const existingBatch = await prisma.scanBatch.findUnique({
        where: { batchKey: batchKey.trim() },
        include: { sheets: true }
      });

      if (!existingBatch) {
        throw error;
      }

      if (existingBatch.totalSheets !== totalSheets) {
        return res.status(409).json({
          message: "Batch key already exists with a different totalSheets value"
        });
      }

      return res.status(200).json({
        message: "Batch already exists; resume the existing batch",
        batch: existingBatch,
        alreadyExists: true
      });
    }
  } catch (error) {
    console.error("SCAN BATCH CREATE ERROR:", error);

    return res.status(500).json({
      message: "Failed to create scan batch"
    });
  }
});

// Upload or safely retry one sheet.
router.put("/batches/:batchId/sheets/:sheetNumber", async (req, res) => {
  try {
    const { batchId } = req.params;
    const sheetNumber = Number(req.params.sheetNumber);
    const { fileBase64 } = req.body;

    if (
      !Number.isInteger(sheetNumber) ||
      sheetNumber < 1 ||
      typeof fileBase64 !== "string" ||
      !fileBase64.trim()
    ) {
      return res.status(400).json({
        message: "A valid sheetNumber and fileBase64 are required"
      });
    }

    const batch = await prisma.scanBatch.findUnique({
      where: { id: batchId }
    });

    if (!batch) {
      return res.status(404).json({
        message: "Scan batch not found"
      });
    }

    if (sheetNumber > batch.totalSheets) {
      return res.status(400).json({
        message: "Sheet number exceeds the batch totalSheets"
      });
    }

    if (batch.status === "COMPLETED" || batch.status === "FAILED") {
      return res.status(409).json({
        message: `Cannot upload sheets to a ${batch.status} batch`
      });
    }

    const pdfBuffer = Buffer.from(fileBase64, "base64");

    if (pdfBuffer.length === 0 || pdfBuffer.length > 5 * 1024 * 1024) {
      return res.status(400).json({
        message: "Sheet file must be between 1 byte and 5 MB"
      });
    }

    const checksum = createHash("sha256")
      .update(pdfBuffer)
      .digest("hex");

    const existingSheet = await prisma.scanSheet.findUnique({
      where: {
        batchId_sheetNumber: {
          batchId,
          sheetNumber
        }
      }
    });

    if (existingSheet) {
      if (existingSheet.checksum !== checksum) {
        return res.status(409).json({
          message: "This sheet number already has different uploaded content"
        });
      }

      return res.status(200).json({
        message: "Sheet already uploaded; duplicate ignored",
        sheet: existingSheet,
        duplicate: true
      });
    }

    const storageKey =
      `scans/${batchId}/sheet-${sheetNumber}-${checksum}.bin`;

    // Deterministic object key makes retries safe if a request
    // was interrupted after storage upload but before DB tracking.
    await minioClient.putObject(
      bucketName,
      storageKey,
      pdfBuffer,
      pdfBuffer.length,
      {
        "Content-Type": "application/octet-stream"
      }
    );

    let sheet;

    try {
      sheet = await prisma.scanSheet.create({
        data: {
          batchId,
          sheetNumber,
          storageKey,
          checksum,
          status: "UPLOADED"
        }
      });
    } catch (error) {
      if (!isPrismaUniqueError(error)) {
        throw error;
      }

      const duplicateSheet = await prisma.scanSheet.findUnique({
        where: {
          batchId_sheetNumber: {
            batchId,
            sheetNumber
          }
        }
      });

      if (!duplicateSheet || duplicateSheet.checksum !== checksum) {
        return res.status(409).json({
          message: "A different upload already exists for this sheet"
        });
      }

      return res.status(200).json({
        message: "Sheet already uploaded; duplicate ignored",
        sheet: duplicateSheet,
        duplicate: true
      });
    }

    const uploadedCount = await prisma.scanSheet.count({
      where: {
        batchId,
        status: {
          in: ["UPLOADED", "PROCESSED"]
        }
      }
    });

    const updatedBatch = await prisma.scanBatch.update({
      where: { id: batchId },
      data: {
        uploadedSheets: uploadedCount,
        status:
          uploadedCount === batch.totalSheets
            ? "PROCESSING"
            : "UPLOADING"
      }
    });

    return res.status(201).json({
      message: "Sheet uploaded successfully",
      sheet,
      uploadedSheets: uploadedCount,
      totalSheets: batch.totalSheets,
      batchStatus: updatedBatch.status
    });
  } catch (error) {
    console.error("SCAN SHEET UPLOAD ERROR:", error);

    return res.status(500).json({
      message: "Failed to upload scan sheet"
    });
  }
});

// Check batch progress and identify sheets still missing.
router.get("/batches/:batchId", async (req, res) => {
  try {
    const batch = await prisma.scanBatch.findUnique({
      where: { id: req.params.batchId },
      include: {
        sheets: {
          orderBy: { sheetNumber: "asc" }
        }
      }
    });

    if (!batch) {
      return res.status(404).json({
        message: "Scan batch not found"
      });
    }

    const uploadedNumbers = new Set(
      batch.sheets
        .filter((sheet) => sheet.status !== "FAILED")
        .map((sheet) => sheet.sheetNumber)
    );

    const missingSheets = Array.from(
      { length: batch.totalSheets },
      (_, index) => index + 1
    ).filter((number) => !uploadedNumbers.has(number));

    return res.json({
      batch,
      missingSheets,
      uploadedCount: uploadedNumbers.size,
      totalSheets: batch.totalSheets
    });
  } catch (error) {
    console.error("SCAN BATCH STATUS ERROR:", error);

    return res.status(500).json({
      message: "Failed to retrieve scan batch status"
    });
  }
});

export default router;
