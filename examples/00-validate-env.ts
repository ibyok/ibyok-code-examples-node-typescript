#!/usr/bin/env tsx
/**
 * Validate environment setup and test API connectivity.
 *
 * This example demonstrates:
 * - Checking required environment variables
 * - Verifying IBYOK API connectivity
 * - Displaying usage information
 *
 * Run with: npm run validate-env
 */

import { IBYOKClient, IBYOKError, normalizeEnv, VALID_ENVIRONMENTS, ENV_ALIASES } from "../src/index.js";

function maskToken(token: string): string {
  if (token.length > 20) {
    return `${token.slice(0, 8)}...${token.slice(-4)}`;
  }
  return "***";
}

async function validateEnvironment(): Promise<void> {
  console.log("=".repeat(50));
  console.log("IBYOK Environment Validation");
  console.log("=".repeat(50));
  console.log();

  // Check IBYOK_ACCESS_TOKEN
  const token = process.env.IBYOK_ACCESS_TOKEN;
  if (token) {
    console.log(`[OK] IBYOK_ACCESS_TOKEN is set (${maskToken(token)})`);
  } else {
    console.log("[FAIL] IBYOK_ACCESS_TOKEN is not set");
    console.log("       Get your token from: https://ibyok.com/login");
    process.exit(1);
  }

  // Check optional API URL
  const apiUrl = process.env.IBYOK_API || "https://api.ibyok.com";
  console.log(`[OK] API URL: ${apiUrl}`);

  // Check optional environment
  const envRaw = process.env.IBYOK_ENV;
  if (envRaw) {
    try {
      const env = normalizeEnv(envRaw);
      console.log(`[OK] Environment: ${env} (from: ${envRaw})`);
    } catch {
      const validOptions = [...VALID_ENVIRONMENTS, ...Object.keys(ENV_ALIASES)];
      console.log(`[WARN] Invalid IBYOK_ENV: ${envRaw}`);
      console.log(`       Valid values: ${validOptions.join(", ")}`);
    }
  }

  console.log();
  console.log("-".repeat(50));
  console.log("Testing API Connectivity");
  console.log("-".repeat(50));
  console.log();

  try {
    const client = new IBYOKClient();
    const usage = await client.getUsage();

    console.log("[OK] Successfully connected to IBYOK API");
    console.log();
    console.log(`    Account Tier: ${usage.tier}`);
    console.log(
      `    API Calls:    ${usage.externalCalls.current}/${usage.externalCalls.limit}`
    );
    console.log(`    Remaining:    ${usage.externalCalls.remaining}`);
    const percent = (
      (usage.externalCalls.current / usage.externalCalls.limit) *
      100
    ).toFixed(1);
    console.log(`    Usage:        ${percent}%`);
    console.log(`    Period:       ${usage.period}`);
  } catch (error) {
    if (error instanceof IBYOKError) {
      console.log(`[FAIL] API Error: ${error.message}`);
      console.log(`       Status: ${error.statusCode}`);
    } else {
      console.log(`[FAIL] Connection error: ${error}`);
    }
    process.exit(1);
  }

  console.log();
  console.log("=".repeat(50));
  console.log("All checks PASSED - Environment is ready!");
  console.log("=".repeat(50));
}

validateEnvironment().catch((error) => {
  console.error("Unexpected error:", error);
  process.exit(1);
});
