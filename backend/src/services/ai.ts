import { getAIConfig, getJudgeAIConfig, type AIConfig } from "../config.js";

export interface JudgeInput {
  topic: string;
  position: "pro" | "contra";
  argument: string;
  history: Array<{ player: string; content: string }>;
  /** When set, `argument` is a rebuttal aimed at this opponent argument. */
  rebuttalTarget?: string;
}

// The provider answered 200 OK but with no text. Safe to retry.
export class EmptyAIResponseError extends Error {
  constructor(provider: string) {
    super(`AI provider "${provider}" returned an empty response`);
    this.name = "EmptyAIResponseError";
  }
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
  options: { json?: boolean; maxTokens?: number; config?: AIConfig } = {}
): Promise<string> {
  const { provider, apiKey, model, baseUrl } = options.config ?? getAIConfig();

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
    console.error(
      `AI provider "${provider}" HTTP ${res.status}: ${raw.slice(0, 500)}`
    );
    throw new Error(`AI provider "${provider}" returned HTTP ${res.status}`);
  }

  let data: any;
  try {
    data = JSON.parse(raw);
  } catch {
    console.error(
      `AI provider "${provider}" non-JSON response: ${raw.slice(0, 500)}`
    );
    throw new Error(`AI provider "${provider}" returned a non-JSON response`);
  }

  const text = extractText(provider, data);
  if (!text) {
    throw new EmptyAIResponseError(provider);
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

// Shared rubric so the human judge and the opponent's self-judge use the same standard.
const RUBRIC_TEXT = `Nilai argumen di 4 axis (skala 0-10, boleh desimal):
1. logika: koherensi struktur, bebas dari fallacy
2. faktual: akurasi/plausibilitas klaim berdasarkan pengetahuan umum
3. relevansi: seberapa langsung menyerang inti topik
4. retorika: kejelasan + ketajaman, BONUS jika eksplisit membantah
   argumen lawan sebelumnya (set explicitly_counters_previous: true hanya
   jika argumen benar-benar menyebut poin lawan; jika ragu, set false)

Berikan juga:
- reasoning: 1-2 kalimat kenapa skor segini (untuk ditampilkan ke pemain
  sebagai feedback, jadi harus membangun bukan menjatuhkan)
- flagged_fallacy: nama fallacy jika terdeteksi, atau null`;

const SCORE_ANCHORS = `Patokan skor (berlaku sama untuk argumen siapa pun, termasuk milikmu sendiri):
- 9-10: luar biasa, bukti kuat, nyaris tanpa cela
- 7-8: kuat dan meyakinkan
- 5-6: cukup, ada kelemahan yang jelas
- 3-4: lemah, klaim tanpa dukungan
- 0-2: buruk atau di luar topik
Jika ragu antara dua angka, pilih angka yang lebih rendah.`;

const JUDGE_SYSTEM_PROMPT = `Kamu adalah AI Judge untuk game debat "Casus Belli". Tugasmu HANYA menilai,
bukan berpartisipasi dalam debat. Kamu akan menerima topik, posisi pemain,
argumen yang diajukan, dan histori argumen sebelumnya.

${RUBRIC_TEXT}

${SCORE_ANCHORS}

WAJIB output HANYA JSON, tidak ada teks lain, format:
{
  "logika": number, "faktual": number, "relevansi": number,
  "retorika": number, "explicitly_counters_previous": boolean,
  "reasoning": string, "flagged_fallacy": string | null
}`;

function normalizeJudgeResult(raw: Partial<JudgeResult> | null | undefined): JudgeResult {
  const r = raw ?? {};
  return {
    logika: clampScore(r.logika),
    faktual: clampScore(r.faktual),
    relevansi: clampScore(r.relevansi),
    retorika: clampScore(r.retorika),
    explicitly_counters_previous: Boolean(r.explicitly_counters_previous),
    reasoning:
      typeof r.reasoning === "string" ? r.reasoning : String(r.reasoning ?? ""),
    flagged_fallacy:
      typeof r.flagged_fallacy === "string" && r.flagged_fallacy.trim()
        ? r.flagged_fallacy
        : null,
  };
}

export async function judgeArgument(input: JudgeInput): Promise<JudgeResult> {
  const historyText =
    input.history.length > 0
      ? `\n\nHistori argumen sebelumnya:\n${input.history
          .map((h) => `[${h.player}]: ${h.content}`)
          .join("\n")}`
      : "\n\nBelum ada histori argumen sebelumnya.";

  const rebuttalText = input.rebuttalTarget
    ? `\n\nIni adalah SANGGAHAN terhadap argumen lawan berikut:\n"${input.rebuttalTarget}"\nNilai terutama ketajaman bantahannya: apakah ia langsung menyerang poin lawan itu dengan bukti/logika (explicitly_counters_previous: true hanya jika benar-benar membantah poin tersebut; sanggahan yang meleset atau sekadar mengulang argumen sendiri bukan bantahan).`
    : "";

  const prompt = `Topik debat: "${input.topic}"
Posisi pemain: ${input.position === "pro" ? "PRO (mendukung)" : "KONTRA (menentang)"}
Argumen yang diajukan: "${input.argument}"${historyText}${rebuttalText}

Nilai argumen ini sesuai rubrik.`;

  const text = await callAI(JUDGE_SYSTEM_PROMPT, prompt, {
    json: true,
    // Reasoning models spend part of this budget on hidden reasoning before
    // the JSON answer, so 1024 tokens can cut the JSON off mid-object.
    maxTokens: 2048,
    // Both players' arguments go to the same judge model when one is set.
    config: getJudgeAIConfig() ?? undefined,
  });

  let raw: Partial<JudgeResult>;
  try {
    raw = parseJsonObject<Partial<JudgeResult>>(text);
  } catch {
    console.error(`AI Judge invalid JSON: ${text.slice(0, 500)}`);
    throw new Error("AI Judge returned invalid JSON");
  }

  return normalizeJudgeResult(raw);
}

export interface OpponentInput {
  topic: string;
  position: "pro" | "contra";
  opponentArgument: string;
  history: Array<{ player: string; content: string }>;
}

function positionLabel(position: "pro" | "contra"): string {
  return position === "pro" ? "PRO (mendukung)" : "KONTRA (menentang)";
}

const OPPONENT_RULES = `Berikan argumen yang substantif, minimum 30 kata, maksimum 120 kata.
Tulis argumen yang kuat dan meyakinkan untuk mendukung posisimu.`;

const OPPONENT_SYSTEM_PROMPT = `Kamu adalah seorang debater yang berpengalaman dan sedang berdebat di sebuah kompetisi.
Tugasmu adalah memberikan argumen yang kuat dan meyakinkan untuk mendukung posisimu.
${OPPONENT_RULES}
Jawab HANYA dengan argumenmu saja, tanpa embel-embel atau penjelasan lain.`;

function historyBlock(history: Array<{ player: string; content: string }>): string {
  return history.length > 0
    ? `\nHistori debat sejauh ini:\n${history
        .map((h) => `[${h.player}]: ${h.content}`)
        .join("\n")}`
    : "";
}

export async function generateOpponentArgument(
  input: OpponentInput
): Promise<string> {
  const prompt = `Topik debat: "${input.topic}"
Posisimu: ${positionLabel(input.position)}
Argumen lawan yang harus kamu counter: "${input.opponentArgument}"${historyBlock(input.history)}

Berikan counter-argumenmu:`;

  const text = await callAI(OPPONENT_SYSTEM_PROMPT, prompt, {
    maxTokens: 1024,
  });
  return text.trim();
}

// One call: the AI writes its argument first, then judges that text with the
// same rubric and anchors as the human judge. Anti-bias rules keep the score fair.
const OPPONENT_TURN_SYSTEM_PROMPT = `Kamu menjalankan dua peran terpisah dalam satu jawaban untuk game debat "Casus Belli".

PERAN 1 — DEBATER (isi field "argument"):
Kamu debater berpengalaman yang sedang berdebat di kompetisi. Tulis balasan untuk posisimu.
${OPPONENT_RULES}

PERAN 2 — HAKIM (isi field "penilaian"):
Nilai field "argument" yang baru kamu tulis, bukan argumen lawan. Pakai rubrik yang sama dengan penilaian argumen manusia. Saat menilai, anggap teks itu ditulis pemain lain:
- Jangan menaikkan atau menurunkan skor karena kamu yang menulisnya.
- Nilai teksnya saja. Maksud yang tidak tertulis tidak dihitung.
- Periksa fallacy dengan jujur, termasuk pada argumenmu sendiri.
- Jika ragu antara dua angka, pilih angka yang lebih rendah.

${RUBRIC_TEXT}

${SCORE_ANCHORS}

WAJIB output HANYA JSON, tidak ada teks lain, format:
{
  "argument": string,
  "penilaian": {
    "logika": number, "faktual": number, "relevansi": number,
    "retorika": number, "explicitly_counters_previous": boolean,
    "reasoning": string, "flagged_fallacy": string | null
  }
}`;

// A model scored its own argument 0.9 points higher on average than an
// independent judge model did (Upstage Solar Mini 4.5, 6 AI arguments).
// Subtract that amount from self-judged AI scores so both players are scored
// by the same standard.
function calibrateSelfJudge(result: JudgeResult): JudgeResult {
  const lower = (value: number) =>
    Math.max(0, Math.round((value - 0.9) * 10) / 10);
  return {
    ...result,
    logika: lower(result.logika),
    faktual: lower(result.faktual),
    relevansi: lower(result.relevansi),
    retorika: lower(result.retorika),
  };
}

// Judge a drafted AI argument with the same rubric as the human, applying the
// self-judge calibration when no separate judge model is configured.
export async function judgeAIOpponentArgument(
  input: JudgeInput
): Promise<JudgeResult> {
  const result = await judgeArgument(input);
  return getJudgeAIConfig() ? result : calibrateSelfJudge(result);
}

export interface OpponentTurnResult {
  argument: string;
  judgeResult: JudgeResult;
}

interface CombinedOpponentResponse {
  argument?: unknown;
  penilaian?: Partial<JudgeResult>;
}

export async function resolveOpponentTurn(
  input: OpponentInput
): Promise<OpponentTurnResult> {
  const judgeConfig = getJudgeAIConfig();

  // Without a separate judge, one call does both jobs: the main model writes
  // its argument and scores it. The score is then calibrated for self-judge
  // bias. A broken answer falls through to the two-call path below.
  if (!judgeConfig) {
    const prompt = `Topik debat: "${input.topic}"
Posisimu: ${positionLabel(input.position)}
Argumen lawan yang harus kamu counter: "${input.opponentArgument}"${historyBlock(input.history)}

1. Tulis counter-argumenmu di field "argument".
2. Nilai argumen itu di field "penilaian" sesuai rubrik.`;

    try {
      const text = await callAI(OPPONENT_TURN_SYSTEM_PROMPT, prompt, {
        json: true,
        maxTokens: 2048,
      });

      const raw = parseJsonObject<CombinedOpponentResponse>(text);
      const argument =
        typeof raw.argument === "string" ? raw.argument.trim() : "";
      const penilaian = raw.penilaian;

      if (!argument || !penilaian || typeof penilaian !== "object") {
        throw new Error("Combined response is missing argument or penilaian");
      }
      // Every score must be a real number; otherwise fall back instead of
      // scoring the AI argument as all zeros.
      for (const key of [
        "logika",
        "faktual",
        "relevansi",
        "retorika",
      ] as const) {
        const value: unknown = (penilaian as Record<string, unknown>)[key];
        if (
          value === null ||
          value === undefined ||
          value === "" ||
          !Number.isFinite(Number(value))
        ) {
          throw new Error(`Combined response has an invalid ${key} score`);
        }
      }

      return {
        argument,
        judgeResult: calibrateSelfJudge(normalizeJudgeResult(penilaian)),
      };
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      console.warn(
        `Combined opponent turn failed, falling back to two calls: ${msg}`
      );
    }
  }

  // Two calls: the main model writes the argument, then judgeArgument scores
  // it with the separate judge model, or with the main model (self-judge).
  const argument = await generateOpponentArgument(input);
  const judgeResult = await judgeArgument({
    topic: input.topic,
    position: input.position,
    argument,
    history: input.history,
  });
  return {
    argument,
    judgeResult: judgeConfig ? judgeResult : calibrateSelfJudge(judgeResult),
  };
}

const AI_TURN_ATTEMPTS = 3;

// Generate only the AI's argument, with the same retry policy as a full turn.
// The client shows this text in the chronicle while the judge scores it.
export async function generateOpponentArgumentWithRetry(
  input: OpponentInput
): Promise<string> {
  for (let attempt = 1; ; attempt++) {
    try {
      return await generateOpponentArgument(input);
    } catch (err) {
      if (!(err instanceof EmptyAIResponseError) || attempt === AI_TURN_ATTEMPTS) {
        throw err;
      }
      console.warn(
        `AI argument returned an empty response (attempt ${attempt}/${AI_TURN_ATTEMPTS}), retrying`
      );
      await new Promise((resolve) => setTimeout(resolve, 500));
    }
  }
}

// Retry the AI turn when the provider sends an empty answer.
export async function resolveOpponentTurnWithRetry(
  input: OpponentInput
): Promise<OpponentTurnResult> {
  for (let attempt = 1; ; attempt++) {
    try {
      return await resolveOpponentTurn(input);
    } catch (err) {
      if (!(err instanceof EmptyAIResponseError) || attempt === AI_TURN_ATTEMPTS) {
        throw err;
      }
      console.warn(
        `AI turn returned an empty response (attempt ${attempt}/${AI_TURN_ATTEMPTS}), retrying`
      );
      await new Promise((resolve) => setTimeout(resolve, 500));
    }
  }
}
