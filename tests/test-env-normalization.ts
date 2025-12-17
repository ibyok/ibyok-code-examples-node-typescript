#!/usr/bin/env tsx
/**
 * Test environment normalization (dev/development, stage/staging, prod/production).
 *
 * Run with: npx tsx tests/test-env-normalization.ts
 *   Or:     docker compose run --rm test-env
 */

import { normalizeEnv, VALID_ENVIRONMENTS, ENV_ALIASES } from "../src/index.js";

interface TestCase {
  input: string | undefined | null;
  expected: string | undefined;
  description: string;
}

const testCases: TestCase[] = [
  // Short forms
  { input: "dev", expected: "development", description: "dev -> development" },
  { input: "stage", expected: "staging", description: "stage -> staging" },
  { input: "prod", expected: "production", description: "prod -> production" },

  // Full names (passthrough)
  {
    input: "development",
    expected: "development",
    description: "development -> development",
  },
  { input: "staging", expected: "staging", description: "staging -> staging" },
  {
    input: "production",
    expected: "production",
    description: "production -> production",
  },

  // Empty/null/undefined
  { input: undefined, expected: undefined, description: "undefined -> undefined" },
  { input: null, expected: undefined, description: "null -> undefined" },
  { input: "", expected: undefined, description: "empty string -> undefined" },
];

const invalidCases = ["invalid", "Dev", "DEV", "DEVELOPMENT", "test", "local"];

function printHeader(title: string): void {
  console.log();
  console.log("=".repeat(60));
  console.log(` ${title}`);
  console.log("=".repeat(60));
}

function printOk(msg: string): void {
  console.log(`[OK] ${msg}`);
}

function printFail(msg: string): void {
  console.log(`[FAIL] ${msg}`);
}

function main(): void {
  console.log();
  console.log("=".repeat(60));
  console.log(" Environment Normalization Tests");
  console.log("=".repeat(60));

  console.log();
  console.log("Valid environments:", [...VALID_ENVIRONMENTS].join(", "));
  console.log("Aliases:", Object.entries(ENV_ALIASES).map(([k, v]) => `${k} -> ${v}`).join(", "));

  printHeader("Valid Input Tests");

  let passed = 0;
  let failed = 0;

  for (const tc of testCases) {
    try {
      const result = normalizeEnv(tc.input);
      if (result === tc.expected) {
        printOk(tc.description);
        passed++;
      } else {
        printFail(`${tc.description}: expected ${tc.expected}, got ${result}`);
        failed++;
      }
    } catch (error) {
      printFail(`${tc.description}: unexpected error: ${error}`);
      failed++;
    }
  }

  printHeader("Invalid Input Tests (should throw)");

  for (const input of invalidCases) {
    try {
      const result = normalizeEnv(input);
      printFail(`"${input}" should have thrown, got: ${result}`);
      failed++;
    } catch (error) {
      if (error instanceof Error && error.message.includes("Invalid environment")) {
        printOk(`"${input}" correctly throws error`);
        passed++;
      } else {
        printFail(`"${input}" threw unexpected error: ${error}`);
        failed++;
      }
    }
  }

  printHeader("Summary");
  console.log();
  console.log(`  Passed: ${passed}`);
  console.log(`  Failed: ${failed}`);
  console.log(`  Total:  ${passed + failed}`);
  console.log();

  if (failed > 0) {
    console.log("=".repeat(60));
    console.log(" TESTS FAILED");
    console.log("=".repeat(60));
    process.exit(1);
  } else {
    console.log("=".repeat(60));
    console.log(" ALL TESTS PASSED");
    console.log("=".repeat(60));
  }
}

main();
