import { useState } from "react";
import ScoreRing from "./ScoreRing.jsx";
import { apiFetch } from "./api.js";

const ROLES = ["Full Stack Developer", "SDE", "AI/ML Engineer"];

function CopyButton({ text }) {
  const [done, setDone] = useState(false);
  return (
    <button
      className="btn btn-ghost btn-sm"
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(text);
          setDone(true);
          setTimeout(() => setDone(false), 1500);
        } catch {
          /* clipboard blocked: ignore */
        }
      }}
    >
      {done ? "Copied" : "Copy text"}
    </button>
  );
}

export default function App() {
  const [file, setFile] = useState(null);
  const [text, setText] = useState("");
  const [role, setRole] = useState(ROLES[0]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState(null);

  async function handleAnalyze() {
    setError("");
    setResult(null);
    if (!file && text.trim().length < 200) {
      setError("Upload your LinkedIn PDF, or paste at least a few paragraphs of profile text.");
      return;
    }
    const form = new FormData();
    if (file) form.append("profilePdf", file);
    else form.append("profileText", text);
    form.append("targetRole", role);

    setLoading(true);
    try {
      const res = await apiFetch("/analyze", { method: "POST", body: form });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Something went wrong.");
      setResult(data);
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }

  const s = result?.suggestions;
  const sc = result?.scores;

  return (
    <main className="page">
      <header className="hero">
        <h1>Fix your LinkedIn for the role you want</h1>
        <p className="lede">
          Upload your profile PDF and get specific rewrites for your headline, About section, skills and projects.
          Your analyzed profile is saved and used to rank jobs.
        </p>
      </header>

      <section className="panel form">
        <div className="field">
          <span className="field-label" id="role-label">Target role</span>
          <div className="seg" role="radiogroup" aria-labelledby="role-label">
            {ROLES.map((r) => (
              <button key={r} type="button" role="radio" aria-checked={role === r} onClick={() => setRole(r)}>
                {r}
              </button>
            ))}
          </div>
        </div>

        <div className="field">
          <span className="field-label">LinkedIn PDF</span>
          <label className="drop">
            <input type="file" accept="application/pdf" onChange={(e) => setFile(e.target.files[0] || null)} />
            <strong>{file ? file.name : "Choose your profile PDF"}</strong>
            <span>On LinkedIn: Profile, More, Save to PDF</span>
          </label>
        </div>

        <div className="field">
          <label className="field-label" htmlFor="paste">Or paste your profile text</label>
          <textarea
            id="paste"
            rows={6}
            value={text}
            onChange={(e) => setText(e.target.value)}
            disabled={!!file}
            placeholder="Headline, About, Experience, Projects, Skills..."
          />
        </div>

        <div className="form-actions">
          <button className="btn btn-primary" onClick={handleAnalyze} disabled={loading}>
            {loading ? "Analyzing your profile…" : "Analyze profile"}
          </button>
          {file && (
            <button className="btn btn-ghost" onClick={() => setFile(null)} disabled={loading}>
              Remove PDF
            </button>
          )}
        </div>
        {loading && <div className="scan" role="progressbar" aria-label="Analyzing" />}
        {error && <p className="error" role="alert">{error}</p>}
      </section>

      {result && (
        <section className="results enter" aria-label="Analysis results">
          <div className="panel readout">
            <div className="readout-main">
              <ScoreRing value={sc.overall} max={10} size={116} />
              <div>
                <h2>Overall profile strength</h2>
                <p className="muted">Scored out of 10 for {role}.</p>
              </div>
            </div>
            <div className="readout-parts">
              {[["Headline", sc.headline], ["About", sc.about], ["Skills", sc.skills], ["Projects", sc.projects]].map(
                ([name, v]) => (
                  <div key={name} className="part">
                    <ScoreRing value={v} max={10} size={60} />
                    <span>{name}</span>
                  </div>
                )
              )}
            </div>
          </div>

          <div className="panel">
            <h2>Fix these first</h2>
            <p className="muted">In order of impact.</p>
            <ol className="priorities">
              {result.top_priorities.map((p, i) => (
                <li key={i}>{p}</li>
              ))}
            </ol>
          </div>

          <div className="panel">
            <h2>Headline</h2>
            <div className="compare">
              <div>
                <span className="tag">Now</span>
                <p className="was">{s.headline.current || "Not found in your profile"}</p>
              </div>
              <div>
                <span className="tag tag-new">Suggested</span>
                <p className="suggest">{s.headline.suggested}</p>
              </div>
            </div>
            <p className="muted">{s.headline.why}</p>
            <CopyButton text={s.headline.suggested} />
          </div>

          <div className="panel">
            <h2>About</h2>
            <p className="suggest pre">{s.about.suggested}</p>
            <p className="muted">{s.about.why}</p>
            <CopyButton text={s.about.suggested} />
          </div>

          <div className="panel">
            <h2>Skills</h2>
            <div className="chips">
              {s.skills.add.map((k, i) => (
                <span key={`a${i}`} className="chip chip-add">+ {k}</span>
              ))}
              {s.skills.remove.map((k, i) => (
                <span key={`r${i}`} className="chip chip-remove">− {k}</span>
              ))}
            </div>
            {s.skills.note && <p className="muted">{s.skills.note}</p>}
          </div>

          {s.projects.length > 0 && (
            <div className="panel">
              <h2>Projects</h2>
              {s.projects.map((p, i) => (
                <div key={i} className="project">
                  <h3>{p.name}</h3>
                  <p className="muted">{p.issue}</p>
                  <p className="suggest pre">{p.improved_description}</p>
                  <CopyButton text={p.improved_description} />
                </div>
              ))}
            </div>
          )}

          {s.missing_sections.length > 0 && (
            <div className="panel">
              <h2>Missing sections</h2>
              <div className="chips">
                {s.missing_sections.map((m, i) => (
                  <span key={i} className="chip">{m}</span>
                ))}
              </div>
            </div>
          )}

          <details className="panel raw">
            <summary>Structured profile data used for job matching</summary>
            <pre>{JSON.stringify(result.profile, null, 2)}</pre>
          </details>
        </section>
      )}
    </main>
  );
}
