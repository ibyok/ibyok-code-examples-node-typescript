#!/usr/bin/env tsx
/**
 * Google Gemini SDK integration example.
 *
 * This example demonstrates:
 * - Retrieving a Gemini API key from IBYOK
 * - Initializing the Gemini client
 * - Making a generate content request
 * - Handling mock vs live mode
 *
 * Run with: npm run gemini
 */

import { IBYOKClient, IBYOKError, normalizeEnv, VALID_ENVIRONMENTS, ENV_ALIASES } from "../src/index.js";

async function runGeminiExample(env?: string): Promise<void> {
  console.log("=".repeat(60));
  console.log("Gemini Integration Example");
  console.log("=".repeat(60));
  console.log();

  const keyId = process.env.GEMINI_KEY_ID;
  if (!keyId) {
    console.log("[SKIP] GEMINI_KEY_ID not set");
    console.log("       Set this environment variable to run this example");
    return;
  }

  try {
    // Get the API key from IBYOK
    console.log("Fetching Gemini API key from IBYOK...");
    const client = new IBYOKClient();
    const key = await client.getKeyValue(keyId, env);

    console.log(`[OK] Retrieved key: ${key.name}`);
    console.log(`     Mode: ${key.modeInfo.effectiveMode}`);
    console.log(`     Env:  ${key.modeInfo.environment}`);

    if (key.modeInfo.effectiveMode === "mock") {
      console.log();
      console.log("[WARN] Key is in MOCK mode - skipping actual API call");
      console.log("       Set key to LIVE mode in IBYOK dashboard to test");
      return;
    }

    // Try to import Gemini SDK
    let GoogleGenerativeAI: typeof import("@google/generative-ai").GoogleGenerativeAI;
    try {
      const geminiModule = await import("@google/generative-ai");
      GoogleGenerativeAI = geminiModule.GoogleGenerativeAI;
    } catch {
      console.log();
      console.log("[SKIP] Gemini SDK not installed");
      console.log("       Run: npm install @google/generative-ai");
      return;
    }

    // Initialize Gemini client
    console.log();
    console.log("Initializing Gemini client...");
    const genAI = new GoogleGenerativeAI(key.value);
    const model = genAI.getGenerativeModel({ model: "gemini-pro" });

    // Make a simple generate content request
    console.log("Making generate content request...");
    const result = await model.generateContent(
      "Say 'Hello from IBYOK!' in 5 words or less."
    );
    const response = await result.response;

    console.log();
    console.log("[OK] Gemini Response:");
    console.log(`     ${response.text()}`);
  } catch (error) {
    if (error instanceof IBYOKError) {
      console.log(`[FAIL] IBYOK Error: ${error.message}`);
    } else if (error instanceof Error) {
      console.log(`[FAIL] Gemini Error: ${error.message}`);
    } else {
      throw error;
    }
  }
}

// Main
let env = process.env.IBYOK_ENV;

// Parse --env flag
for (let i = 0; i < process.argv.length; i++) {
  if (process.argv[i] === "--env" && process.argv[i + 1]) {
    env = process.argv[i + 1];
  } else if (process.argv[i]?.startsWith("--env=")) {
    env = process.argv[i].split("=")[1];
  }
}

// Normalize env
if (env) {
  try {
    env = normalizeEnv(env);
  } catch {
    const validOptions = [...VALID_ENVIRONMENTS, ...Object.keys(ENV_ALIASES)];
    console.log(`Invalid environment: ${env}`);
    console.log(`Valid values: ${validOptions.join(", ")}`);
    process.exit(1);
  }
}

runGeminiExample(env).catch((error) => {
  console.error("Unexpected error:", error);
  process.exit(1);
});
