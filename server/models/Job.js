import mongoose from "mongoose";

const matchSchema = new mongoose.Schema(
  {
    score: { type: Number, min: 0, max: 100 },
    verdict: String,
    reasons: [String],
    missing: [String],
    scoredAt: Date,
  },
  { _id: false }
);

const jobSchema = new mongoose.Schema(
  {
    uid: { type: String, required: true, unique: true }, // "source:externalId", prevents duplicates
    source: { type: String, required: true },
    title: { type: String, required: true },
    company: { type: String, default: "" },
    location: { type: String, default: "" },
    description: { type: String, default: "" },
    url: { type: String, required: true },
    postedAt: { type: Date },
    salary: { type: String, default: "" },
    jobType: { type: String, default: "" },
    keyword: { type: String, default: "" },
    firstSeenAt: { type: Date, default: Date.now },

    // Module 3
    skipReason: { type: String }, // set when a job is filtered out before AI scoring
    match: { type: matchSchema, default: undefined },
  },
  { timestamps: true }
);

jobSchema.index({ postedAt: -1 });
jobSchema.index({ "match.score": -1 });

export default mongoose.model("Job", jobSchema);
