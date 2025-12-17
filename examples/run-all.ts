#!/usr/bin/env tsx
/**
 * Run all IBYOK examples and demonstrate the complete workflow.
 *
 * This script runs through all the examples to demonstrate:
 * 1. Environment validation and API connectivity
 * 2. Key validation and info retrieval
 * 3. Key value retrieval with mode handling
 * 4. Provider integrations (OpenAI, Anthropic, Gemini)
 *
 * Run with: npm run demo
 *   Or:     docker compose up --build
 */

import {
  IBYOKClient,
  IBYOKError,
  normalizeEnv,
  ENV_ALIASES,
  VALID_ENVIRONMENTS,
  type KeyValue,
} from "../src/index.js";

// Helpers
function printHeader(title: string): void {
  console.log();
  console.log("=".repeat(60));
  console.log(` ${title}`);
  console.log("=".repeat(60));
}

function printSubheader(title: string): void {
  console.log();
  console.log(`--- ${title} ---`);
  console.log();
}

function printOk(msg: string): void {
  console.log(`[OK] ${msg}`);
}

function printFail(msg: string): void {
  console.log(`[FAIL] ${msg}`);
}

function printWarn(msg: string): void {
  console.log(`[WARN] ${msg}`);
}

function printInfo(msg: string): void {
  console.log(`[INFO] ${msg}`);
}

function maskToken(token: string): string {
  if (token.length > 20) {
    return `${token.slice(0, 8)}...${token.slice(-4)}`;
  }
  return "***";
}

function maskValue(value: string): string {
  if (value.length > 12) {
    return `${value.slice(0, 8)}...${value.slice(-4)}`;
  }
  return "***";
}

interface Config {
  token: string | undefined;
  apiUrl: string;
  openaiKeyId: string | undefined;
  anthropicKeyId: string | undefined;
  geminiKeyId: string | undefined;
  env: string | undefined;
  debug: boolean;
}

interface Results {
  envOk: boolean;
  apiOk: boolean;
  openaiKeyOk: boolean;
  anthropicKeyOk: boolean;
  geminiKeyOk: boolean;
  openaiApiOk: boolean;
  anthropicApiOk: boolean;
  geminiApiOk: boolean;
}

function checkEnvironment(): Config {
  printHeader(`1. Environment Validation`);

  // Normalize environment
  let env: string | undefined;
  const envRaw = process.env.IBYOK_ENV;
  if (envRaw) {
    try {
      env = normalizeEnv(envRaw);
    } catch {
      const validOptions = [...VALID_ENVIRONMENTS, ...Object.keys(ENV_ALIASES)];
      printWarn(`Invalid IBYOK_ENV value: ${envRaw}`);
      printInfo(`Valid values: ${validOptions.join(", ")}`);
    }
  }

  const config: Config = {
    token: process.env.IBYOK_ACCESS_TOKEN,
    apiUrl: process.env.IBYOK_API || "https://api.ibyok.com",
    openaiKeyId: process.env.OPENAI_KEY_ID,
    anthropicKeyId: process.env.ANTHROPIC_KEY_ID,
    geminiKeyId: process.env.GEMINI_KEY_ID,
    env,
    debug: ["1", "true", "yes"].includes(
      (process.env.IBYOK_DEBUG || "").toLowerCase()
    ),
  };

  // Check token
  if (config.token) {
    printOk(`IBYOK_ACCESS_TOKEN is set (${maskToken(config.token)})`);
    printInfo(`Token length: ${config.token.length} characters`);
    printInfo(`Token prefix: ${config.token.slice(0, 20)}...`);

    if (config.token.startsWith("ibyok_")) {
      printOk("Token has valid 'ibyok_' prefix");
    } else {
      printWarn("Token does not start with 'ibyok_' prefix");
    }
  } else {
    printFail("IBYOK_ACCESS_TOKEN is not set");
    printInfo("Get your token from: https://ibyok.com/login");
  }

  printInfo(`API URL: ${config.apiUrl}`);
  printInfo(`Environment: ${config.env || "(using key defaults)"}`);

  console.log();
  console.log("Configured provider keys:");
  if (config.openaiKeyId) {
    printOk(`OpenAI: ${config.openaiKeyId}`);
  } else {
    printWarn("OpenAI: Not configured (OPENAI_KEY_ID)");
  }

  if (config.anthropicKeyId) {
    printOk(`Anthropic: ${config.anthropicKeyId}`);
  } else {
    printWarn("Anthropic: Not configured (ANTHROPIC_KEY_ID)");
  }

  if (config.geminiKeyId) {
    printOk(`Gemini: ${config.geminiKeyId}`);
  } else {
    printWarn("Gemini: Not configured (GEMINI_KEY_ID)");
  }

  return config;
}

