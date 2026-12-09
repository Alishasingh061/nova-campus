import { NextResponse } from "next/server";
import type { z } from "zod";
import { hasJsonContentType, readBoundedRequestBody } from "./http";

export function jsonError(
  status: number,
  code: string,
  message: string,
  details?: unknown,
): NextResponse {
  return NextResponse.json(
    {
      error: {
        code,
        message,
        ...(details !== undefined ? { details } : {}),
      },
    },
    { status },
  );
}

export async function parseValidatedJson<T extends z.ZodType>(
  request: Request,
  schema: T,
  maxBytes = 64 * 1024,
): Promise<
  | { ok: true; data: z.infer<T> }
  | { ok: false; response: NextResponse }
> {
  if (!hasJsonContentType(request)) {
    return {
      ok: false,
      response: jsonError(
        415,
        "UNSUPPORTED_MEDIA_TYPE",
        "Send the request as application/json.",
      ),
    };
  }

  const contentLength = request.headers.get("content-length");
  if (contentLength !== null && Number(contentLength) > maxBytes) {
    return {
      ok: false,
      response: jsonError(413, "PAYLOAD_TOO_LARGE", "The request is too large."),
    };
  }

  let bodyResult: Awaited<ReturnType<typeof readBoundedRequestBody>>;
  try {
    bodyResult = await readBoundedRequestBody(request, maxBytes);
  } catch {
    return {
      ok: false,
      response: jsonError(
        400,
        "INVALID_REQUEST",
        "The request body could not be read.",
      ),
    };
  }

  if (bodyResult.type === "too_large") {
    return {
      ok: false,
      response: jsonError(413, "PAYLOAD_TOO_LARGE", "The request is too large."),
    };
  }

  let raw: unknown;
  try {
    raw = JSON.parse(bodyResult.text);
  } catch {
    return {
      ok: false,
      response: jsonError(
        400,
        "INVALID_JSON",
        "The request body must be valid JSON.",
      ),
    };
  }

  const parsed = schema.safeParse(raw);
  if (!parsed.success) {
    const firstIssue = parsed.error.issues[0];
    return {
      ok: false,
      response: jsonError(
        400,
        "VALIDATION_ERROR",
        firstIssue?.message ?? "Please check the submitted fields.",
      ),
    };
  }

  return { ok: true, data: parsed.data };
}
