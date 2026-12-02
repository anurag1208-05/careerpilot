// Small shared helper for calling the Gemini API.
export async function callGemini({ system, user, maxOutputTokens = 8000 }) {
  if (!process.env.GEMINI_API_KEY) {
    throw new Error("GEMINI_API_KEY is missing. Add it to server/.env");
  }
  const model = process.env.GEMINI_MODEL || "gemini-2.5-flash";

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
    const err = new Error(
      res.status === 429
        ? "Gemini rate limit reached. Wait a minute (or until tomorrow if the daily limit is used up) and try again."
        : data?.error?.message || `Gemini request failed (${res.status})`
    );
    err.status = res.status;
    throw err;
  }

  return (data.candidates?.[0]?.content?.parts || []).map((p) => p.text || "").join("");
}
