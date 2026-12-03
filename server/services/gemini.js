// Shared helper for calling the Gemini API, with retry and a fallback model.
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const RETRYABLE = new Set([500, 502, 503, 504]);
const MAX_ATTEMPTS = 3;

async function requestOnce(model, { system, user, maxOutputTokens }) {
  const res = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-goog-api-key": process.env.GEMINI_API_KEY,
      },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: system }] },
        contents: [{ role: "user", parts: [{ text: user }] }],
        generationConfig: { responseMimeType: "application/json", maxOutputTokens },
      }),
    }
  );
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(data?.error?.message || `Gemini request failed (${res.status})`);
    err.status = res.status;
    throw err;
  }
  return (data.candidates?.[0]?.content?.parts || []).map((p) => p.text || "").join("");
}

export async function callGemini({ system, user, maxOutputTokens = 8000 }) {
  if (!process.env.GEMINI_API_KEY) {
    throw new Error("GEMINI_API_KEY is missing. Add it to server/.env");
  }

  const primary = process.env.GEMINI_MODEL || "gemini-2.5-flash";
  const fallback = process.env.GEMINI_FALLBACK_MODEL || "gemini-2.5-flash-lite";
  const models = fallback && fallback !== primary ? [primary, fallback] : [primary];

  let lastErr;
  for (const model of models) {
    for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
      try {
        return await requestOnce(model, { system, user, maxOutputTokens });
      } catch (err) {
        lastErr = err;
        if (err.status === 429) break; // quota hit on this model: try the fallback model right away
        if (!RETRYABLE.has(err.status)) throw err; // bad key, bad request, etc: retrying will not help
        if (attempt < MAX_ATTEMPTS) await sleep(1500 * attempt * attempt); // 1.5s, then 6s
      }
    }
  }

  const err = new Error(
    lastErr?.status === 429
      ? "Gemini rate limit reached. Wait a minute (or until tomorrow if the daily limit is used up) and try again."
      : "Gemini is busy right now. Please try again in a minute."
  );
  err.status = lastErr?.status || 503;
  throw err;
}
