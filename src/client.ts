/**
 * IBYOK External API client.
 */

import { IBYOKError, type ErrorResponse } from "./errors.js";
import type {
  Environment,
  EnvironmentInput,
  KeyValue,
  KeyInfo,
  KeyValidation,
  UsageSummary,
  ApiCallUsage,
  RawKeyValue,
  RawKeyInfo,
  RawKeyValidation,
  RawUsageSummary,
} from "./types.js";

/** Valid environment values (full names) */
export const VALID_ENVIRONMENTS: readonly Environment[] = [
  "development",
  "staging",
  "production",
] as const;

/** Map short forms to full names */
export const ENV_ALIASES: Record<string, Environment> = {
  dev: "development",
  stage: "staging",
  prod: "production",
};

/**
 * Normalize environment value to full name.
 *
 * Accepts both short forms (dev, stage, prod) and full names
 * (development, staging, production).
 *
 * @param env - Environment value to normalize
 * @returns Normalized environment name or undefined
 * @throws Error if env is not a valid environment value
 */
export function normalizeEnv(
  env: EnvironmentInput | string | undefined | null
): Environment | undefined {
  if (!env) {
    return undefined;
  }

  // Check if it's a short form alias
  if (env in ENV_ALIASES) {
    return ENV_ALIASES[env];
  }

  // Check if it's already a valid full name
  if (VALID_ENVIRONMENTS.includes(env as Environment)) {
    return env as Environment;
  }

  // Invalid environment
  const validOptions = [...VALID_ENVIRONMENTS, ...Object.keys(ENV_ALIASES)];
  throw new Error(
    `Invalid environment: ${env}. Must be one of: ${validOptions.join(", ")}`
  );
}

export interface IBYOKClientOptions {
  /** Your IBYOK access token */
  accessToken?: string;
  /** The API base URL (default: https://api.ibyok.com) */
  baseUrl?: string;
  /** Request timeout in milliseconds (default: 30000) */
  timeout?: number;
  /** Enable debug output */
  debug?: boolean;
}

/**
 * Client for interacting with the IBYOK External API.
 *
 * The IBYOK External API allows you to retrieve your API keys programmatically.
 * All requests require authentication via an access token.
 *
 * @example
 * ```typescript
 * const client = new IBYOKClient();
 * const key = await client.getKeyValue("key_abc123");
 * console.log(key.value);
 * ```
 */
export class IBYOKClient {
  private readonly accessToken: string;
  private readonly baseUrl: string;
  private readonly timeout: number;
  private readonly debug: boolean;

  static readonly DEFAULT_BASE_URL = "https://api.ibyok.com";
  static readonly DEFAULT_TIMEOUT = 30000;

  constructor(options: IBYOKClientOptions = {}) {
    this.accessToken =
      options.accessToken || process.env.IBYOK_ACCESS_TOKEN || "";
    this.baseUrl =
      options.baseUrl ||
      process.env.IBYOK_API ||
      IBYOKClient.DEFAULT_BASE_URL;
    this.timeout = options.timeout || IBYOKClient.DEFAULT_TIMEOUT;
    this.debug =
      options.debug ||
      ["1", "true", "yes"].includes(
        (process.env.IBYOK_DEBUG || "").toLowerCase()
      );

    if (!this.accessToken) {
      throw new Error(
        "Access token required. Provide via constructor or set IBYOK_ACCESS_TOKEN environment variable."
      );
    }

    if (this.debug) {
      this.printDebugInfo();
    }
  }

  private printDebugInfo(): void {
    const token = this.accessToken;
    const masked =
      token.length > 20
        ? `${token.slice(0, 12)}...${token.slice(-4)}`
        : "***";

    console.log("\n" + "=".repeat(60));
    console.log(" IBYOK Client Debug Info");
    console.log("=".repeat(60));
    console.log(`  Base URL:     ${this.baseUrl}`);
    console.log(`  Token:        ${masked}`);
    console.log(`  Token Length: ${token.length} characters`);
    console.log(`  Token Prefix: ${token.slice(0, 20)}...`);
    console.log(`  Timeout:      ${this.timeout}ms`);
    console.log("=".repeat(60) + "\n");
  }

