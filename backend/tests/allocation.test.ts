
import { describe, it, expect } from "vitest";
import request from "supertest";
import app from "../src/app";

describe("Scenario 2: Deterministic centre allocation", () => {
  it("should allocate candidates without exceeding centre or accessibility capacity", async () => {
    const suffix = `${Date.now()}-${Math.random()}`;

    const centreResponse = await request(app)
      .post("/api/allocations/centres")
      .send({
        name: `Test Centre ${suffix}`,
        district: "TEST",
        capacity: 2,
        accessibleCapacity: 1
      });

    expect(centreResponse.status).toBe(201);

    const candidateIds: string[] = [];

    for (let i = 0; i < 2; i++) {
      const candidateResponse = await request(app)
        .post("/api/candidates/register")
        .send({
          fullName: `Test Candidate ${i} ${suffix}`,
          email: `candidate${i}-${suffix}@example.com`,
          phone: `${String(Date.now()).slice(-8)}${i}${Math.floor(Math.random() * 10)}`,
          dateOfBirth: "2000-01-01",
          district: "TEST",
          requiresAccessibility: i === 0
        });

      expect(candidateResponse.status).toBe(201);
      candidateIds.push(candidateResponse.body.candidate.id);
    }

    const allocationResponse = await request(app)
      .post("/api/allocations/allocate")
      .send({
        candidateIds,
        shift: 1
      });

    expect(allocationResponse.status).toBe(201);
    expect(allocationResponse.body.count).toBe(2);

    const allocatedCentreIds = allocationResponse.body.allocations.map(
      (allocation: { centreId: string }) => allocation.centreId
    );

    expect(new Set(allocatedCentreIds).size).toBe(1);

    const duplicateResponse = await request(app)
      .post("/api/allocations/allocate")
      .send({
        candidateIds,
        shift: 1
      });

    expect(duplicateResponse.status).toBe(409);
  });

  it("should allocate candidates deterministically across multiple centres", async () => {
    const suffix = `${Date.now()}-${Math.random()}`;

    const centreIds: string[] = [];

    for (let i = 0; i < 2; i++) {
      const response = await request(app)
        .post("/api/allocations/centres")
        .send({
          name: `Multi Centre ${i} ${suffix}`,
          district: "MULTI",
          capacity: 1,
          accessibleCapacity: 1
        });

      expect(response.status).toBe(201);
      centreIds.push(response.body.centre.id);
    }

    const candidateIds: string[] = [];

    for (let i = 0; i < 2; i++) {
      const response = await request(app)
        .post("/api/candidates/register")
        .send({
          fullName: `Multi Candidate ${i} ${suffix}`,
          email: `multi${i}-${suffix}@example.com`,
          phone: `${Math.floor(100000000 + Math.random() * 900000000)}${i}`,
          dateOfBirth: "2000-01-01",
          district: "MULTI",
          requiresAccessibility: false
        });

      expect(response.status).toBe(201);
      candidateIds.push(response.body.candidate.id);
    }

    const sortedCandidateIds = [...candidateIds].sort();
    const sortedCentreIds = [...centreIds].sort();

    const response = await request(app)
      .post("/api/allocations/allocate")
      .send({
        candidateIds: [...candidateIds].reverse(),
        shift: 2
      });

    expect(response.status).toBe(201);
    expect(response.body.count).toBe(2);

    expect(
      response.body.allocations.map(
        (allocation: { candidateId: string }) => allocation.candidateId
      )
    ).toEqual(sortedCandidateIds);

    expect(
      response.body.allocations.map(
        (allocation: { centreId: string }) => allocation.centreId
      )
    ).toEqual(sortedCentreIds);
  });
});