async function testApiConnectivity(
  config: Config
): Promise<{ ok: boolean; usage?: Awaited<ReturnType<IBYOKClient["getUsage"]>> }> {
  printHeader("2. API Connectivity & Usage");

  if (!config.token) {
    printFail("Cannot test API - no token configured");
    return { ok: false };
  }

  try {
    const client = new IBYOKClient({ debug: config.debug });
    const usage = await client.getUsage();

    printOk("Connected to IBYOK API");
    console.log();
    console.log(`    Account Tier:  ${usage.tier}`);
    console.log(
      `    API Calls:     ${usage.externalCalls.current}/${usage.externalCalls.limit}`
    );
    console.log(`    Remaining:     ${usage.externalCalls.remaining}`);
    const percent = (
      (usage.externalCalls.current / usage.externalCalls.limit) *
      100
    ).toFixed(1);
    console.log(`    Usage:         ${percent}%`);
    console.log(`    Period:        ${usage.period}`);

    return { ok: true, usage };
  } catch (error) {
    if (error instanceof IBYOKError) {
      printFail(`API Error: ${error.message}`);
      printInfo(`Status: ${error.statusCode}`);
    } else {
      printFail(`Connection error: ${error}`);
    }
    return { ok: false };
  }
}

async function validateAndGetKey(
  keyId: string | undefined,
  providerName: string,
  env?: string
): Promise<{ ok: boolean; key?: KeyValue }> {
  printSubheader(`${providerName} Key`);

  if (!keyId) {
    printWarn(`No key ID configured for ${providerName}`);
    return { ok: false };
  }

  try {
    const client = new IBYOKClient();

    // Validate first
    const validation = await client.validateKey(keyId, env);
    console.log(`Key ID:    ${validation.keyId}`);
    console.log(`Valid:     ${validation.valid}`);
    console.log(`Owned:     ${validation.owned}`);
    console.log(`LLM Type:  ${validation.llmType}`);

    if (!validation.valid || !validation.owned) {
      printFail("Key validation failed");
      return { ok: false };
    }

    // Get the value
    const key = await client.getKeyValue(keyId, env);
    console.log(`Name:      ${key.name}`);
    console.log(
      `Mode:      ${key.modeInfo.effectiveMode} (source: ${key.modeInfo.source})`
    );
    console.log(`Env:       ${key.modeInfo.environment}`);
    console.log(`Value:     ${maskValue(key.value)}`);

    if (key.modeInfo.effectiveMode === "mock") {
      printWarn("Key is in MOCK mode - value is not real");
    } else {
      printOk("Key is in LIVE mode - ready for use");
    }

    return { ok: true, key };
  } catch (error) {
    if (error instanceof IBYOKError) {
      printFail(`Error: ${error.message}`);
    } else {
      printFail(`Error: ${error}`);
    }
    return { ok: false };
  }
}

async function testOpenAI(key: KeyValue): Promise<boolean> {
  printSubheader("OpenAI API Test");

  if (key.modeInfo.effectiveMode === "mock") {
    printWarn("Skipping API test - key is in mock mode");
    return false;
  }

  try {
    const openaiModule = await import("openai");
    const OpenAI = openaiModule.default;

    const openai = new OpenAI({ apiKey: key.value });
    const completion = await openai.chat.completions.create({
      model: "gpt-3.5-turbo",
      messages: [{ role: "user", content: "Say 'Hello!' in one word." }],
      max_tokens: 10,
    });

    printOk(`Response: ${completion.choices[0]?.message?.content}`);
    return true;
  } catch (error) {
    if ((error as Error).message?.includes("Cannot find package")) {
      printWarn("OpenAI SDK not installed");
    } else {
      printFail(`OpenAI API error: ${(error as Error).message}`);
    }
    return false;
  }
}

async function testAnthropic(key: KeyValue): Promise<boolean> {
  printSubheader("Anthropic API Test");

  if (key.modeInfo.effectiveMode === "mock") {
    printWarn("Skipping API test - key is in mock mode");
    return false;
  }

  try {
    const anthropicModule = await import("@anthropic-ai/sdk");
    const Anthropic = anthropicModule.default;

    const anthropic = new Anthropic({ apiKey: key.value });
    const message = await anthropic.messages.create({
      model: "claude-3-haiku-20240307",
      max_tokens: 10,
      messages: [{ role: "user", content: "Say 'Hello!' in one word." }],
    });

    const content = message.content[0];
    if (content.type === "text") {
      printOk(`Response: ${content.text}`);
    }
    return true;
  } catch (error) {
    if ((error as Error).message?.includes("Cannot find package")) {
      printWarn("Anthropic SDK not installed");
    } else {
      printFail(`Anthropic API error: ${(error as Error).message}`);
    }
    return false;
  }
}

