import { useEffect, useState } from "react";
import ScoreRing from "./ScoreRing.jsx";
import { apiFetch } from "./api.js";

function formatDate(d) {
  if (!d) return "";
  return new Date(d).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
}

const VERDICT = { strong: "Strong match", good: "Good match", partial: "Partial match", weak: "Weak match" };

export default function Jobs() {
  const [jobs, setJobs] = useState([]);
  const [meta, setMeta] = useState({ skipped: 0, unscored: 0 });
  const [q, setQ] = useState("");
  const [source, setSource] = useState("");
  const [sort, setSort] = useState("score");
  const [minScore, setMinScore] = useState("0");
  const [loading, setLoading] = useState(false);
  const [fetching, setFetching] = useState(false);
  const [matching, setMatching] = useState(false);
  const [error, setError] = useState("");
  const [fetchSummary, setFetchSummary] = useState(null);
  const [matchSummary, setMatchSummary] = useState(null);

  async function loadJobs(overrides = {}) {
    setLoading(true);
    setError("");
    try {
      const params = new URLSearchParams();
      const sortValue = overrides.sort ?? sort;
      const minValue = overrides.minScore ?? minScore;
      if (q) params.set("q", q);
      if (source) params.set("source", source);
      params.set("sort", sortValue);
      if (minValue !== "0") params.set("minScore", minValue);
      const res = await apiFetch(`/jobs?${params}`);
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Could not load jobs.");
      setJobs(data.jobs);
      setMeta({ skipped: data.skipped, unscored: data.unscored });
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }

  async function fetchNew() {
    setFetching(true);
    setError("");
    setFetchSummary(null);
    try {
      const res = await apiFetch("/jobs/fetch", { method: "POST" });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Fetch failed.");
      setFetchSummary(data);
      await loadJobs();
    } catch (e) {
      setError(e.message);
    } finally {
      setFetching(false);
    }
  }

  async function runMatch() {
    setMatching(true);
    setError("");
    setMatchSummary(null);
    try {
      const res = await apiFetch("/match/run", { method: "POST" });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Matching failed.");
      setMatchSummary(data);
      await loadJobs();
    } catch (e) {
      setError(e.message);
    } finally {
      setMatching(false);
    }
  }

  useEffect(() => {
    loadJobs();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const busy = fetching || matching;

  return (
    <main className="page">
      <header className="hero">
        <h1>Jobs ranked against your profile</h1>
        <p className="lede">
          Fetch fresh listings, then let the matcher score each one against your analyzed profile. Senior, non-tech and
          location-locked roles are filtered out first.
        </p>
      </header>

      <section className="panel">
        <div className="pipeline">
          <div className="stat">
            <b>{jobs.length}</b>
            <span>shown</span>
          </div>
          <div className="stat">
            <b>{meta.unscored}</b>
            <span>waiting to be scored</span>
          </div>
          <div className="stat">
            <b>{meta.skipped}</b>
            <span>filtered out</span>
          </div>
        </div>

        <div className="actions">
          <button className="btn btn-ghost" onClick={fetchNew} disabled={busy}>
            {fetching ? "Fetching jobs…" : "Fetch new jobs"}
          </button>
          <button className="btn btn-primary" onClick={runMatch} disabled={busy}>
            {matching ? "Scoring jobs, this can take a minute…" : "Match with my profile"}
          </button>
        </div>
        {busy && <div className="scan" role="progressbar" aria-label="Working" />}

        {error && <p className="error" role="alert">{error}</p>}
        {fetchSummary && (
          <p className="note">
            Fetched {fetchSummary.fetched} listings, {fetchSummary.newJobs} new.
            {fetchSummary.errors.length > 0 &&
              ` ${fetchSummary.errors.length} source call(s) failed: ${fetchSummary.errors[0]}`}
          </p>
        )}
        {matchSummary && (
          <p className="note">
            Scored {matchSummary.scored} jobs and filtered out {matchSummary.filtered}.
            {matchSummary.remaining > 0 && ` ${matchSummary.remaining} still waiting, run the match again.`}
            {matchSummary.error && ` Stopped early: ${matchSummary.error}`}
          </p>
        )}
      </section>

      <section className="toolbar" aria-label="Filters">
        <div className="search">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
            <circle cx="11" cy="11" r="7" />
            <path d="M20 20l-3.5-3.5" strokeLinecap="round" />
          </svg>
          <input
            type="search"
            aria-label="Filter by title, company or location"
            placeholder="Search title, company, place"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && loadJobs()}
          />
        </div>
        <select aria-label="Source" value={source} onChange={(e) => setSource(e.target.value)}>
          <option value="">All sources</option>
          <option value="adzuna">Adzuna</option>
          <option value="remotive">Remotive</option>
        </select>
        <select
          aria-label="Sort order"
          value={sort}
          onChange={(e) => {
            setSort(e.target.value);
            loadJobs({ sort: e.target.value });
          }}
        >
          <option value="score">Best match first</option>
          <option value="date">Newest first</option>
        </select>
        <select
          aria-label="Minimum score"
          value={minScore}
          onChange={(e) => {
            setMinScore(e.target.value);
            loadJobs({ minScore: e.target.value });
          }}
        >
          <option value="0">Any score</option>
          <option value="50">Score 50 and up</option>
          <option value="70">Score 70 and up</option>
        </select>
        <button className="btn btn-ghost" onClick={() => loadJobs()} disabled={loading}>
          Apply filters
        </button>
      </section>

      <section className="panel joblist" aria-label="Jobs">
        {loading && jobs.length === 0 && (
          <>
            {[0, 1, 2].map((i) => (
              <div key={i} className="jobrow skeleton" aria-hidden="true">
                <div className="sk sk-ring" />
                <div className="sk-lines">
                  <div className="sk sk-line" />
                  <div className="sk sk-line short" />
                </div>
              </div>
            ))}
          </>
        )}

        {!loading && jobs.length === 0 && !error && (
          <p className="empty">No jobs yet. Fetch new jobs, then match them with your profile.</p>
        )}

        {jobs.map((j) => (
          <article key={j._id} className="jobrow">
            <ScoreRing value={j.match?.score} muted={!j.match} size={58} />
            <div className="job-main">
              <h2>{j.title}</h2>
              <p className="company">{j.company || "Company not listed"}</p>
              <div className="chips">
                {j.location && <span className="chip">{j.location}</span>}
                {j.jobType && <span className="chip">{j.jobType}</span>}
                <span className="chip">{j.source}</span>
                {j.postedAt && <span className="chip">Posted {formatDate(j.postedAt)}</span>}
              </div>
              {j.match ? (
                <p className={`verdict v-${j.match.verdict}`}>{VERDICT[j.match.verdict] || "Scored"}</p>
              ) : (
                <p className="verdict v-none">Not scored yet</p>
              )}

              {j.match && (j.match.reasons?.length > 0 || j.match.missing?.length > 0) && (
                <details className="why">
                  <summary>Why this score</summary>
                  <div className="why-grid">
                    {j.match.reasons?.length > 0 && (
                      <div>
                        <strong>Fits because</strong>
                        <ul>{j.match.reasons.map((r, i) => <li key={i}>{r}</li>)}</ul>
                      </div>
                    )}
                    {j.match.missing?.length > 0 && (
                      <div>
                        <strong>Missing</strong>
                        <ul>{j.match.missing.map((r, i) => <li key={i}>{r}</li>)}</ul>
                      </div>
                    )}
                  </div>
                </details>
              )}
            </div>
            <a className="btn btn-ghost btn-sm" href={j.url} target="_blank" rel="noopener noreferrer">
              Open listing
            </a>
          </article>
        ))}
      </section>
    </main>
  );
}
