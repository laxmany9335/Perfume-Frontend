import { ApiError } from "@/lib/api";

interface ValidationIssue {
  path?: unknown;
  message?: unknown;
}

function formatIssue(issue: unknown): string {
  if (typeof issue === "string") return issue;
  if (!issue || typeof issue !== "object") return "";
  const record = issue as ValidationIssue;
  const path = typeof record.path === "string" ? record.path : "";
  const message = typeof record.message === "string" ? record.message : "";
  if (!message) return "";
  if (!path || path === "(root)") return message;
  return `${path}: ${message}`;
}

/**
 * Turns any thrown value into a human-readable message. Validation errors from
 * the API carry field-level details; surfacing them saves admins from guessing
 * which input needs attention.
 */
export function errorMessage(error: unknown, fallback: string): string {
  if (error instanceof ApiError) {
    const details = error.details;
    if (Array.isArray(details)) {
      const issues = details.map(formatIssue).filter(Boolean);
      if (issues.length > 0) {
        return `${error.message || fallback}: ${issues.join("; ")}`;
      }
    }
    return error.message || fallback;
  }
  if (error instanceof Error && error.message) return error.message;
  return fallback;
}
