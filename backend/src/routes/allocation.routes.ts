
import { Router } from "express";
import prisma from "../db";

const router = Router();

function isSerializationConflict(error: unknown): boolean {
  if (typeof error !== "object" || error === null) {
    return false;
  }

  const err = error as {
    code?: unknown;
    originalCode?: unknown;
    cause?: unknown;
  };

  return (
    err.code === "P2034" ||
    err.code === "40001" ||
    err.originalCode === "40001" ||
    isSerializationConflict(err.cause)
  );
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

// Create an exam centre
router.post("/centres", async (req, res) => {
  try {
    const { name, district, capacity, accessibleCapacity = 0 } = req.body;

    if (
      typeof name !== "string" || !name.trim() ||
      typeof district !== "string" || !district.trim() ||
      !Number.isInteger(capacity) || capacity <= 0 ||
      !Number.isInteger(accessibleCapacity) ||
      accessibleCapacity < 0 ||
      accessibleCapacity > capacity
    ) {
      return res.status(400).json({
        message: "Valid name, district, capacity and accessibleCapacity are required"
      });
    }

    const centre = await prisma.centre.create({
      data: {
        name: name.trim(),
        district: district.trim().toUpperCase(),
        capacity,
        accessibleCapacity
      }
    });

    return res.status(201).json({
      message: "Exam centre created successfully",
      centre
    });
  } catch (error) {
    console.error("CREATE CENTRE ERROR:", error);
    return res.status(500).json({
      message: "Failed to create exam centre"
    });
  }
});

// Allocate candidates deterministically to centres for a shift
router.post("/allocate", async (req, res) => {
  try {
    const { candidateIds, shift } = req.body;

    if (
      !Array.isArray(candidateIds) ||
      candidateIds.length === 0 ||
      !candidateIds.every((id) => typeof id === "string" && id.trim()) ||
      !Number.isInteger(shift) ||
      shift < 1 || shift > 3 ||
      new Set(candidateIds).size !== candidateIds.length
    ) {
      return res.status(400).json({
        message: "Provide unique candidateIds and a valid shift (1, 2 or 3)"
      });
    }

    const sortedIds = [...candidateIds].sort();

    let result;

    // Retry serialization conflicts up to 3 times.
    for (let attempt = 0; attempt <= 3; attempt++) {
      try {
        result = await prisma.$transaction(async (tx) => {
          const candidates = await tx.candidate.findMany({
            where: { id: { in: sortedIds } },
            orderBy: { id: "asc" }
          });

          if (candidates.length !== sortedIds.length) {
            throw new Error("CANDIDATE_NOT_FOUND");
          }

          const existing = await tx.centreAllocation.findMany({
            where: { candidateId: { in: sortedIds } }
          });

          if (existing.length > 0) {
            throw new Error("CANDIDATE_ALREADY_ALLOCATED");
          }

          const centres = await tx.centre.findMany({
            orderBy: [{ district: "asc" }, { id: "asc" }]
          });

          if (centres.length === 0) {
            throw new Error("NO_CENTRES_AVAILABLE");
          }

          const currentAllocations = await tx.centreAllocation.findMany({
            where: { shift },
            include: {
              candidate: {
                select: { requiresAccessibility: true }
              }
            }
          });

          const totalCounts = new Map<string, number>();
          const accessibleCounts = new Map<string, number>();

          for (const allocation of currentAllocations) {
            totalCounts.set(
              allocation.centreId,
              (totalCounts.get(allocation.centreId) || 0) + 1
            );

            if (allocation.candidate.requiresAccessibility) {
              accessibleCounts.set(
                allocation.centreId,
                (accessibleCounts.get(allocation.centreId) || 0) + 1
              );
            }
          }

          const created = [];

          for (const candidate of candidates) {
            const orderedCentres = [...centres].sort((a, b) => {
              const aMatch = a.district === candidate.district ? 0 : 1;
              const bMatch = b.district === candidate.district ? 0 : 1;
              return aMatch - bMatch || a.id.localeCompare(b.id);
            });

            const selectedCentre = orderedCentres.find((centre) => {
              const total = totalCounts.get(centre.id) || 0;
              const accessible = accessibleCounts.get(centre.id) || 0;

              return (
                total < centre.capacity &&
                (
                  !candidate.requiresAccessibility ||
                  accessible < centre.accessibleCapacity
                )
              );
            });

            if (!selectedCentre) {
              throw new Error("INSUFFICIENT_CENTRE_CAPACITY");
            }

            const allocation = await tx.centreAllocation.create({
              data: {
                candidateId: candidate.id,
                centreId: selectedCentre.id,
                shift
              }
            });

            created.push(allocation);

            totalCounts.set(
              selectedCentre.id,
              (totalCounts.get(selectedCentre.id) || 0) + 1
            );

            if (candidate.requiresAccessibility) {
              accessibleCounts.set(
                selectedCentre.id,
                (accessibleCounts.get(selectedCentre.id) || 0) + 1
              );
            }
          }

          return created;
        }, {
          isolationLevel: "Serializable"
        });

        break;
      } catch (error) {
        if (isSerializationConflict(error) && attempt < 3) {
          console.warn(
            `Allocation transaction conflict. Retrying (${attempt + 1}/3)...`
          );
          await delay(50 * (attempt + 1));
          continue;
        }

        throw error;
      }
    }

    if (!result) {
      throw new Error("ALLOCATION_TRANSACTION_FAILED");
    }

    return res.status(201).json({
      message: "Candidates allocated successfully",
      count: result.length,
      allocations: result
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "";

    const knownErrors: Record<string, number> = {
      CANDIDATE_NOT_FOUND: 404,
      CANDIDATE_ALREADY_ALLOCATED: 409,
      NO_CENTRES_AVAILABLE: 409,
      INSUFFICIENT_CENTRE_CAPACITY: 409
    };

    if (knownErrors[message]) {
      return res.status(knownErrors[message]).json({ message });
    }

    console.error("ALLOCATION ERROR:", error);
    return res.status(500).json({
      message: "Candidate allocation failed"
    });
  }
});

export default router;
