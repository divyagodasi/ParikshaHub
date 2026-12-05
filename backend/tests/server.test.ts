import { describe, it, expect } from "vitest";
import request from "supertest";
import app from "../src/app";

describe("Health API", () => {
  it("should return 200 when backend is healthy", async () => {
    const response = await request(app).get("/health");

    expect(response.status).toBe(200);
    expect(response.body.status).toBe("OK");
    expect(response.body.message).toBe(
      "ParikshaHub backend is running!"
    );
  });
});