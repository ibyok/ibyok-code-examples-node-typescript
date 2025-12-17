#!/usr/bin/env tsx
/**
 * Anthropic SDK integration example.
 *
 * This example demonstrates:
 * - Retrieving an Anthropic API key from IBYOK
 * - Initializing the Anthropic client
 * - Making a message request
 * - Handling mock vs live mode
 *
 * Run with: npm run anthropic
 */

import { IBYOKClient, IBYOKError, normalizeEnv, VALID_ENVIRONMENTS, ENV_ALIASES } from "../src/index.js";

async function runAnthropicExample(env?: string): Promise<void> {
  console.log("=".repeat(60));
  console.log("Anthropic Integration Example");
  console.log("=".repeat(60));
  console.log();

  const keyId = process.env.ANTHROPIC_KEY_ID;
  if (!keyId) {
    console.log("[SKIP] ANTHROPIC_KEY_ID not set");
    console.log("       Set this environment variable to run this example");
    return;
  }

  try {
    // Get the API key from IBYOK
    console.log("Fetching Anthropic API key from IBYOK...");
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

    // Try to import Anthropic SDK
    let Anthropic: typeof import("@anthropic-ai/sdk").default;
    try {
      const anthropicModule = await import("@anthropic-ai/sdk");
      Anthropic = anthropicModule.default;
    } catch {
      console.log();
      console.log("[SKIP] Anthropic SDK not installed");
      console.log("       Run: npm install @anthropic-ai/sdk");
      return;
    }

    // Initialize Anthropic client
    console.log();
    console.log("Initializing Anthropic client...");
    const anthropic = new Anthropic({ apiKey: key.value });

    // Make a simple message request
    console.log("Making message request...");
    const message = await anthropic.messages.create({
      model: "claude-3-haiku-20240307",
      max_tokens: 50,
      messages: [{ role: "user", content: "Say 'Hello from IBYOK!' in 5 words or less." }],
    });

    console.log();
    console.log("[OK] Anthropic Response:");
    const content = message.content[0];
    if (content.type === "text") {
      console.log(`     ${content.text}`);
    }
  } catch (error) {
    if (error instanceof IBYOKError) {
      console.log(`[FAIL] IBYOK Error: ${error.message}`);
    } else if (error instanceof Error) {
      console.log(`[FAIL] Anthropic Error: ${error.message}`);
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

runAnthropicExample(env).catch((error) => {
  console.error("Unexpected error:", error);
  process.exit(1);
});
