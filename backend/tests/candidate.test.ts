
import { describe, it, expect } from "vitest";
import request from "supertest";
import app from "../src/app";

describe("Candidate Registration API", () => {
  it("should reject an invalid email", async () => {
    const response = await request(app)
      .post("/api/candidates/register")
      .send({
        fullName: "Test Candidate",
        email: "wrong-email",
        phone: "9876543210",
        dateOfBirth: "2002-05-15"
      });

    expect(response.status).toBe(400);
    expect(response.body.message).toBe("Validation failed");
    expect(response.body.errors).toContain(
      "Please enter a valid email"
    );
  });

  it("should reject a phone number with fewer than 10 digits", async () => {
    const response = await request(app)
      .post("/api/candidates/register")
      .send({
        fullName: "Test Candidate",
        email: "test.validation@example.com",
        phone: "98765",
        dateOfBirth: "2002-05-15"
      });

    expect(response.status).toBe(400);
    expect(response.body.message).toBe("Validation failed");
  });

  it("should reject missing required fields", async () => {
    const response = await request(app)
      .post("/api/candidates/register")
      .send({});

    expect(response.status).toBe(400);
    expect(response.body.message).toBe("Validation failed");
  });
});
