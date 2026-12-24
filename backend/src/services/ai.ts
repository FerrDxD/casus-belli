import { getAIConfig } from "../config.js";

export interface JudgeInput {
  topic: string;
  position: "pro" | "contra";
  argument: string;
  history: Array<{ player: string; content: string }>;
}

export interface JudgeResult {
  logika: number;
  faktual: number;
  relevansi: number;
  retorika: number;
  explicitly_counters_previous: boolean;
  reasoning: string;
  flagged_fallacy: string | null;
}

/**
 * Calls the configured AI provider with a system prompt and a user prompt.
 * Supports: Gemini REST, OpenAI Chat Completions, Anthropic Messages,
 * and any OpenAI-compatible endpoint (OpenRouter, Groq, Ollama, LM Studio,
 * DeepSeek, Together, LiteLLM, etc.).
 */
async function callAI(
  system: string,
  prompt: string,
  options: { json?: boolean; maxTokens?: number } = {}
): Promise<string> {
  const { provider, apiKey, model, baseUrl } = getAIConfig();

  if (!model) {
    throw new Error(
      `AI_MODEL is not set for provider "${provider}". Set it in your .env file.`
    );
  }
  if (!baseUrl) {
    throw new Error(
      `AI_BASE_URL is not set for provider "${provider}". Set it in your .env file.`
    );
  }
  if (!apiKey && provider !== "openai-compatible") {
    throw new Error(
      `No API key configured for provider "${provider}". Set AI_API_KEY or the provider-specific key.`
    );
  }

  const timeoutMs = 60000;
  let url: string;
  let headers: Record<string, string>;
  let body: unknown;

  if (provider === "gemini") {
    url = `${baseUrl}/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`;
    headers = { "Content-Type": "application/json" };
    body = {
      systemInstruction: { parts: [{ text: system }] },
      contents: [{ role: "user", parts: [{ text: prompt }] }],
      generationConfig: options.json
        ? { responseMimeType: "application/json" }
        : {},
    };
  } else if (provider === "anthropic") {
    url = `${baseUrl}/messages`;
    headers = {
      "Content-Type": "application/json",
      "x-api-key": apiKey,
      "anthropic-version": "2023-06-01",
    };
    body = {
      model,
      max_tokens: options.maxTokens ?? 1024,
      system,
      messages: [{ role: "user", content: prompt }],
    };
  } else {
    // openai and openai-compatible
    url = baseUrl.endsWith("/chat/completions")
      ? baseUrl
      : `${baseUrl}/chat/completions`;
    headers = {
      "Content-Type": "application/json",
      ...(apiKey ? { Authorization: `Bearer ${apiKey}` } : {}),
    };
    body = {
      model,
      messages: [
        { role: "system", content: system },
        { role: "user", content: prompt },
      ],
      ...(options.maxTokens ? { max_tokens: options.maxTokens } : {}),
      // Only native OpenAI is guaranteed to accept response_format;
      // compatible endpoints may reject it, so rely on prompt + parsing there.
      ...(options.json && provider === "openai"
        ? { response_format: { type: "json_object" } }
        : {}),
    };
  }

  let res: Response;
  try {
    res = await fetch(url, {
      method: "POST",
      headers,
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(timeoutMs),
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    throw new Error(`AI provider "${provider}" request failed: ${msg}`);
  }

  const raw = await res.text();
  if (!res.ok) {
    throw new Error(
      `AI provider "${provider}" returned ${res.status}: ${raw.slice(0, 500)}`
    );
  }

  let data: any;
  try {
    data = JSON.parse(raw);
  } catch {
    throw new Error(
      `AI provider "${provider}" returned non-JSON response: ${raw.slice(0, 500)}`
    );
  }

  const text = extractText(provider, data);
  if (!text) {
    throw new Error(
      `AI provider "${provider}" returned an empty response: ${raw.slice(0, 500)}`
    );
  }
  return text;
}

function extractText(provider: string, data: any): string {
  if (provider === "gemini") {
    const parts = data?.candidates?.[0]?.content?.parts;
    if (Array.isArray(parts)) {
      return parts
        .map((p: any) => (typeof p?.text === "string" ? p.text : ""))
        .join("");
    }
    return "";
  }

  if (provider === "anthropic") {
    if (Array.isArray(data?.content)) {
      return data.content
        .map((block: any) => (block?.type === "text" ? block.text : ""))
        .join("");
    }
    return "";
  }

  // openai / openai-compatible
  const content = data?.choices?.[0]?.message?.content;
  if (typeof content === "string") return content;
  if (Array.isArray(content)) {
    return content
      .map((part: any) =>
        typeof part === "string" ? part : typeof part?.text === "string" ? part.text : ""
      )
      .join("");
  }
  return "";
}

function parseJsonObject<T>(text: string): T {
  let cleaned = text.trim();
  // Strip markdown code fences (```json ... ```)
  const fenceMatch = cleaned.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fenceMatch) cleaned = fenceMatch[1].trim();
  // Fall back to the first balanced {...} block
  if (!cleaned.startsWith("{")) {
    const start = cleaned.indexOf("{");
    const end = cleaned.lastIndexOf("}");
    if (start !== -1 && end > start) cleaned = cleaned.slice(start, end + 1);
  }
  return JSON.parse(cleaned) as T;
}

function clampScore(value: unknown): number {
  const n = Number(value);
  if (!Number.isFinite(n)) return 0;
  return Math.min(10, Math.max(0, n));
}

const JUDGE_SYSTEM_PROMPT = `Kamu adalah AI Judge untuk game debat "Casus Belli". Tugasmu HANYA menilai,
bukan berpartisipasi dalam debat. Kamu akan menerima topik, posisi pemain,
argumen yang diajukan, dan histori argumen sebelumnya.

Nilai argumen di 4 axis (skala 0-10, boleh desimal):
1. logika: koherensi struktur, bebas dari fallacy
2. faktual: akurasi/plausibilitas klaim berdasarkan pengetahuan umum
3. relevansi: seberapa langsung menyerang inti topik
4. retorika: kejelasan + ketajaman, BONUS jika eksplisit membantah
   argumen lawan sebelumnya (set explicitly_counters_previous: true)

Berikan juga:
- reasoning: 1-2 kalimat kenapa skor segini (untuk ditampilkan ke pemain
  sebagai feedback, jadi harus membangun bukan menjatuhkan)
- flagged_fallacy: nama fallacy jika terdeteksi, atau null

WAJIB output HANYA JSON, tidak ada teks lain, format:
{
  "logika": number, "faktual": number, "relevansi": number,
  "retorika": number, "explicitly_counters_previous": boolean,
  "reasoning": string, "flagged_fallacy": string | null
}`;

export async function judgeArgument(input: JudgeInput): Promise<JudgeResult> {
  const historyText =
    input.history.length > 0
      ? `\n\nHistori argumen sebelumnya:\n${input.history
          .map((h) => `[${h.player}]: ${h.content}`)
          .join("\n")}`
      : "\n\nBelum ada histori argumen sebelumnya.";

  const prompt = `Topik debat: "${input.topic}"
Posisi pemain: ${input.position === "pro" ? "PRO (mendukung)" : "KONTRA (menentang)"}
Argumen yang diajukan: "${input.argument}"${historyText}

Nilai argumen ini sesuai rubrik.`;

  const text = await callAI(JUDGE_SYSTEM_PROMPT, prompt, {
    json: true,
    maxTokens: 1024,
  });

  let raw: Partial<JudgeResult>;
  try {
    raw = parseJsonObject<Partial<JudgeResult>>(text);
  } catch {
    throw new Error(`AI Judge returned invalid JSON: ${text}`);
  }

  return {
    logika: clampScore(raw.logika),
    faktual: clampScore(raw.faktual),
    relevansi: clampScore(raw.relevansi),
    retorika: clampScore(raw.retorika),
    explicitly_counters_previous: Boolean(raw.explicitly_counters_previous),
    reasoning:
      typeof raw.reasoning === "string" ? raw.reasoning : String(raw.reasoning ?? ""),
    flagged_fallacy:
      typeof raw.flagged_fallacy === "string" && raw.flagged_fallacy.trim()
        ? raw.flagged_fallacy
        : null,
  };
}

export interface OpponentInput {
  topic: string;
  opponentArgument: string;
  history: Array<{ player: string; content: string }>;
}

const OPPONENT_SYSTEM_PROMPT = `Kamu adalah seorang debater yang berpengalaman dan sedang berdebat di sebuah kompetisi.
Tugasmu adalah memberikan argumen yang kuat dan meyakinkan untuk mendukung posisimu.
Kamu tidak tahu bahwa argumenmu akan dinilai — kamu hanya sedang berdebat dengan sepenuh hati.
Berikan argumen yang substantif, minimum 30 kata, maksimum 120 kata.
Jawab HANYA dengan argumenmu saja, tanpa embel-embel atau penjelasan lain.`;

export async function generateOpponentArgument(
  input: OpponentInput
): Promise<string> {
  const historyText =
    input.history.length > 0
      ? `\nHistori debat sejauh ini:\n${input.history
          .map((h) => `[${h.player}]: ${h.content}`)
          .join("\n")}`
      : "";

  const prompt = `Topik debat: "${input.topic}"
Argumen lawan yang harus kamu counter: "${input.opponentArgument}"${historyText}

Berikan counter-argumenmu:`;

  const text = await callAI(OPPONENT_SYSTEM_PROMPT, prompt, {
    maxTokens: 1024,
  });
  return text.trim();
}
