import React, { useEffect, useState } from "react";
import ReactDOM from "react-dom/client";
import { API_BASE, getCode, setCode } from "./api.js";
import App from "./App.jsx";
import Jobs from "./Jobs.jsx";
import "./App.css";
import "./Jobs.css";

function Brand() {
  return (
    <div className="brand">
      <img src="/logo.png" width="40" height="40" alt="" className="brand-logo" />
      <span>Careerpilot</span>
    </div>
  );
}

function Status({ health }) {
  const api = health === null ? "checking" : health === false ? "offline" : "online";
  const db = health && health.db ? "connected" : "not connected";
  return (
    <div className="status" aria-live="polite">
      <span className="status-item">
        <i className={`dot ${api === "online" ? "ok" : api === "offline" ? "bad" : ""}`} />
        Server {api}
      </span>
      <span className="status-item">
        <i className={`dot ${health && health.db ? "ok" : health === null ? "" : "bad"}`} />
        Database {health === null ? "checking" : db}
      </span>
    </div>
  );
}

function Shell() {
  const [tab, setTab] = useState("profile");
  const [health, setHealth] = useState(null);
  const [needsCode, setNeedsCode] = useState(false);
  const [codeInput, setCodeInput] = useState("");

  useEffect(() => {
    let alive = true;
    fetch(`${API_BASE}/health`)
      .then((r) => r.json())
      .then((d) => {
        if (!alive) return;
        setHealth(d);
        if (d.locked && !getCode()) setNeedsCode(true);
      })
      .catch(() => alive && setHealth(false));
    const onAuth = () => setNeedsCode(true);
    window.addEventListener("careerpilot-auth", onAuth);
    return () => {
      alive = false;
      window.removeEventListener("careerpilot-auth", onAuth);
    };
  }, []);

  function submitCode(e) {
    e.preventDefault();
    if (!codeInput.trim()) return;
    setCode(codeInput.trim());
    window.location.reload();
  }

  return (
    <>
      <header className="topbar">
        <div className="topbar-inner">
          <Brand />
          <nav className="nav" aria-label="Sections">
            <button className="nav-btn" aria-current={tab === "profile" ? "page" : undefined} onClick={() => setTab("profile")}>
              Profile
            </button>
            <button className="nav-btn" aria-current={tab === "jobs" ? "page" : undefined} onClick={() => setTab("jobs")}>
              Jobs
            </button>
          </nav>
          <Status health={health} />
        </div>
      </header>
      {needsCode && (
        <div className="gate" role="dialog" aria-modal="true" aria-labelledby="gate-title">
          <form className="panel gate-card" onSubmit={submitCode}>
            <h2 id="gate-title">Enter access code</h2>
            <p className="muted">This demo is private to protect its API quota. Enter the code you were given.</p>
            <input
              type="password"
              autoFocus
              aria-label="Access code"
              value={codeInput}
              onChange={(e) => setCodeInput(e.target.value)}
              placeholder="Access code"
            />
            <button className="btn btn-primary" type="submit">Unlock</button>
          </form>
        </div>
      )}
      <div hidden={tab !== "profile"}>
        <App />
      </div>
      <div hidden={tab !== "jobs"}>
        <Jobs />
      </div>
    </>
  );
}

ReactDOM.createRoot(document.getElementById("root")).render(<Shell />);