  private async request<T>(
    method: string,
    endpoint: string,
    options: {
      params?: Record<string, string>;
      body?: Record<string, unknown>;
    } = {}
  ): Promise<T> {
    const url = new URL(endpoint, this.baseUrl);

    if (options.params) {
      for (const [key, value] of Object.entries(options.params)) {
        url.searchParams.set(key, value);
      }
    }

    if (this.debug) {
      console.log(`[DEBUG] ${method} ${url.toString()}`);
      if (options.params) {
        console.log(`[DEBUG] Query params:`, options.params);
      }
    }

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), this.timeout);

    try {
      const response = await fetch(url.toString(), {
        method,
        headers: {
          Authorization: `Bearer ${this.accessToken}`,
          "Content-Type": "application/json",
        },
        body: options.body ? JSON.stringify(options.body) : undefined,
        signal: controller.signal,
      });

      clearTimeout(timeoutId);

      if (this.debug) {
        console.log(`[DEBUG] Response Status: ${response.status}`);
      }

      if (!response.ok) {
        let errorData: ErrorResponse;
        try {
          errorData = await response.json();
        } catch {
          errorData = {
            error: "unknown",
            message: (await response.text()) || "Request failed",
          };
        }

        if (this.debug) {
          console.log(`[DEBUG] Error Response Body:`, errorData);
        }

        throw IBYOKError.fromResponse(response.status, errorData);
      }

      const result = await response.json();

      if (this.debug) {
        console.log(`[DEBUG] Response Body:`, result);
      }

      return result as T;
    } catch (error) {
      clearTimeout(timeoutId);
      if (error instanceof IBYOKError) {
        throw error;
      }
      if (error instanceof Error && error.name === "AbortError") {
        throw new Error(`Request timeout after ${this.timeout}ms`);
      }
      throw error;
    }
  }

  /**
   * Retrieve the decrypted value of an API key.
   *
   * This endpoint counts against your monthly quota.
   *
   * @param keyId - The unique identifier for the key
   * @param env - Optional environment. Accepts full names ("development",
   *   "staging", "production") or short forms ("dev", "stage", "prod").
   * @returns KeyValue containing the decrypted key and metadata
   *
   * @example
   * ```typescript
   * const key = await client.getKeyValue("key_abc123");
   * if (key.modeInfo.effectiveMode === "mock") {
   *   console.log("Warning: Running in mock mode");
   * }
   * ```
   */
  async getKeyValue(
    keyId: string,
    env?: EnvironmentInput
  ): Promise<KeyValue> {
    const normalizedEnv = normalizeEnv(env);
    const params = normalizedEnv ? { env: normalizedEnv } : undefined;
    const data = await this.request<RawKeyValue>(
      "GET",
      `/external/keys/${keyId}/value`,
      { params }
    );

    return {
      keyId: data.keyId,
      name: data.name,
      llmType: data.llmType,
      value: data.value,
      modeInfo: data.modeInfo,
    };
  }

  /**
   * Get key metadata without the decrypted value.
   *
   * Does not count against quota. Use this when you only need
   * metadata like lastUsed, createdAt, or modeInfo.
   *
   * @param keyId - The unique identifier for the key
   * @param env - Optional environment. Accepts full names or short forms.
   * @returns KeyInfo containing metadata (no value)
   *
   * @example
   * ```typescript
   * const info = await client.getKeyInfo("key_abc123");
   * console.log(`Key type: ${info.llmType}`);
   * console.log(`Last used: ${info.lastUsed}`);
   * ```
   */
  async getKeyInfo(keyId: string, env?: EnvironmentInput): Promise<KeyInfo> {
    const normalizedEnv = normalizeEnv(env);
    const params = normalizedEnv ? { env: normalizedEnv } : undefined;
    const data = await this.request<RawKeyInfo>(
      "GET",
      `/external/keys/${keyId}/info`,
      { params }
    );

    return {
      keyId: data.keyId,
      name: data.name,
      llmType: data.llmType,
      modeInfo: data.modeInfo,
      lastUsed: data.lastUsed,
      createdAt: data.createdAt,
      updatedAt: data.updatedAt,
    };
  }

  /**
   * Validate that a key exists and check ownership.
   *
   * Does not count against quota. Use this to verify a key
   * before attempting to retrieve its value.
   *
   * @param keyId - The unique identifier for the key
   * @param env - Optional environment. Accepts full names or short forms.
   * @returns KeyValidation with validity and ownership info
   *
   * @example
   * ```typescript
   * const validation = await client.validateKey("key_abc123");
   * if (validation.valid && validation.owned) {
   *   const key = await client.getKeyValue("key_abc123");
   * }
   * ```
   */
  async validateKey(
    keyId: string,
    env?: EnvironmentInput
  ): Promise<KeyValidation> {
    const normalizedEnv = normalizeEnv(env);
    const body: Record<string, string> = { keyId };
    if (normalizedEnv) {
      body.env = normalizedEnv;
    }

    const data = await this.request<RawKeyValidation>(
      "POST",
      "/external/keys/validate",
      { body }
    );

    return {
      valid: data.valid,
      keyId: data.keyId,
      llmType: data.llmType,
      modeInfo: data.modeInfo,
      owned: data.owned,
    };
  }

  /**
   * Get your current usage summary.
   *
   * Returns API calls made this month and remaining quota.
   *
   * @returns UsageSummary with tier, apiCalls, and period info
   *
   * @example
   * ```typescript
   * const usage = await client.getUsage();
   * console.log(`Used ${usage.externalCalls.current}/${usage.externalCalls.limit}`);
   * console.log(`Remaining: ${usage.externalCalls.remaining}`);
   * ```
   */
  async getUsage(): Promise<UsageSummary> {
    const data = await this.request<RawUsageSummary>("GET", "/external/usage");

    return {
      tier: data.tier,
      externalCalls: {
        current: data.externalCalls.used,
        limit: data.externalCalls.limit,
        remaining: data.externalCalls.remaining,
      },
      period: data.period,
    };
  }
}
