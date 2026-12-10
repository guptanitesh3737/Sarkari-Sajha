// Gemini JSON helper over plain fetch (same model fallback chain/retries as the former Express server).
import type { Env } from '../env';

const MODELS = ['gemini-3.7-flash', 'gemini-flash-latest', 'gemini-3.1-flash-lite'];
const TTL_MS = 15 * 60_000;
const memo = new Map<string, { data: unknown; exp: number }>();

/**
 * Ask Gemini for JSON. `schemaHint` (optional) is appended to the prompt describing the expected shape.
 * Returns `fallback()` when no API key is set or every attempt fails.
 */
export async function callGeminiJson<T>(
  env: Env,
  prompt: string,
  schemaHint: string | undefined,
  fallback: () => T,
  systemInstruction?: string,
): Promise<T> {
  if (!env.GEMINI_API_KEY) return fallback();
  const fullPrompt = schemaHint ? `${prompt}\n\nRespond with JSON matching: ${schemaHint}` : prompt;
  const key = `${systemInstruction || ''}|${fullPrompt.slice(0, 300)}|${fullPrompt.length}`;
  const hit = memo.get(key);
  if (hit && hit.exp > Date.now()) return hit.data as T;

  for (let attempt = 0; attempt < MODELS.length; attempt++) {
    try {
      const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${MODELS[attempt]}:generateContent`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-goog-api-key': env.GEMINI_API_KEY },
        body: JSON.stringify({
          contents: [{ role: 'user', parts: [{ text: fullPrompt }] }],
          generationConfig: { responseMimeType: 'application/json' },
          ...(systemInstruction ? { systemInstruction: { parts: [{ text: systemInstruction }] } } : {}),
        }),
      });
      if (!res.ok) {
        const transient = [429, 500, 502, 503, 504].includes(res.status);
        console.warn(`Gemini ${MODELS[attempt]} -> ${res.status}`);
        if (transient && attempt < MODELS.length - 1) {
          await new Promise((r) => setTimeout(r, 600 * 2 ** attempt + Math.random() * 200));
          continue;
        }
        break;
      }
      const j: any = await res.json();
      const text: string | undefined = j?.candidates?.[0]?.content?.parts?.map((p: any) => p.text || '').join('');
      if (!text) continue;
      let parsed: T;
      try { parsed = JSON.parse(text) as T; }
      catch { parsed = JSON.parse(text.replace(/```json\n?|\n?```/g, '').trim()) as T; }
      if (memo.size > 200) memo.clear();
      memo.set(key, { data: parsed, exp: Date.now() + TTL_MS });
      return parsed;
    } catch (e) {
      console.warn('Gemini attempt failed:', String((e as Error).message).slice(0, 160));
    }
  }
  return fallback();
}
