// All API calls go through here so the base URL and access code are handled in one place.
// Local dev: Vite proxies /api to localhost:5000. Production: set VITE_API_URL to the server URL.
export const API_BASE = (import.meta.env.VITE_API_URL || "/api").replace(/\/$/, "");
const KEY = "careerpilot_access_code";

export function getCode() {
  try { return localStorage.getItem(KEY) || ""; } catch { return ""; }
}
export function setCode(v) {
  try { localStorage.setItem(KEY, v); } catch { /* storage blocked */ }
}
export function clearCode() {
  try { localStorage.removeItem(KEY); } catch { /* storage blocked */ }
}

export async function apiFetch(path, options = {}) {
  const headers = { ...(options.headers || {}) };
  const code = getCode();
  if (code) headers["x-access-code"] = code;
  const res = await fetch(`${API_BASE}${path}`, { ...options, headers });
  if (res.status === 401) {
    clearCode();
    window.dispatchEvent(new Event("careerpilot-auth"));
  }
  return res;
}
