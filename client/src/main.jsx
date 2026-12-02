import React, { useEffect, useState } from "react";
import ReactDOM from "react-dom/client";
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

  useEffect(() => {
    let alive = true;
    fetch("/api/health")
      .then((r) => r.json())
      .then((d) => alive && setHealth(d))
      .catch(() => alive && setHealth(false));
    return () => {
      alive = false;
    };
  }, []);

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
