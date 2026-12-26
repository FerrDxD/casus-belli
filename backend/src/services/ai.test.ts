import { test, afterEach } from "node:test";
import assert from "node:assert/strict";

// config.ts reads these once at import time, so set them before importing ai.
process.env.AI_PROVIDER = "openai-compatible";
process.env.AI_BASE_URL = "http://127.0.0.1:1/v1";
process.env.AI_MODEL = "test-model";
process.env.AI_API_KEY = "test";
// Keep the test hermetic: an empty value stops dotenv from loading a local
// AI_JUDGE_MODEL from backend/.env and changing the two-call code path.
process.env.AI_JUDGE_MODEL = "";

const { resolveOpponentTurnWithRetry, EmptyAIResponseError } = await import(
  "./ai.js"
);

const originalFetch = globalThis.fetch;

afterEach(() => {
  globalThis.fetch = originalFetch;
});

const input = {
  topic: "Topik uji",
  position: "pro" as const,
  opponentArgument: "Argumen lawan untuk diuji.",
  history: [],
};

const validCombined = JSON.stringify({
  argument: "Argumen balasan AI yang valid untuk pengujian.",
  penilaian: {
    logika: 7,
    faktual: 7,
    relevansi: 7,
    retorika: 7,
    explicitly_counters_previous: true,
    reasoning: "Cukup baik.",
    flagged_fallacy: null,
  },
});

function emptyReply() {
  return new Response(
    JSON.stringify({ choices: [{ message: { content: "" } }] }),
    { status: 200, headers: { "Content-Type": "application/json" } }
  );
}

function validReply() {
  return new Response(
    JSON.stringify({ choices: [{ message: { content: validCombined } }] }),
    { status: 200, headers: { "Content-Type": "application/json" } }
  );
}

test("retry succeeds after the provider sends empty answers", async () => {
  let calls = 0;
  globalThis.fetch = (async () => {
    calls++;
    // Attempt 1: combined call and two-call fallback both empty.
    // Attempt 2: combined call succeeds.
    return calls <= 2 ? emptyReply() : validReply();
  }) as unknown as typeof fetch;

  const result = await resolveOpponentTurnWithRetry(input);

  assert.equal(result.argument, "Argumen balasan AI yang valid untuk pengujian.");
  assert.equal(calls, 3);
});

test("retry gives up after three attempts and throws EmptyAIResponseError", async () => {
  let calls = 0;
  globalThis.fetch = (async () => {
    calls++;
    return emptyReply();
  }) as unknown as typeof fetch;

  await assert.rejects(
    () => resolveOpponentTurnWithRetry(input),
    EmptyAIResponseError
  );
  // 3 attempts, each with a combined call plus a two-call fallback.
  assert.equal(calls, 6);
});
