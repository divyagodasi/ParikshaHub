
import { Router } from "express";
import prisma from "../db";
import { candidateRegistrationSchema } from "../validations/candidate.validation";

const router = Router();

// 1. Register a candidate
router.post("/register", async (req, res) => {
  try {
    const validation = candidateRegistrationSchema.safeParse(req.body);

    if (!validation.success) {
      return res.status(400).json({
        message: "Validation failed",
        errors: validation.error.issues.map((issue) => issue.message)
      });
    }

    const {
      fullName,
      email,
      phone,
      dateOfBirth,
      district,
      requiresAccessibility
    } = validation.data;

    const candidate = await prisma.candidate.create({
      data: {
        fullName,
        email,
        phone,
        dateOfBirth: new Date(dateOfBirth),
        ...(district && { district: district.toUpperCase() }),
        ...(requiresAccessibility !== undefined && {
          requiresAccessibility
        })
      }
    });

    return res.status(201).json({
      message: "Candidate registered successfully",
      candidate
    });

  } catch (error) {
    console.error("REGISTRATION ERROR:", error);

    if (
      error &&
      typeof error === "object" &&
      "code" in error &&
      error.code === "P2002"
    ) {
      return res.status(409).json({
        message: "Email or phone number already registered"
      });
    }

    return res.status(500).json({
      message: "Candidate registration failed"
    });
  }
});

// 2. Get all candidates
router.get("/", async (req, res) => {
  try {
    const candidates = await prisma.candidate.findMany({
      orderBy: { createdAt: "desc" }
    });

    return res.status(200).json({
      message: "Candidates fetched successfully",
      count: candidates.length,
      candidates
    });

  } catch (error) {
    console.error("FETCH CANDIDATES ERROR:", error);

    return res.status(500).json({
      message: "Failed to fetch candidates"
    });
  }
});

// 3. Get candidate by ID
router.get("/:id", async (req, res) => {
  try {
    const { id } = req.params;

    const candidate = await prisma.candidate.findUnique({
      where: { id }
    });

    if (!candidate) {
      return res.status(404).json({
        message: "Candidate not found"
      });
    }

    return res.status(200).json({
      message: "Candidate fetched successfully",
      candidate
    });

  } catch (error) {
    console.error("FETCH CANDIDATE ERROR:", error);

    return res.status(500).json({
      message: "Failed to fetch candidate"
    });
  }
});

// 4. Update candidate
router.put("/:id", async (req, res) => {
  try {
    const { id } = req.params;
    const {
      fullName,
      email,
      phone,
      dateOfBirth,
      district,
      requiresAccessibility
    } = req.body;

    const candidate = await prisma.candidate.update({
      where: { id },
      data: {
        ...(fullName !== undefined && { fullName }),
        ...(email !== undefined && { email }),
        ...(phone !== undefined && { phone }),
        ...(dateOfBirth !== undefined && {
          dateOfBirth: new Date(dateOfBirth)
        }),
        ...(district !== undefined && {
          district: district.trim().toUpperCase()
        }),
        ...(requiresAccessibility !== undefined && {
          requiresAccessibility
        })
      }
    });

    return res.status(200).json({
      message: "Candidate updated successfully",
      candidate
    });

  } catch (error) {
    console.error("UPDATE CANDIDATE ERROR:", error);

    if (
      error &&
      typeof error === "object" &&
      "code" in error &&
      error.code === "P2025"
    ) {
      return res.status(404).json({
        message: "Candidate not found"
      });
    }

    if (
      error &&
      typeof error === "object" &&
      "code" in error &&
      error.code === "P2002"
    ) {
      return res.status(409).json({
        message: "Email or phone number already registered"
      });
    }

    return res.status(500).json({
      message: "Candidate update failed"
    });
  }
});

// 5. Delete candidate
router.delete("/:id", async (req, res) => {
  try {
    const { id } = req.params;

    await prisma.candidate.delete({
      where: { id }
    });

    return res.status(200).json({
      message: "Candidate deleted successfully"
    });

  } catch (error) {
    console.error("DELETE CANDIDATE ERROR:", error);

    if (
      error &&
      typeof error === "object" &&
      "code" in error &&
      error.code === "P2025"
    ) {
      return res.status(404).json({
        message: "Candidate not found"
      });
    }

    return res.status(500).json({
      message: "Candidate deletion failed"
    });
  }
});

export default router;
