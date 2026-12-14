import test from "node:test";
import assert from "node:assert/strict";
import { buildMatchUpdates } from "./matchPersistence.js";

test("persists each score to the job identified by its response index", () => {
  const jobs = [{ _id: "job-0" }, { _id: "job-1" }, { _id: "job-2" }];
  const results = new Map([
    [2, { score: 82, verdict: "strong" }],
    [0, { score: 41, verdict: "partial" }],
    [1, { score: 63, verdict: "good" }],
  ]);
  const scoredAt = new Date("2026-12-14T00:00:00.000Z");

  const updates = buildMatchUpdates(results, jobs, scoredAt);

  assert.deepEqual(
    updates.map(({ updateOne }) => [updateOne.filter._id, updateOne.update.$set.match.score]),
    [["job-2", 82], ["job-0", 41], ["job-1", 63]],
  );
  assert.ok(updates.every(({ updateOne }) => updateOne.update.$set.match.scoredAt === scoredAt));
});

test("leaves omitted jobs untouched so a later matching run can retry them", () => {
  const jobs = [{ _id: "job-0" }, { _id: "job-1" }, { _id: "job-2" }];
  const results = new Map([[2, { score: 82, verdict: "strong" }]]);

  const updates = buildMatchUpdates(results, jobs);

  assert.equal(updates.length, 1);
  assert.equal(updates[0].updateOne.filter._id, "job-2");
});
