import "dotenv/config";
import express from "express";
import cors from "cors";
import multer from "multer";
import mongoose from "mongoose";
import cron from "node-cron";
import pdf from "pdf-parse/lib/pdf-parse.js"; // direct path avoids pdf-parse's debug-mode bug in ESM
import { analyzeProfile } from "./services/analyzer.js";
import { fetchAllJobs } from "./services/jobFetcher.js";
import Job from "./models/Job.js";
import Profile from "./models/Profile.js";
import { runMatching } from "./services/matcher.js";

const app = express();
const PORT = process.env.PORT || 5000;

app.use(cors({ origin: process.env.CLIENT_ORIGIN || "http://localhost:5173" }));
app.use(express.json({ limit: "1mb" }));

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 }, // 5 MB
});

const dbReady = () => mongoose.connection.readyState === 1;

app.get("/health", (_req, res) => res.json({ ok: true, db: dbReady() }));

// ---------- Module 1: Profile Analyzer ----------
app.post("/analyze", upload.single("profilePdf"), async (req, res) => {
  try {
    let text = (req.body.profileText || "").trim();

    if (req.file) {
      if (req.file.mimetype !== "application/pdf") {
        return res.status(400).json({ error: "Only PDF files are supported." });
      }
      const parsed = await pdf(req.file.buffer);
      text = parsed.text.trim();
    }

    if (text.length < 200) {
      return res.status(400).json({
        error:
          "Profile text is too short or the PDF has no readable text. Upload the LinkedIn 'Save to PDF' file or paste your profile text.",
      });
    }

    const targetRole = (req.body.targetRole || "Full Stack Developer").trim();
    const result = await analyzeProfile(text, targetRole);

    // Save the structured profile so the job matcher can use it later
    if (dbReady()) {
      try {
        await Profile.findOneAndUpdate(
          { key: "default" },
          { targetRole, profile: result.profile },
          { upsert: true, setDefaultsOnInsert: true }
        );
      } catch (e) {
        console.error("Could not save profile:", e.message);
      }
    }

    res.json(result);
  } catch (err) {
    console.error("[/analyze]", err);
    res.status(500).json({ error: err.message || "Analysis failed." });
  }
});

// ---------- Module 2: Job Fetcher ----------
const NO_DB = { error: "Database not connected. Set MONGODB_URI in server/.env and restart." };

app.get("/jobs", async (req, res) => {
  if (!dbReady()) return res.status(503).json(NO_DB);
  try {
    const { q = "", source = "", sort = "score", includeSkipped = "" } = req.query;
    const limit = Math.min(parseInt(req.query.limit, 10) || 50, 200);
    const minScore = parseInt(req.query.minScore, 10) || 0;

    const filter = {};
    const and = [];
    if (source) filter.source = source;
    if (q) {
      const rx = new RegExp(q.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i");
      and.push({ $or: [{ title: rx }, { company: rx }, { location: rx }] });
    }
    if (minScore > 0) filter["match.score"] = { $gte: minScore };
    if (!includeSkipped) {
      and.push({ $or: [{ skipReason: { $exists: false } }, { skipReason: null }, { skipReason: "" }] });
    }
    if (and.length) filter.$and = and;

    const order = sort === "score" ? { "match.score": -1, postedAt: -1 } : { postedAt: -1, firstSeenAt: -1 };

    const [jobs, skipped, unscored] = await Promise.all([
      Job.find(filter).sort(order).limit(limit).select("-description").lean(),
      Job.countDocuments({ skipReason: { $nin: [null, ""] } }),
      Job.countDocuments({
        "match.score": { $exists: false },
        $or: [{ skipReason: { $exists: false } }, { skipReason: null }, { skipReason: "" }],
      }),
    ]);
    res.json({ count: jobs.length, skipped, unscored, jobs });
  } catch (err) {
    console.error("[/jobs]", err);
    res.status(500).json({ error: err.message });
  }
});

app.post("/jobs/fetch", async (_req, res) => {
  if (!dbReady()) return res.status(503).json(NO_DB);
  try {
    res.json(await fetchAllJobs());
  } catch (err) {
    console.error("[/jobs/fetch]", err);
    res.status(500).json({ error: err.message });
  }
});

// ---------- Module 3: Job Matcher ----------
app.post("/match/run", async (req, res) => {
  if (!dbReady()) return res.status(503).json(NO_DB);
  try {
    const limit = Math.min(parseInt(req.query.limit, 10) || 15, 30);
    res.json(await runMatching({ limit }));
  } catch (err) {
    console.error("[/match/run]", err);
    res.status(err.status || 500).json({ error: err.message });
  }
});

// ---------- Startup ----------
async function start() {
  if (process.env.MONGODB_URI) {
    try {
      await mongoose.connect(process.env.MONGODB_URI);
      console.log("MongoDB connected");

      // Daily fetch at 8:00 AM IST
      cron.schedule(
        "0 8 * * *",
        async () => {
          try {
            const r = await fetchAllJobs();
            console.log(`[cron] fetched ${r.fetched}, new ${r.newJobs}, errors ${r.errors.length}`);
          } catch (e) {
            console.error("[cron] failed:", e.message);
          }
        },
        { timezone: "Asia/Kolkata" }
      );
    } catch (err) {
      console.error("MongoDB connection failed:", err.message);
    }
  } else {
    console.log("MONGODB_URI not set: job features are disabled (profile analyzer still works).");
  }

  app.listen(PORT, () => console.log(`Server running on http://localhost:${PORT}`));
}

start();
