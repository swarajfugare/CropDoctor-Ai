export class AppError extends Error {
  constructor(
    public readonly statusCode: number,
    public readonly code: string,
    message: string,
    public readonly details?: unknown,
  ) {
    super(message);
  }
}

export class UnauthorizedError extends AppError {
  constructor(message = "Authentication required") {
    super(401, "UNAUTHORIZED", message);
  }
}

export class ForbiddenError extends AppError {
  constructor(message = "You do not have permission for this resource") {
    super(403, "FORBIDDEN", message);
  }
}

export class NotFoundError extends AppError {
  constructor(resource = "Resource") {
    super(404, "NOT_FOUND", `${resource} not found`);
  }
}

export class ConflictError extends AppError {
  constructor(message = "Resource conflict") {
    super(409, "CONFLICT", message);
  }
}

export class ValidationError extends AppError {
  constructor(message = "Request validation failed", details?: unknown) {
    super(422, "VALIDATION_ERROR", message, details);
  }
}

export class ServiceUnavailableError extends AppError {
  constructor(code: string, message: string) {
    super(503, code, message);
  }
}

export class BadRequestError extends AppError {
  constructor(code: string, message: string) {
    super(400, code, message);
  }
}

export class PayloadTooLargeError extends AppError {
  constructor(code: string, message: string) {
    super(413, code, message);
  }
}

export class UnsupportedMediaTypeError extends AppError {
  constructor(code: string, message: string) {
    super(415, code, message);
  }
}

export function formatErrorEnvelope(
  code: string,
  message: string,
  requestId: string,
  details?: unknown,
) {
  const err: Record<string, unknown> = {
    code,
    message,
    request_id: requestId,
  };
  if (details !== undefined) {
    err.details = details;
  }
  return { error: err };
}

export function throwSupabaseDbError(
  table: string,
  operation: string,
  error: { message: string; code?: string },
): never {
  const lower = error.message.toLowerCase();
  if (error.code === "PGRST205") {
    throw new ServiceUnavailableError(
      "TABLE_NOT_PROVISIONED",
      `Required table ${table} is not provisioned yet.`,
    );
  }
  if (lower.includes("fetch failed") || lower.includes("network")) {
    throw new ServiceUnavailableError(
      "SUPABASE_UNAVAILABLE",
      `Database unavailable during ${operation} on ${table}.`,
    );
  }
  throw new AppError(
    500,
    "DATABASE_ERROR",
    `Database ${operation} on ${table} failed${error.code ? ` (${error.code})` : ""}`,
  );
}
