import { config } from "dotenv";
config();

export type AIProvider = "gemini" | "openai" | "anthropic" | "openai-compatible";

export const AI_PROVIDERS: AIProvider[] = [
  "gemini",
  "openai",
  "anthropic",
  "openai-compatible",
];

function pick(...values: Array<string | undefined>): string {
  for (const value of values) {
    if (value && value.trim()) return value.trim();
  }
  return "";
}

const rawProvider = pick(process.env.AI_PROVIDER).toLowerCase();
let requestedProvider: AIProvider | "" = "";
if (rawProvider) {
  if ((AI_PROVIDERS as string[]).includes(rawProvider)) {
    requestedProvider = rawProvider as AIProvider;
  } else {
    console.warn(
      `⚠️  Unknown AI_PROVIDER "${rawProvider}" — expected one of: ${AI_PROVIDERS.join(", ")}. Auto-detecting instead.`
    );
  }
}

export const env = {
  PORT: process.env.PORT || "3001",
  DATABASE_URL: process.env.DATABASE_URL || "",
  NODE_ENV: process.env.NODE_ENV || "development",
  FRONTEND_URL: process.env.FRONTEND_URL || "http://localhost:5173",
};

export interface AIConfig {
  provider: AIProvider;
  apiKey: string;
  model: string;
  baseUrl: string;
}

const DEFAULT_BASE_URLS: Record<AIProvider, string> = {
  gemini: "https://generativelanguage.googleapis.com/v1beta",
  openai: "https://api.openai.com/v1",
  anthropic: "https://api.anthropic.com/v1",
  "openai-compatible": "",
};

const DEFAULT_MODELS: Record<AIProvider, string> = {
  gemini: "gemini-2.0-flash",
  openai: "gpt-4o-mini",
  anthropic: "claude-3-5-haiku-latest",
  "openai-compatible": "",
};

function detectProvider(): AIProvider {
  if (requestedProvider) return requestedProvider;
  if (pick(process.env.ANTHROPIC_API_KEY)) return "anthropic";
  if (pick(process.env.OPENAI_API_KEY)) return "openai";
  if (pick(process.env.GEMINI_API_KEY)) return "gemini";
  if (
    pick(
      process.env.AI_BASE_URL,
      process.env.OPENAI_BASE_URL,
      process.env.OPENAI_COMPATIBLE_BASE_URL
    )
  ) {
    return "openai-compatible";
  }
  return "gemini";
}

export function getAIConfig(): AIConfig {
  const provider = detectProvider();

  const apiKey = pick(
    process.env.AI_API_KEY,
    provider === "gemini" ? process.env.GEMINI_API_KEY : undefined,
    provider === "openai" ? process.env.OPENAI_API_KEY : undefined,
    provider === "anthropic" ? process.env.ANTHROPIC_API_KEY : undefined,
    provider === "openai-compatible"
      ? pick(
          process.env.OPENAI_COMPATIBLE_API_KEY,
          process.env.OPENAI_API_KEY
        )
      : undefined
  );

  const baseUrl =
    pick(
      provider === "openai-compatible"
        ? pick(
            process.env.AI_BASE_URL,
            process.env.OPENAI_BASE_URL,
            process.env.OPENAI_COMPATIBLE_BASE_URL
          )
        : undefined,
      process.env.AI_BASE_URL,
      DEFAULT_BASE_URLS[provider]
    ).replace(/\/+$/, "");

  const model =
    pick(process.env.AI_MODEL) ||
    (provider === "openai-compatible" ? "" : DEFAULT_MODELS[provider]);

  return { provider, apiKey, model, baseUrl };
}

/**
 * Optional separate judge model that scores both players' arguments.
 * AI_JUDGE_MODEL enables it; AI_JUDGE_BASE_URL and AI_JUDGE_API_KEY point it
 * at any OpenAI-compatible endpoint. Returns null when unset or when the
 * judge model is the main model, which would still judge its own argument.
 */
export function getJudgeAIConfig(): AIConfig | null {
  const main = getAIConfig();
  const model = pick(process.env.AI_JUDGE_MODEL);
  if (!model || model === main.model) return null;

  const judgeBaseUrl = pick(process.env.AI_JUDGE_BASE_URL);
  if (!judgeBaseUrl) return { ...main, model };

  return {
    provider: "openai-compatible",
    apiKey: pick(process.env.AI_JUDGE_API_KEY),
    model,
    baseUrl: judgeBaseUrl.replace(/\/+$/, ""),
  };
}

export function describeAIConfig(): string {
  const cfg = getAIConfig();
  return `${cfg.provider} (model: ${cfg.model || "unset"}, base: ${cfg.baseUrl || "unset"})`;
}

if (!process.env.DATABASE_URL) {
  console.warn("⚠️  DATABASE_URL not set — DB operations will fail");
}

const startupAI = getAIConfig();
if (!startupAI.apiKey && startupAI.provider !== "openai-compatible") {
  console.warn(
    `⚠️  No AI API key set for provider "${startupAI.provider}" — AI features will fail. ` +
      `Set AI_API_KEY or the provider-specific key (GEMINI_API_KEY / OPENAI_API_KEY / ANTHROPIC_API_KEY).`
  );
}
if (startupAI.provider === "openai-compatible" && !startupAI.baseUrl) {
  console.warn(
    "⚠️  AI_PROVIDER=openai-compatible but AI_BASE_URL is not set — AI features will fail"
  );
}
if (!startupAI.model) {
  console.warn(
    `⚠️  AI_MODEL not set for provider "${startupAI.provider}" — AI features will fail`
  );
}