async function testGemini(key: KeyValue): Promise<boolean> {
  printSubheader("Gemini API Test");

  if (key.modeInfo.effectiveMode === "mock") {
    printWarn("Skipping API test - key is in mock mode");
    return false;
  }

  try {
    const geminiModule = await import("@google/generative-ai");
    const { GoogleGenerativeAI } = geminiModule;

    const genAI = new GoogleGenerativeAI(key.value);
    const model = genAI.getGenerativeModel({ model: "gemini-pro" });
    const result = await model.generateContent("Say 'Hello!' in one word.");
    const response = await result.response;

    printOk(`Response: ${response.text()}`);
    return true;
  } catch (error) {
    if ((error as Error).message?.includes("Cannot find package")) {
      printWarn("Gemini SDK not installed");
    } else {
      printFail(`Gemini API error: ${(error as Error).message}`);
    }
    return false;
  }
}

function printSummary(results: Results): void {
  printHeader("Summary");
  console.log();

  console.log("Environment:");
  console.log(`  Configuration:  ${results.envOk ? "OK" : "FAILED"}`);
  console.log(`  API Connection: ${results.apiOk ? "OK" : "FAILED"}`);
  console.log();

  console.log("Key Retrieval:");
  console.log(`  OpenAI: ${results.openaiKeyOk ? "OK" : "SKIPPED/FAILED"}`);
  console.log(`  Anthropic: ${results.anthropicKeyOk ? "OK" : "SKIPPED/FAILED"}`);
  console.log(`  Gemini: ${results.geminiKeyOk ? "OK" : "SKIPPED/FAILED"}`);
  console.log();

  console.log("Provider Tests:");
  console.log(`  OpenAI: ${results.openaiApiOk ? "OK" : "SKIPPED/FAILED"}`);
  console.log(`  Anthropic: ${results.anthropicApiOk ? "OK" : "SKIPPED/FAILED"}`);
  console.log(`  Gemini: ${results.geminiApiOk ? "OK" : "SKIPPED/FAILED"}`);
}

async function main(): Promise<void> {
  const timestamp = new Date().toISOString().replace("T", " ").slice(0, 19);
  console.log();
  console.log("=".repeat(60));
  console.log(" IBYOK Node.js/TypeScript Examples - Complete Demo");
  console.log(` ${timestamp}`);
  console.log("=".repeat(60));

  const results: Results = {
    envOk: false,
    apiOk: false,
    openaiKeyOk: false,
    anthropicKeyOk: false,
    geminiKeyOk: false,
    openaiApiOk: false,
    anthropicApiOk: false,
    geminiApiOk: false,
  };

  // 1. Check environment
  const config = checkEnvironment();
  results.envOk = !!config.token;

  // 2. Test API connectivity
  const { ok: apiOk } = await testApiConnectivity(config);
  results.apiOk = apiOk;

  if (!apiOk) {
    printSummary(results);
    console.log();
    console.log("=".repeat(60));
    console.log(" DEMO FAILED - Fix errors above and try again");
    console.log("=".repeat(60));
    process.exit(1);
  }

  // 3. Retrieve keys
  printHeader("3. Key Retrieval");

  const { ok: openaiKeyOk, key: openaiKey } = await validateAndGetKey(
    config.openaiKeyId,
    "OpenAI",
    config.env
  );
  results.openaiKeyOk = openaiKeyOk;

  const { ok: anthropicKeyOk, key: anthropicKey } = await validateAndGetKey(
    config.anthropicKeyId,
    "Anthropic",
    config.env
  );
  results.anthropicKeyOk = anthropicKeyOk;

  const { ok: geminiKeyOk, key: geminiKey } = await validateAndGetKey(
    config.geminiKeyId,
    "Gemini",
    config.env
  );
  results.geminiKeyOk = geminiKeyOk;

  // 4. Test provider APIs
  if (openaiKey) {
    results.openaiApiOk = await testOpenAI(openaiKey);
  }

  if (anthropicKey) {
    results.anthropicApiOk = await testAnthropic(anthropicKey);
  }

  if (geminiKey) {
    results.geminiApiOk = await testGemini(geminiKey);
  }

  // Print summary
  printSummary(results);
  console.log();
  console.log("=".repeat(60));
  console.log(" DEMO COMPLETED SUCCESSFULLY");
  console.log("=".repeat(60));
  console.log();
}

main().catch((error) => {
  console.error("\n\nUnexpected error:", error);
  process.exit(1);
});
