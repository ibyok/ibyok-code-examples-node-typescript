#!/usr/bin/env tsx
/**
 * Validate that a key exists and check ownership.
 *
 * This example demonstrates:
 * - POST /external/keys/validate endpoint
 * - Checking key validity before retrieval
 * - Understanding ownership
 * - Using the env parameter
 *
 * Does NOT count against quota.
 *
 * Run with: npm run validate-key
 */

import { IBYOKClient, IBYOKError, normalizeEnv, VALID_ENVIRONMENTS, ENV_ALIASES } from "../src/index.js";

async function validateKey(keyId: string, env?: string): Promise<void> {
  console.log(`Validating key: ${keyId}`);
  if (env) {
    console.log(`Environment: ${env}`);
  }
  console.log("-".repeat(50));

  try {
    const client = new IBYOKClient();
    const validation = await client.validateKey(keyId, env);

    console.log();
    console.log(`Valid:     ${validation.valid}`);
    console.log(`Key ID:    ${validation.keyId}`);
    console.log(`LLM Type:  ${validation.llmType}`);
    console.log(`Owned:     ${validation.owned}`);
    console.log();
    console.log("Mode Info:");
    console.log(`  Environment:    ${validation.modeInfo.environment}`);
    console.log(`  Effective Mode: ${validation.modeInfo.effectiveMode}`);
    console.log(`  Source:         ${validation.modeInfo.source}`);

    if (validation.valid && validation.owned) {
      console.log();
      console.log("[OK] Key is valid and owned - ready to retrieve");
    } else if (!validation.owned) {
      console.log();
      console.log("[WARN] Key exists but is not owned by this token");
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
  console.log("Usage: tsx examples/01-validate-key.ts <key_id> [--env=development|staging|production]");
  console.log("   Or: Set OPENAI_KEY_ID environment variable");
  process.exit(1);
}

validateKey(keyId, env).catch((error) => {
  console.error("Unexpected error:", error);
  process.exit(1);
});
