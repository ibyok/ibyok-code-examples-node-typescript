#!/usr/bin/env tsx
/**
 * Retrieve the decrypted value of an API key.
 *
 * This example demonstrates:
 * - GET /external/keys/:id/value endpoint
 * - Retrieving the actual decrypted key value
 * - Checking mode info before using the key
 * - Using the env parameter
 *
 * WARNING: This endpoint COUNTS against your monthly quota.
 * Use GET /external/keys/:id/info when you only need metadata.
 *
 * Run with: npm run key-value
 */

import { IBYOKClient, IBYOKError, normalizeEnv, VALID_ENVIRONMENTS, ENV_ALIASES } from "../src/index.js";

function maskValue(value: string): string {
  if (value.length > 12) {
    return `${value.slice(0, 8)}...${value.slice(-4)}`;
  }
  return "***";
}

async function getKeyValue(
  keyId: string,
  showValue: boolean,
  env?: string
): Promise<void> {
  console.log(`Fetching value for key: ${keyId}`);
  if (env) {
    console.log(`Environment: ${env}`);
  }
  console.log("-".repeat(50));

  try {
    const client = new IBYOKClient();
    const key = await client.getKeyValue(keyId, env);

    console.log();
    console.log(`Key ID:    ${key.keyId}`);
    console.log(`Name:      ${key.name}`);
    console.log(`LLM Type:  ${key.llmType}`);
    console.log();
    console.log("Mode Info:");
    console.log(`  Environment:    ${key.modeInfo.environment}`);
    console.log(`  Effective Mode: ${key.modeInfo.effectiveMode}`);
    console.log(`  Source:         ${key.modeInfo.source}`);
    console.log();

    if (showValue) {
      console.log(`Value: ${key.value}`);
      console.log();
      console.log("[WARN] Full value displayed - keep this secret!");
    } else {
      console.log(`Value: ${maskValue(key.value)}`);
      console.log();
      console.log("(Use --show-value to display full value)");
    }

    if (key.modeInfo.effectiveMode === "mock") {
      console.log();
      console.log("[WARN] Key is in MOCK mode - value is not real");
    } else {
      console.log();
      console.log("[OK] Key is in LIVE mode - ready for use");
    }
  } catch (error) {
    if (error instanceof IBYOKError) {
      console.log(`[FAIL] API Error: ${error.message}`);
      console.log(`       Status: ${error.statusCode}`);
    } else {
      throw error;
    }
  }
}

// Main
const args = process.argv.slice(2).filter((a) => !a.startsWith("--"));
const showValue = process.argv.includes("--show-value");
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

const keyId = args[0] || process.env.OPENAI_KEY_ID;

if (!keyId) {
  console.log("Usage: tsx examples/03-get-key-value.ts <key_id> [--show-value] [--env=dev|development]");
  console.log("   Or: Set OPENAI_KEY_ID environment variable");
  console.log();
  console.log("Options:");
  console.log("  --show-value  Display the actual key value (use with caution)");
  console.log("  --env=VALUE   Specify environment (dev, stage, prod or full names)");
  process.exit(1);
}

getKeyValue(keyId, showValue, env).catch((error) => {
  console.error("Unexpected error:", error);
  process.exit(1);
});
