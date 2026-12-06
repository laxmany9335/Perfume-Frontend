import type { NextFunction, Request, RequestHandler, Response } from "express";
import { ZodError } from "zod";

export class ApiError extends Error {
  readonly status: number;
  readonly code: string;
  readonly details?: unknown;

  constructor(status: number, message: string, code = "error", details?: unknown) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

export function notFound(message = "Resource not found"): ApiError {
  return new ApiError(404, message, "not_found");
}

export function asyncHandler(
  handler: (req: Request, res: Response, next: NextFunction) => unknown,
): RequestHandler {
  return (req, res, next) => {
    Promise.resolve(handler(req, res, next)).catch(next);
  };
}

export function errorHandler(
  err: unknown,
  _req: Request,
  res: Response,
  _next: NextFunction,
): void {
  if (err instanceof ApiError) {
    res.status(err.status).json({
      error: { message: err.message, code: err.code, details: err.details ?? undefined },
    });
    return;
  }

  if (err instanceof ZodError) {
    res.status(400).json({
      error: {
        message: "Validation failed",
        code: "validation_error",
        details: err.issues.map((issue) => ({
          path: issue.path.join(".") || "(root)",
          message: issue.message,
        })),
      },
    });
    return;
  }

  if (
    err instanceof SyntaxError &&
    "status" in err &&
    (err as { status?: number }).status === 400
  ) {
    res.status(400).json({
      error: { message: "Malformed JSON request body", code: "invalid_json" },
    });
    return;
  }

  const bodyError = err as {
    status?: unknown;
    statusCode?: unknown;
    type?: unknown;
  };
  const status =
    typeof bodyError.status === "number"
      ? bodyError.status
      : typeof bodyError.statusCode === "number"
        ? bodyError.statusCode
        : null;

  if (status && status >= 400 && status < 500) {
    if (status === 413 || bodyError.type === "entity.too.large") {
      res.status(413).json({
        error: { message: "Request body is too large", code: "payload_too_large" },
      });
      return;
    }
    res.status(status).json({
      error: { message: "Request could not be processed", code: "bad_request" },
    });
    return;
  }

  console.error("[api] Unhandled error:", err);
  res.status(500).json({
    error: { message: "Internal server error", code: "internal_error" },
  });
}
