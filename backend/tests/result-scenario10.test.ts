
import { describe, it, expect } from "vitest";
import request from "supertest";
import app from "../src/app";

describe("Scenario 10: Answer key revision and result recalculation", () => {
  it("should recalculate marks after changing 3 answers and dropping 1 question", async () => {
    const suffix = `${Date.now()}-${Math.floor(Math.random() * 100000)}`;

    // 1. Create exam with four questions
    const examResponse = await request(app)
      .post("/api/results")
      .send({
        name: `Scenario 10 Exam ${suffix}`,
        questions: [
          { questionNumber: 1, marks: 1 },
          { questionNumber: 2, marks: 1 },
          { questionNumber: 3, marks: 1 },
          { questionNumber: 4, marks: 1 }
        ]
      });

    expect(examResponse.status).toBe(201);

    const examId = examResponse.body.id;

    // 2. Register candidate
    const candidateResponse = await request(app)
      .post("/api/candidates/register")
      .send({
        fullName: `Scenario 10 Candidate ${suffix}`,
        email: `scenario10-${suffix}@example.com`,
        phone: `${Math.floor(1000000000 + Math.random() * 9000000000)}`,
        dateOfBirth: "2000-01-01",
        district: "TEST",
        requiresAccessibility: false
      });

    console.log(
      "Candidate registration response:",
      candidateResponse.status,
      candidateResponse.body
    );

    expect(candidateResponse.status).toBe(201);

    const candidateId = candidateResponse.body.candidate.id;

    // 3. Save candidate answers
    const answersResponse = await request(app)
      .post(`/api/results/${examId}/answers`)
      .send({
        candidateId,
        answers: [
          { questionNumber: 1, selectedOption: "A" },
          { questionNumber: 2, selectedOption: "B" },
          { questionNumber: 3, selectedOption: "C" },
          { questionNumber: 4, selectedOption: "D" }
        ]
      });

    expect(answersResponse.status).toBe(200);
    expect(answersResponse.body.savedCount).toBe(4);

    // 4. Create first answer-key revision
    const firstRevisionResponse = await request(app)
      .post(`/api/results/${examId}/answer-key/revisions`)
      .send({
        items: [
          { questionNumber: 1, correctOption: "A", isDropped: false },
          { questionNumber: 2, correctOption: "B", isDropped: false },
          { questionNumber: 3, correctOption: "C", isDropped: false },
          { questionNumber: 4, correctOption: "D", isDropped: false }
        ]
      });

    expect(firstRevisionResponse.status).toBe(201);

    const firstRevisionId = firstRevisionResponse.body.revision.id;

    // 5. Publish first revision: candidate should score 100%
    const firstPublishResponse = await request(app)
      .post(
        `/api/results/${examId}/answer-key/revisions/${firstRevisionId}/publish`
      );

    expect(firstPublishResponse.status).toBe(200);
    expect(firstPublishResponse.body.processedCandidates).toBe(1);

    const firstResultResponse = await request(app)
      .get(`/api/results/${examId}/results/${candidateId}`);

    expect(firstResultResponse.status).toBe(200);
    expect(firstResultResponse.body.currentResult.marks).toBe(100);
    expect(firstResultResponse.body.currentResult.revisionNumber).toBe(1);

    // 6. Create second revision:
    // Three answer keys changed and question 4 dropped
    const secondRevisionResponse = await request(app)
      .post(`/api/results/${examId}/answer-key/revisions`)
      .send({
        items: [
          { questionNumber: 1, correctOption: "B", isDropped: false },
          { questionNumber: 2, correctOption: "C", isDropped: false },
          { questionNumber: 3, correctOption: "D", isDropped: false },
          { questionNumber: 4, correctOption: null, isDropped: true }
        ]
      });

    expect(secondRevisionResponse.status).toBe(201);

    const secondRevisionId = secondRevisionResponse.body.revision.id;

    // 7. Publish second revision and recalculate
    const secondPublishResponse = await request(app)
      .post(
        `/api/results/${examId}/answer-key/revisions/${secondRevisionId}/publish`
      );

    expect(secondPublishResponse.status).toBe(200);
    expect(secondPublishResponse.body.revisionNumber).toBe(2);
    expect(secondPublishResponse.body.droppedQuestions).toBe(1);
    expect(secondPublishResponse.body.totalValidMarks).toBe(3);
    expect(secondPublishResponse.body.processedCandidates).toBe(1);
    expect(secondPublishResponse.body.changedResults).toBe(1);

    // 8. Verify revised result and history
    const revisedResultResponse = await request(app)
      .get(`/api/results/${examId}/results/${candidateId}`);

    expect(revisedResultResponse.status).toBe(200);

    expect(revisedResultResponse.body.currentResult.marks).toBe(0);
    expect(revisedResultResponse.body.currentResult.revisionNumber).toBe(2);

    expect(revisedResultResponse.body.revisionHistory).toHaveLength(1);
    expect(revisedResultResponse.body.revisionHistory[0].previousMarks).toBe(100);
    expect(revisedResultResponse.body.revisionHistory[0].newMarks).toBe(0);
    expect(revisedResultResponse.body.revisionHistory[0].previousRevision).toBe(1);
    expect(revisedResultResponse.body.revisionHistory[0].newRevision).toBe(2);
  });
});
