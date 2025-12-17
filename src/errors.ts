/**
 * Error classes for IBYOK External API.
 */

export interface ErrorResponse {
  error?: string;
  message?: string;
  code?: string;
}

/**
 * Base error class for all IBYOK API errors.
 */
export class IBYOKError extends Error {
  public readonly statusCode: number;
  public readonly errorCode?: string;

  constructor(message: string, statusCode: number, errorCode?: string) {
    super(message);
    this.name = "IBYOKError";
    this.statusCode = statusCode;
    this.errorCode = errorCode;
    Object.setPrototypeOf(this, new.target.prototype);
  }

  /**
   * Create an appropriate error from an HTTP response.
   */
  static fromResponse(statusCode: number, data: ErrorResponse): IBYOKError {
    const message = data.message || data.error || "Unknown error";
    const errorCode = data.code || data.error;

    switch (statusCode) {
      case 401:
        return new AuthenticationError(message, errorCode);
      case 403:
        return new ForbiddenError(message, errorCode);
      case 404:
        return new NotFoundError(message, errorCode);
      case 429:
        return new RateLimitError(message, errorCode);
      case 500:
      case 502:
      case 503:
      case 504:
        return new ServerError(message, statusCode, errorCode);
      default:
        return new IBYOKError(message, statusCode, errorCode);
    }
  }
}

/**
 * 401 Unauthorized - Invalid or missing access token.
 */
export class AuthenticationError extends IBYOKError {
  constructor(message = "Invalid or missing access token", errorCode?: string) {
    super(message, 401, errorCode);
    this.name = "AuthenticationError";
  }
}

/**
 * 403 Forbidden - Insufficient permissions or key not owned.
 */
export class ForbiddenError extends IBYOKError {
  constructor(message = "Insufficient permissions", errorCode?: string) {
    super(message, 403, errorCode);
    this.name = "ForbiddenError";
  }
}

/**
 * 404 Not Found - Key does not exist.
 */
export class NotFoundError extends IBYOKError {
  constructor(message = "Key not found", errorCode?: string) {
    super(message, 404, errorCode);
    this.name = "NotFoundError";
  }
}

/**
 * 429 Too Many Requests - Rate limit or quota exceeded.
 */
export class RateLimitError extends IBYOKError {
  constructor(message = "Rate limit exceeded", errorCode?: string) {
    super(message, 429, errorCode);
    this.name = "RateLimitError";
  }
}

/**
 * 5xx Server Error - Server-side issue.
 */
export class ServerError extends IBYOKError {
  constructor(
    message = "Server error",
    statusCode = 500,
    errorCode?: string
  ) {
    super(message, statusCode, errorCode);
    this.name = "ServerError";
  }
}
