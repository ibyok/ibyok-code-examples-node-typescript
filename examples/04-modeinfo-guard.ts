#!/usr/bin/env tsx
/**
 * Handle mock vs live mode with proper guards.
 *
 * This example demonstrates:
 * - Understanding the modeInfo object
 * - Mode resolution priority (guardrail > key_override > tenant_setting)
 * - Implementing guards for mock vs live mode
 * - Graceful handling of different environments
 *
 * Mode Sources (in priority order):
 * 1. guardrail_override - Server enforced, cannot be changed by users
 * 2. key_override       - Per-key setting configured in dashboard
 * 3. tenant_setting     - Environment default (dev/staging/prod)
 *
 * Run with: npm run mode-guard
 */

import {
  IBYOKClient,
  IBYOKError,
  type ModeInfo,
  type KeyValue,
  normalizeEnv,
  VALID_ENVIRONMENTS,
  ENV_ALIASES,
} from "../src/index.js";

function explainModeSource(modeInfo: ModeInfo): string {
  switch (modeInfo.source) {
    case "guardrail_override":
      return "Server guardrail is enforcing this mode (cannot be changed)";
    case "key_override":
      return "This key has a mode override set in the dashboard";
    case "tenant_setting":
      return `Default mode for ${modeInfo.environment} environment`;
    default:
      return "Unknown source";
  }
}

interface GuardOptions {
  requireLive?: boolean;
  allowMockInProduction?: boolean;
  env?: string;
}

async function getKeyWithModeGuard(
  keyId: string,
  options: GuardOptions = {}
): Promise<KeyValue | null> {
  const { requireLive = false, allowMockInProduction = false, env } = options;

  const client = new IBYOKClient();

  // First, check the key info (doesn't count against quota)
  console.log(`Checking mode for key: ${keyId}`);
  const info = await client.getKeyInfo(keyId, env);

  console.log(`  Mode: ${info.modeInfo.effectiveMode}`);
  console.log(`  Source: ${info.modeInfo.source}`);
  console.log(`  Reason: ${explainModeSource(info.modeInfo)}`);

  // Guard: Require live mode
  if (requireLive && info.modeInfo.effectiveMode === "mock") {
    console.log("[BLOCKED] Live mode required but key is in mock mode");
    return null;
  }

  // Guard: Don't allow mock in production
  if (
    !allowMockInProduction &&
    info.modeInfo.environment === "production" &&
    info.modeInfo.effectiveMode === "mock"
  ) {
    console.log("[BLOCKED] Mock mode not allowed in production");
    return null;
  }

  // All guards passed, get the actual value
  console.log("[OK] Mode guards passed, retrieving key value...");
  const key = await client.getKeyValue(keyId, env);

  return key;
}

async function demonstrateModeHandling(env?: string): Promise<void> {
  console.log("=".repeat(60));
  console.log("Mode Handling Demonstration");
  console.log("=".repeat(60));

  const keyId = process.env.OPENAI_KEY_ID;
  if (!keyId) {
    console.log("[SKIP] OPENAI_KEY_ID not set");
    return;
  }

  console.log();
  console.log("Scenario 1: Basic mode check");
  console.log("-".repeat(40));

  try {
    const key = await getKeyWithModeGuard(keyId, { env });
    if (key) {
      console.log(`Successfully retrieved key: ${key.name}`);
    }
  } catch (error) {
    if (error instanceof IBYOKError) {
      console.log(`API Error: ${error.message}`);
    } else {
      throw error;
    }
  }

  console.log();
  console.log("Scenario 2: Require live mode");
  console.log("-".repeat(40));

  try {
    const key = await getKeyWithModeGuard(keyId, { requireLive: true, env });
    if (key) {
      console.log(`Successfully retrieved LIVE key: ${key.name}`);
    } else {
      console.log("Key was blocked by mode guard");
    }
  } catch (error) {
    if (error instanceof IBYOKError) {
      console.log(`API Error: ${error.message}`);
    } else {
      throw error;
    }
  }
}

// Main
const args = process.argv.slice(2).filter((a) => !a.startsWith("--"));
const requireLive = process.argv.includes("--require-live");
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

if (args.length > 0) {
  // Single key check
  const keyId = args[0];
  getKeyWithModeGuard(keyId, { requireLive, env })
    .then((key) => {
      if (key) {
        console.log(`\nSuccess! Key '${key.name}' is ready to use.`);
      } else {
        process.exit(1);
      }
    })
    .catch((error) => {
      if (error instanceof IBYOKError) {
        console.log(`\nError: ${error.message}`);
      } else {
        console.error("Unexpected error:", error);
      }
      process.exit(1);
    });
} else {
  // Run demonstration
  demonstrateModeHandling(env).catch((error) => {
    console.error("Unexpected error:", error);
    process.exit(1);
  });
}
