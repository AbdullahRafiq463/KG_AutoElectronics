export type ErrorCode =
  | "CONFIGURATION_ERROR"
  | "VALIDATION_ERROR"
  | "AUTHENTICATION_ERROR"
  | "AUTHORIZATION_ERROR"
  | "NOT_FOUND"
  | "RATE_LIMIT_EXCEEDED"
  | "DATABASE_ERROR"
  | "EXTERNAL_SERVICE_ERROR"
  | "INTERNAL_ERROR";

export class AppError extends Error {
  public readonly code: ErrorCode;
  public readonly statusCode: number;
  public readonly isOperational: boolean;
  public readonly details?: Record<string, unknown>;

  constructor(
    message: string,
    options: {
      code: ErrorCode;
      statusCode: number;
      isOperational?: boolean;
      details?: Record<string, unknown>;
      cause?: unknown;
    }
  ) {
    super(message, { cause: options.cause });
    this.name = this.constructor.name;
    this.code = options.code;
    this.statusCode = options.statusCode;
    this.isOperational = options.isOperational ?? true;
    this.details = options.details;
  }
}

export class ConfigurationError extends AppError {
  constructor(message: string, details?: Record<string, unknown>, cause?: unknown) {
    super(message, {
      code: "CONFIGURATION_ERROR",
      statusCode: 500,
      details,
      cause,
    });
  }
}

export class ValidationError extends AppError {
  constructor(message: string, details?: Record<string, unknown>) {
    super(message, {
      code: "VALIDATION_ERROR",
      statusCode: 400,
      details,
    });
  }
}

export class AuthenticationError extends AppError {
  constructor(message = "Authentication required.") {
    super(message, {
      code: "AUTHENTICATION_ERROR",
      statusCode: 401,
    });
  }
}

export class AuthorizationError extends AppError {
  constructor(message = "You do not have permission to perform this action.") {
    super(message, {
      code: "AUTHORIZATION_ERROR",
      statusCode: 403,
    });
  }
}

export class NotFoundError extends AppError {
  constructor(message = "Requested resource was not found.") {
    super(message, {
      code: "NOT_FOUND",
      statusCode: 404,
    });
  }
}

export class RateLimitError extends AppError {
  constructor(message = "Too many requests. Please wait and try again.") {
    super(message, {
      code: "RATE_LIMIT_EXCEEDED",
      statusCode: 429,
    });
  }
}

export class DatabaseError extends AppError {
  constructor(message = "A database error occurred.", details?: Record<string, unknown>, cause?: unknown) {
    super(message, {
      code: "DATABASE_ERROR",
      statusCode: 500,
      details,
      cause,
    });
  }
}

export class ExternalServiceError extends AppError {
  constructor(
    message = "An external integration request failed.",
    details?: Record<string, unknown>,
    cause?: unknown
  ) {
    super(message, {
      code: "EXTERNAL_SERVICE_ERROR",
      statusCode: 502,
      details,
      cause,
    });
  }
}

export interface PublicErrorPayload {
  error: {
    code: ErrorCode;
    message: string;
    details?: Record<string, unknown>;
  };
}

export function toPublicErrorResponse(error: unknown): {
  status: number;
  body: PublicErrorPayload;
} {
  if (error instanceof AppError) {
    // Only expose safe field-level details for client validation errors
    const safeDetails = error instanceof ValidationError ? error.details : undefined;
    return {
      status: error.statusCode,
      body: {
        error: {
          code: error.code,
          message: error.isOperational ? error.message : "An unexpected error occurred.",
          ...(safeDetails ? { details: safeDetails } : {}),
        },
      },
    };
  }

  return {
    status: 500,
    body: {
      error: {
        code: "INTERNAL_ERROR",
        message: "An unexpected server error occurred.",
      },
    },
  };
}
