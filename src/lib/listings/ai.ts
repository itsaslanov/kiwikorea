// Server only: calls the Google Gemini API (vision + JSON response) for the sell form's AI listing assistant.
// On only when GEMINI_API_KEY is set (same pattern as maps / realtime keys); without it the form works as before.
// Plain fetch, no SDK dependency. Setup: docs/ai-listing-setup.md.
import { CATEGORIES } from "@/constants/categories";
import { LISTING_AI, LISTING_AI_PROMPT } from "@/constants/listing-ai";
import { parseListingSuggestionText, type ListingSuggestion } from "./ai-suggestion";

export type ListingAiImage = { data: string; mimeType: "image/webp" | "image/jpeg" };

/** AI auto-fill is on when the Gemini API key is set. */
export function listingAiEnabled() {
  return Boolean(process.env.GEMINI_API_KEY?.trim());
}

const RESPONSE_SCHEMA = {
  type: "OBJECT",
  properties: {
    title: { type: "STRING" },
    category: { type: "STRING", enum: CATEGORIES.map((c) => c.slug) },
    price: { type: "INTEGER" },
    condition: { type: "STRING", enum: ["NEW", "GOOD", "FAIR", "FOR_PARTS"] },
    description: { type: "STRING" },
  },
  required: ["title", "category", "price", "condition", "description"],
  propertyOrdering: ["title", "category", "price", "condition", "description"],
};

type GeminiResponse = {
  candidates?: { content?: { parts?: { text?: string }[] } }[];
};

/** Ask Gemini to analyze the product photos together and return a validated listing suggestion. Null on failure. */
export async function generateListingSuggestion(images: ListingAiImage[]): Promise<ListingSuggestion | null> {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey || images.length === 0) return null;
  const model = process.env.GEMINI_MODEL?.trim() || LISTING_AI.defaultModel;
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`;

  try {
    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-goog-api-key": apiKey },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: LISTING_AI_PROMPT }] },
        contents: [
          {
            role: "user",
            parts: [
              { text: "Here are the product photos. Analyze them together and create the listing." },
              ...images.map((img) => ({ inlineData: { mimeType: img.mimeType, data: img.data } })),
            ],
          },
        ],
        generationConfig: {
          responseMimeType: "application/json",
          responseSchema: RESPONSE_SCHEMA,
          temperature: LISTING_AI.temperature,
          maxOutputTokens: LISTING_AI.maxOutputTokens,
        },
      }),
      signal: AbortSignal.timeout(LISTING_AI.timeoutMs),
      cache: "no-store",
    });
    if (!res.ok) {
      const detail = (await res.json().catch(() => null)) as { error?: { status?: string; message?: string } } | null;
      const message = detail?.error?.message?.slice(0, 200) ?? "";
      console.error(`[listing-ai] gemini → ${res.status} ${detail?.error?.status ?? ""} ${message}`.trim());
      return null;
    }
    const data = (await res.json()) as GeminiResponse;
    const text = (data.candidates?.[0]?.content?.parts ?? []).map((p) => p.text ?? "").join("");
    return parseListingSuggestionText(text);
  } catch (e) {
    console.error("[listing-ai] gemini request failed", e);
    return null;
  }
}
