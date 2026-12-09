import { NextResponse } from "next/server";
import { z } from "zod";
import { parseValidatedJson } from "../../../lib/api-helpers";
import { requireApiUser } from "../../../lib/auth";
import { SUPPORTED_LANGUAGES } from "../../../lib/portal-schemas";
import { resolveVoiceCommand } from "../../../lib/voice-commands";

export const runtime = "nodejs";

const voiceCommandRequestSchema = z
  .object({
    transcript: z.string().trim().min(1).max(500),
    language: z.enum(SUPPORTED_LANGUAGES).optional(),
  })
  .strict();

export async function POST(request: Request): Promise<NextResponse> {
  const auth = await requireApiUser();
  if (!auth.ok) return auth.response;

  const parsed = await parseValidatedJson(request, voiceCommandRequestSchema);
  if (!parsed.ok) return parsed.response;

  const action = await resolveVoiceCommand(
    parsed.data.transcript,
    auth.user,
    parsed.data.language ?? auth.user.preferredLanguage,
  );

  return NextResponse.json({ action });
}
