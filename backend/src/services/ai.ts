import { GoogleGenerativeAI } from "@google/generative-ai";
import { env } from "../config.js";

const genAI = new GoogleGenerativeAI(env.GEMINI_API_KEY);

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
  const model = genAI.getGenerativeModel({
    model: "gemini-2.0-flash",
    systemInstruction: JUDGE_SYSTEM_PROMPT,
    generationConfig: {
      responseMimeType: "application/json",
    },
  });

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

  const response = await model.generateContent(prompt);
  const text = response.response.text();

  try {
    const result = JSON.parse(text) as JudgeResult;
    // Clamp all scores to 0-10
    result.logika = Math.min(10, Math.max(0, result.logika));
    result.faktual = Math.min(10, Math.max(0, result.faktual));
    result.relevansi = Math.min(10, Math.max(0, result.relevansi));
    result.retorika = Math.min(10, Math.max(0, result.retorika));
    return result;
  } catch {
    throw new Error(`AI Judge returned invalid JSON: ${text}`);
  }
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
  const model = genAI.getGenerativeModel({
    model: "gemini-2.0-flash",
    systemInstruction: OPPONENT_SYSTEM_PROMPT,
  });

  const historyText =
    input.history.length > 0
      ? `\nHistori debat sejauh ini:\n${input.history
          .map((h) => `[${h.player}]: ${h.content}`)
          .join("\n")}`
      : "";

  const prompt = `Topik debat: "${input.topic}"
Argumen lawan yang harus kamu counter: "${input.opponentArgument}"${historyText}

Berikan counter-argumenmu:`;

  const response = await model.generateContent(prompt);
  return response.response.text().trim();
}
