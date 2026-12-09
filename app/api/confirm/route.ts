import { randomUUID } from "node:crypto";
import { getAttendance } from "../../../lib/actions";
import {
  hasJsonContentType,
  readBoundedRequestBody,
} from "../../../lib/http";
import { ticketConfirmationSchema } from "../../../lib/validation";

export const runtime = "nodejs";

const MAX_REQUEST_BYTES = 16 * 1024;

function errorResponse(status: number, code: string, message: string): Response {
  return Response.json({ error: { code, message } }, { status });
}

export async function POST(request: Request): Promise<Response> {
  if (!hasJsonContentType(request)) {
    return errorResponse(
      415,
      "UNSUPPORTED_MEDIA_TYPE",
      "Send the request as application/json.",
    );
  }

  const contentLength = request.headers.get("content-length");
  if (contentLength !== null && Number(contentLength) > MAX_REQUEST_BYTES) {
    return errorResponse(
      413,
      "PAYLOAD_TOO_LARGE",
      "The request is too large.",
    );
  }

  let bodyResult: Awaited<ReturnType<typeof readBoundedRequestBody>>;
  try {
    bodyResult = await readBoundedRequestBody(request, MAX_REQUEST_BYTES);
  } catch (error) {
    console.error("Failed to read NOVA confirmation request body.", error);
    return errorResponse(
      400,
      "INVALID_REQUEST",
      "The request body could not be read.",
    );
  }

  if (bodyResult.type === "too_large") {
    return errorResponse(
      413,
      "PAYLOAD_TOO_LARGE",
      "The request is too large.",
    );
  }

  let body: unknown;
  try {
    body = JSON.parse(bodyResult.text);
  } catch {
    return errorResponse(
      400,
      "INVALID_JSON",
      "The request body must be valid JSON.",
    );
  }

  if (
    typeof body === "object" &&
    body !== null &&
    "confirmed" in body &&
    body.confirmed !== true
  ) {
    return errorResponse(
      400,
      "CONFIRMATION_REQUIRED",
      "Explicit confirmation is required before creating a demo receipt.",
    );
  }

  const parsedRequest = ticketConfirmationSchema.safeParse(body);
  if (!parsedRequest.success) {
    return errorResponse(
      400,
      "INVALID_TICKET_REQUEST",
      "Review the subject, title, and description before confirming.",
    );
  }

  const attendance = getAttendance(parsedRequest.data.subject);
  if (!attendance) {
    return errorResponse(
      422,
      "UNKNOWN_SUBJECT",
      "Choose a subject available in the fictional demo dataset.",
    );
  }

  const ticket = {
    id: `NOVA-DEMO-${randomUUID()}`,
    subject: attendance.subject,
    category: parsedRequest.data.category,
    status: "created" as const,
    isDemo: true as const,
    createdAt: new Date().toISOString(),
  };

  return Response.json({
    success: true,
    ticket,
    message: "Demo request created. No real college system was changed.",
  });
}
