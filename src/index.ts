/**
 * IBYOK External API Node.js/TypeScript Client.
 *
 * A typed wrapper for the IBYOK External API to retrieve
 * and manage your API keys programmatically.
 */

// Client
export {
  IBYOKClient,
  VALID_ENVIRONMENTS,
  ENV_ALIASES,
  normalizeEnv,
  type IBYOKClientOptions,
} from "./client.js";

// Errors
export {
  IBYOKError,
  AuthenticationError,
  ForbiddenError,
  NotFoundError,
  RateLimitError,
  ServerError,
} from "./errors.js";

// Types
export type {
  Environment,
  EnvironmentInput,
  EffectiveMode,
  ModeSource,
  ModeInfo,
  KeyValue,
  KeyInfo,
  KeyValidation,
  ApiCallUsage,
  UsageSummary,
} from "./types.js";

// Helper functions
export { isMock, isLive, usagePercent } from "./types.js";

export const VERSION = "0.1.0";
