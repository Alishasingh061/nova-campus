import {
  assistantRequestSchema,
  MAX_HISTORY_MESSAGE_LENGTH,
  MAX_HISTORY_MESSAGES,
  MAX_MESSAGE_LENGTH,
} from "../../../lib/intent-schema";
import { resolveAssistantIntent } from "../../../lib/actions";
import { selectRelevantConversationHistory } from "../../../lib/conversation-context";
import {
  classifyIntent,
  GeminiServiceError,
} from "../../../lib/gemini";
import {
  hasJsonContentType,
  readBoundedRequestBody,
} from "../../../lib/http";

export const runtime = "nodejs";

const MAX_REQUEST_BYTES = 48 * 1024;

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
      "The request is too large. Shorten the message and try again.",
    );
  }

  let bodyResult: Awaited<ReturnType<typeof readBoundedRequestBody>>;
  try {
    bodyResult = await readBoundedRequestBody(request, MAX_REQUEST_BYTES);
  } catch (error) {
    console.error("Failed to read NOVA assistant request body.", error);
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
      "The request is too large. Shorten the message and try again.",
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

  const parsedRequest = assistantRequestSchema.safeParse(body);
  if (!parsedRequest.success) {
    return errorResponse(
      400,
      "INVALID_REQUEST",
      `Send a message of 1–${MAX_MESSAGE_LENGTH} characters and at most ${MAX_HISTORY_MESSAGES} recent messages (up to ${MAX_HISTORY_MESSAGE_LENGTH} characters each).`,
    );
  }

  try {
    const intent = await classifyIntent(
      parsedRequest.data.message,
      selectRelevantConversationHistory(
        parsedRequest.data.message,
        parsedRequest.data.history ?? [],
      ),
      request.signal,
    );
    return Response.json(resolveAssistantIntent(intent));
  } catch (error) {
    if (error instanceof GeminiServiceError) {
      if (error.code === "missing_api_key") {
        return errorResponse(
          503,
          "ASSISTANT_NOT_CONFIGURED",
          "The assistant service is not configured. Please try again later.",
        );
      }

      if (error.code === "invalid_api_key") {
        return errorResponse(
          503,
          "ASSISTANT_INVALID_API_KEY",
          "The assistant service credentials are invalid. Check GEMINI_API_KEY on the server.",
        );
      }

      if (error.code === "rate_limited") {
        return errorResponse(
          429,
          "ASSISTANT_RATE_LIMITED",
          "The assistant service is temporarily rate-limited or out of quota. Please try again shortly.",
        );
      }

      if (error.code === "timeout") {
        return errorResponse(
          504,
          "ASSISTANT_TIMEOUT",
          "The assistant request timed out. Please try again.",
        );
      }

      if (error.code === "invalid_model_output") {
        return errorResponse(
          502,
          "INVALID_ASSISTANT_RESPONSE",
          "NOVA received an invalid response. Please try again.",
        );
      }

      return errorResponse(
        502,
        "ASSISTANT_UNAVAILABLE",
        "NOVA could not process that message right now. Please try again.",
      );
    }

    console.error("Unexpected NOVA assistant route failure.", error);
    return errorResponse(
      500,
      "INTERNAL_ERROR",
      "NOVA could not process that message right now. Please try again.",
    );
  }
}
