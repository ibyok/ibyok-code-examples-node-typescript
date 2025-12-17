#!/usr/bin/env tsx
/**
 * Check your current usage summary.
 *
 * This example demonstrates:
 * - GET /external/usage endpoint
 * - Checking monthly quota and usage
 * - Understanding tier limits
 *
 * Does NOT count against quota.
 *
 * Run with: npm run usage
 */

import { IBYOKClient, IBYOKError, usagePercent } from "../src/index.js";

async function checkUsage(): Promise<void> {
  console.log("=".repeat(50));
  console.log("IBYOK Usage Summary");
  console.log("=".repeat(50));
  console.log();

  try {
    const client = new IBYOKClient();
    const usage = await client.getUsage();

    console.log(`Tier:        ${usage.tier}`);
    console.log(`Period:      ${usage.period}`);
    console.log();
    console.log("API Calls:");
    console.log(`  Used:      ${usage.externalCalls.current}`);
    console.log(`  Limit:     ${usage.externalCalls.limit}`);
    console.log(`  Remaining: ${usage.externalCalls.remaining}`);
    console.log(`  Usage:     ${usagePercent(usage.externalCalls).toFixed(1)}%`);

    // Visual progress bar
    const percent = usagePercent(usage.externalCalls);
    const barWidth = 40;
    const filled = Math.round((percent / 100) * barWidth);
    const empty = barWidth - filled;
    const bar = "█".repeat(filled) + "░".repeat(empty);
    console.log();
    console.log(`  [${bar}]`);

    // Warnings
    if (percent >= 90) {
      console.log();
      console.log("[WARN] Usage is over 90% - consider upgrading your plan");
    } else if (percent >= 75) {
      console.log();
      console.log("[INFO] Usage is over 75%");
    }
  } catch (error) {
    if (error instanceof IBYOKError) {
      console.log(`[FAIL] API Error: ${error.message}`);
      console.log(`       Status: ${error.statusCode}`);
    } else {
      throw error;
    }
    process.exit(1);
  }
}

checkUsage().catch((error) => {
  console.error("Unexpected error:", error);
  process.exit(1);
});
