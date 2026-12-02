const MAX_CHARS = 20000;

const SYSTEM_PROMPT = `You are a blunt, practical career coach reviewing a student's LinkedIn profile.
You will receive the profile text and a target role. Respond with ONLY a valid JSON object. No markdown, no code fences, no commentary.

Rules:
- Base everything on the profile text. Never invent experience, skills, companies or numbers.
- If something is missing, say it is missing; do not make it up.
- Suggested rewrites must only use facts present in the profile. Use placeholders like [add metric] where a number would help.
- Be specific and actionable. No motivational filler.
- Scores are integers from 0 to 10.

JSON shape:
{
  "profile": {
    "name": string,
    "headline": string,
    "location": string,
    "about": string,
    "skills": string[],
    "experience": [{ "title": string, "company": string, "duration": string, "highlights": string[] }],
    "projects": [{ "name": string, "tech": string[], "description": string }],
    "education": [{ "school": string, "degree": string, "years": string }],
    "certifications": string[]
  },
  "scores": { "headline": number, "about": number, "skills": number, "projects": number, "overall": number },
  "top_priorities": string[],
  "suggestions": {
    "headline": { "current": string, "suggested": string, "why": string },
    "about": { "suggested": string, "why": string },
    "skills": { "add": string[], "remove": string[], "note": string },
    "projects": [{ "name": string, "issue": string, "improved_description": string }],
    "missing_sections": string[]
  }
}

Use empty strings or empty arrays when a field is not present in the profile.
top_priorities: the 3 to 5 highest-impact fixes, in order.`;

function extractJson(raw) {
  const start = raw.indexOf("{");
  const end = raw.lastIndexOf("}");
  if (start === -1 || end === -1) throw new Error("Model did not return JSON.");
  return JSON.parse(raw.slice(start, end + 1));
}

export async function analyzeProfile(profileText, targetRole) {
  if (!process.env.GEMINI_API_KEY) {
    throw new Error("GEMINI_API_KEY is missing. Add it to server/.env");
  }

  const model = process.env.GEMINI_MODEL || "gemini-2.5-flash";
  const userContent = `Target role: ${targetRole}\n\nLinkedIn profile text:\n"""\n${profileText.slice(0, MAX_CHARS)}\n"""`;

  const res = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-goog-api-key": process.env.GEMINI_API_KEY,
      },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: SYSTEM_PROMPT }] },
        contents: [{ role: "user", parts: [{ text: userContent }] }],
        generationConfig: {
          responseMimeType: "application/json",
          maxOutputTokens: 8000,
        },
      }),
    }
  );

  const data = await res.json();
  if (!res.ok) {
    throw new Error(data?.error?.message || `Gemini request failed (${res.status})`);
  }

  const raw = (data.candidates?.[0]?.content?.parts || []).map((p) => p.text || "").join("");
  return extractJson(raw);
}
