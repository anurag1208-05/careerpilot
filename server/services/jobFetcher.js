import Job from "../models/Job.js";

const DEFAULT_KEYWORDS = "software developer intern,full stack developer,ai ml engineer fresher";

function getKeywords() {
  return (process.env.JOB_KEYWORDS || DEFAULT_KEYWORDS)
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
}

const stripHtml = (s = "") =>
  s.replace(/<[^>]+>/g, " ").replace(/&nbsp;/g, " ").replace(/\s+/g, " ").trim();

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// ---------- Adzuna (supports India via country code "in") ----------
async function fetchAdzuna(keyword) {
  const { ADZUNA_APP_ID, ADZUNA_APP_KEY } = process.env;
  if (!ADZUNA_APP_ID || !ADZUNA_APP_KEY) return [];

  const country = process.env.ADZUNA_COUNTRY || "in";
  const params = new URLSearchParams({
    app_id: ADZUNA_APP_ID,
    app_key: ADZUNA_APP_KEY,
    results_per_page: "20",
    what: keyword,
    sort_by: "date",
    "content-type": "application/json",
  });

  const res = await fetch(`https://api.adzuna.com/v1/api/jobs/${country}/search/1?${params}`);
  if (!res.ok) throw new Error(`Adzuna ${res.status}`);
  const data = await res.json();

  return (data.results || []).map((j) => ({
    uid: `adzuna:${j.id}`,
    source: "adzuna",
    title: j.title ? stripHtml(j.title) : "Untitled",
    company: j.company?.display_name || "",
    location: j.location?.display_name || "",
    description: stripHtml(j.description || "").slice(0, 4000),
    url: j.redirect_url,
    postedAt: j.created ? new Date(j.created) : undefined,
    salary: j.salary_min ? `${Math.round(j.salary_min)}-${Math.round(j.salary_max || j.salary_min)}` : "",
    jobType: j.contract_time || "",
    keyword,
  }));
}

// ---------- Remotive (remote tech jobs, no key) ----------
async function fetchRemotive(keyword) {
  const params = new URLSearchParams({ category: "software-dev", search: keyword, limit: "20" });
  const res = await fetch(`https://remotive.com/api/remote-jobs?${params}`);
  if (!res.ok) throw new Error(`Remotive ${res.status}`);
  const data = await res.json();

  return (data.jobs || []).map((j) => ({
    uid: `remotive:${j.id}`,
    source: "remotive",
    title: j.title || "Untitled",
    company: j.company_name || "",
    location: j.candidate_required_location || "Remote",
    description: stripHtml(j.description || "").slice(0, 4000),
    url: j.url,
    postedAt: j.publication_date ? new Date(j.publication_date) : undefined,
    salary: j.salary || "",
    jobType: j.job_type || "",
    keyword,
  }));
}

const SOURCES = [
  { name: "adzuna", fn: fetchAdzuna },
  { name: "remotive", fn: fetchRemotive },
];

export async function fetchAllJobs() {
  const keywords = getKeywords();
  const collected = [];
  const errors = [];

  for (const keyword of keywords) {
    for (const source of SOURCES) {
      try {
        const jobs = await source.fn(keyword);
        collected.push(...jobs.filter((j) => j.url));
      } catch (err) {
        errors.push(`${source.name} ("${keyword}"): ${err.message}`);
      }
      await sleep(500); // be polite to the APIs
    }
  }

  let newJobs = 0;
  if (collected.length > 0) {
    const ops = collected.map((j) => {
      const { uid, ...fields } = j;
      return {
        updateOne: {
          filter: { uid },
          update: { $set: fields, $setOnInsert: { firstSeenAt: new Date() } },
          upsert: true,
        },
      };
    });
    const result = await Job.bulkWrite(ops, { ordered: false });
    newJobs = result.upsertedCount;
  }

  return { keywords, fetched: collected.length, newJobs, errors };
}
