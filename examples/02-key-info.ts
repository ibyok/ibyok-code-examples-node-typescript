#!/usr/bin/env tsx
/**
 * Get key metadata without the decrypted value.
 *
 * This example demonstrates:
 * - GET /external/keys/:id/info endpoint
 * - Retrieving metadata (name, type, timestamps)
 * - Checking mode info without using quota
 * - Using the env parameter
 *
 * Does NOT count against quota.
 *
 * Run with: npm run key-info
 */

import { IBYOKClient, IBYOKError, normalizeEnv, VALID_ENVIRONMENTS, ENV_ALIASES } from "../src/index.js";

async function getKeyInfo(keyId: string, env?: string): Promise<void> {
  console.log(`Fetching info for key: ${keyId}`);
  if (env) {
    console.log(`Environment: ${env}`);
  }
  console.log("-".repeat(50));

  try {
    const client = new IBYOKClient();
    const info = await client.getKeyInfo(keyId, env);

    console.log();
    console.log(`Key ID:     ${info.keyId}`);
    console.log(`Name:       ${info.name}`);
    console.log(`LLM Type:   ${info.llmType}`);
    console.log(`Created:    ${info.createdAt}`);
    console.log(`Updated:    ${info.updatedAt}`);
    console.log(`Last Used:  ${info.lastUsed || "Never"}`);
    console.log();
    console.log("Mode Info:");
    console.log(`  Environment:    ${info.modeInfo.environment}`);
    console.log(`  Effective Mode: ${info.modeInfo.effectiveMode}`);
    console.log(`  Source:         ${info.modeInfo.source}`);

    if (info.modeInfo.effectiveMode === "mock") {
      console.log();
      console.log("[WARN] Key is in MOCK mode - value will not be real");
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
  console.log("Usage: tsx examples/02-key-info.ts <key_id> [--env=development|staging|production]");
  console.log("   Or: Set OPENAI_KEY_ID environment variable");
  process.exit(1);
}

getKeyInfo(keyId, env).catch((error) => {
  console.error("Unexpected error:", error);
  process.exit(1);
});
