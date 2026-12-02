import Job from "../models/Job.js";
import Profile from "../models/Profile.js";
import { callGemini } from "./gemini.js";

const BATCH_SIZE = 5; // jobs per Gemini request
const DELAY_MS = 3000; // pause between requests (free-tier friendly)
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// ---------- Step 1: free rule-based filters (no AI calls) ----------
const SENIOR = /\b(senior|sr\.?|lead|principal|staff|manager|director|head|architect|vp|chief)\b/i;
const TECH =
  /(developer|engineer|software|full.?stack|front.?end|back.?end|\bweb\b|react|node|python|java|data|machine learning|\bml\b|\bai\b|\bsde\b|programmer|devops|\bqa\b|tester|mobile|android|\bios\b|\bintern(ship)?\b)/i;
const INDIA_OK = /(worldwide|anywhere|global|india|apac|asia)/i;

export function prefilterReason(job) {
  if (SENIOR.test(job.title)) return "Too senior";
  if (!TECH.test(job.title)) return "Not a tech role";
  if (job.source === "remotive") {
    const loc = (job.location || "").trim();
    if (loc && !INDIA_OK.test(loc)) return "Not open to India";
  }
  return null;
}

// ---------- Step 2: AI scoring with Gemini ----------
const SYSTEM_PROMPT = `You match a student's profile to job postings. Respond with ONLY a JSON array. No markdown, no commentary.

For each job (identified by its #index) return:
{ "index": number, "score": integer 0-100, "reasons": string[], "missing": string[] }

Scoring rules:
- Base the score only on the candidate profile and the job text given. Do not invent skills the candidate does not list.
- The candidate is a fresher/intern-level student. If the job clearly needs more than 2 years of experience, keep the score at or below 40.
- Weigh: overlap of tech stack and skills, fit with the candidate's target role, and whether projects show relevant work.
- "reasons": up to 3 short points on why it fits.
- "missing": up to 3 short points on skills or requirements the candidate lacks. Empty array if none.
- Be strict. Most jobs should score below 70.`;

function strArr(v) {
  return Array.isArray(v) ? v.map((x) => String(x).slice(0, 200)).filter(Boolean) : [];
}

function verdictFor(score) {
  if (score >= 75) return "strong";
  if (score >= 55) return "good";
  if (score >= 35) return "partial";
  return "weak";
}

export function parseScores(raw, count) {
  const start = raw.indexOf("[");
  const end = raw.lastIndexOf("]");
  if (start === -1 || end === -1) throw new Error("Model did not return a JSON array.");
  const arr = JSON.parse(raw.slice(start, end + 1));

  const out = new Map();
  for (const r of arr) {
    const idx = Number(r?.index);
    if (!Number.isInteger(idx) || idx < 0 || idx >= count) continue;
    const score = Math.max(0, Math.min(100, Math.round(Number(r.score) || 0)));
    out.set(idx, {
      score,
      verdict: verdictFor(score),
      reasons: strArr(r.reasons).slice(0, 3),
      missing: strArr(r.missing).slice(0, 3),
    });
  }
  return out;
}

function candidateSummary(saved) {
  const p = saved.profile || {};
  return {
    targetRole: saved.targetRole,
    headline: p.headline,
    skills: p.skills,
    projects: (p.projects || []).map((x) => ({
      name: x.name,
      tech: x.tech,
      description: (x.description || "").slice(0, 300),
    })),
    experience: (p.experience || []).map((x) => ({ title: x.title, company: x.company })),
    education: p.education,
    certifications: p.certifications,
  };
}

async function scoreChunk(saved, chunk) {
  const jobsText = chunk
    .map(
      (j, i) =>
        `#${i}\nTitle: ${j.title}\nCompany: ${j.company}\nLocation: ${j.location}\nType: ${j.jobType}\nDescription: ${(j.description || "").slice(0, 1200)}`
    )
    .join("\n\n---\n\n");

  const user = `Candidate profile:\n${JSON.stringify(candidateSummary(saved))}\n\nJobs:\n\n${jobsText}`;
  const raw = await callGemini({ system: SYSTEM_PROMPT, user, maxOutputTokens: 8000 });
  return parseScores(raw, chunk.length);
}

// ---------- Orchestration ----------
export async function runMatching({ limit = 15 } = {}) {
  const saved = await Profile.findOne({ key: "default" }).lean();
  if (!saved) {
    const err = new Error("No saved profile yet. Analyze your profile in the Profile tab first.");
    err.status = 400;
    throw err;
  }

  // jobs that have neither a score nor a skip reason
  const pending = await Job.find({
    "match.score": { $exists: false },
    $or: [{ skipReason: { $exists: false } }, { skipReason: null }, { skipReason: "" }],
  })
    .sort({ postedAt: -1 })
    .lean();

  const toScore = [];
  const skipOps = [];
  for (const job of pending) {
    const reason = prefilterReason(job);
    if (reason) {
      skipOps.push({ updateOne: { filter: { _id: job._id }, update: { $set: { skipReason: reason } } } });
    } else {
      toScore.push(job);
    }
  }
  if (skipOps.length) await Job.bulkWrite(skipOps);

  const batch = toScore.slice(0, limit);
  let scored = 0;
  let error = null;

  for (let i = 0; i < batch.length; i += BATCH_SIZE) {
    const chunk = batch.slice(i, i + BATCH_SIZE);
    try {
      const results = await scoreChunk(saved, chunk);
      const ops = [];
      results.forEach((m, idx) => {
        ops.push({
          updateOne: {
            filter: { _id: chunk[idx]._id },
            update: { $set: { match: { ...m, scoredAt: new Date() } } },
          },
        });
      });
      if (ops.length) await Job.bulkWrite(ops);
      scored += ops.length;
    } catch (e) {
      error = e.message;
      break; // stop on first failure (usually a rate limit) and report partial progress
    }
    if (i + BATCH_SIZE < batch.length) await sleep(DELAY_MS);
  }

  return { filtered: skipOps.length, scored, remaining: toScore.length - scored, error };
}
