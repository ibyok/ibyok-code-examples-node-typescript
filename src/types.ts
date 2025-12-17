/**
 * Type definitions for IBYOK External API responses.
 */

/** Environment values returned by the API (full names) */
export type Environment = "development" | "staging" | "production";

/** Environment values accepted as input parameters (includes short forms) */
export type EnvironmentInput =
  | "development"
  | "staging"
  | "production"
  | "dev"
  | "stage"
  | "prod";

/** Effective mode for a key */
export type EffectiveMode = "mock" | "live";

/** Source of the mode configuration */
export type ModeSource = "guardrail_override" | "key_override" | "tenant_setting";

/**
 * Information about the current mode configuration for a key.
 */
export interface ModeInfo {
  /** Current deployment environment (development, staging, production) */
  environment: Environment;
  /** Whether the key returns "mock" or "live" values */
  effectiveMode: EffectiveMode;
  /**
   * How the mode was determined:
   * - "guardrail_override": Server config forced it
   * - "key_override": Per-key setting
   * - "tenant_setting": Environment default
   */
  source: ModeSource;
}

/**
 * Response from GET /external/keys/:keyId/value endpoint.
 * Contains the decrypted API key value. This request counts against quota.
 */
export interface KeyValue {
  keyId: string;
  name: string;
  llmType: string;
  value: string;
  modeInfo: ModeInfo;
}

/**
 * Response from GET /external/keys/:keyId/info endpoint.
 * Contains key metadata without the decrypted value. Does not count against quota.
 */
export interface KeyInfo {
  keyId: string;
  name: string;
  llmType: string;
  modeInfo: ModeInfo;
  lastUsed: string | null;
  createdAt: string;
  updatedAt: string;
}

/**
 * Response from POST /external/keys/validate endpoint.
 * Validates key existence and ownership. Does not count against quota.
 */
export interface KeyValidation {
  valid: boolean;
  keyId: string;
  llmType: string;
  modeInfo: ModeInfo;
  owned: boolean;
}

/**
 * API call usage statistics.
 */
export interface ApiCallUsage {
  current: number;
  limit: number;
  remaining: number;
}

/**
 * Response from GET /external/usage endpoint.
 * Contains current usage summary including API calls made this month.
 */
export interface UsageSummary {
  tier: string;
  externalCalls: ApiCallUsage;
  period: string;
}

/**
 * Raw API response types (before transformation)
 */
export interface RawModeInfo {
  environment: Environment;
  effectiveMode: EffectiveMode;
  source: ModeSource;
}

export interface RawKeyValue {
  keyId: string;
  name: string;
  llmType: string;
  value: string;
  modeInfo: RawModeInfo;
}

export interface RawKeyInfo {
  keyId: string;
  name: string;
  llmType: string;
  modeInfo: RawModeInfo;
  lastUsed: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface RawKeyValidation {
  valid: boolean;
  keyId: string;
  llmType: string;
  modeInfo: RawModeInfo;
  owned: boolean;
}

export interface RawUsageSummary {
  tier: string;
  externalCalls: {
    used: number;
    limit: number;
    remaining: number;
  };
  period: string;
}

/**
 * Helper functions for ModeInfo
 */
export function isMock(modeInfo: ModeInfo): boolean {
  return modeInfo.effectiveMode === "mock";
}

export function isLive(modeInfo: ModeInfo): boolean {
  return modeInfo.effectiveMode === "live";
}

/**
 * Calculate usage percentage
 */
export function usagePercent(usage: ApiCallUsage): number {
  if (usage.limit === 0) return 100;
  return (usage.current / usage.limit) * 100;
}
