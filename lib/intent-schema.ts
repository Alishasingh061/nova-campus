import { z } from "zod";
import {
  MAX_HISTORY_MESSAGE_LENGTH,
  MAX_HISTORY_MESSAGES,
  MAX_MESSAGE_LENGTH,
} from "./limits";

export {
  MAX_HISTORY_MESSAGE_LENGTH,
  MAX_HISTORY_MESSAGES,
  MAX_MESSAGE_LENGTH,
} from "./limits";

const nullableSubjectSchema = z.string().min(1).max(100).nullable();
const nullableTitleSchema = z.string().min(1).max(120).nullable();
const nullableDescriptionSchema = z.string().min(1).max(1_000).nullable();
const nullableQuestionSchema = z.string().min(1).max(300).nullable();

export const assistantRequestSchema = z
  .object({
    message: z.string().trim().min(1).max(MAX_MESSAGE_LENGTH),
    history: z
      .array(
        z
          .object({
            role: z.enum(["user", "assistant"]),
            content: z.string().trim().min(1).max(MAX_HISTORY_MESSAGE_LENGTH),
          })
          .strict(),
      )
      .max(MAX_HISTORY_MESSAGES)
      .optional(),
  })
  .strict();

export type AssistantRequest = z.infer<typeof assistantRequestSchema>;
export type ConversationMessage = NonNullable<AssistantRequest["history"]>[number];

const intentResultBaseSchema = z
  .object({
    intent: z.enum([
      "attendance_lookup",
      "create_ticket",
      "clarify",
      "unsupported",
    ]),
    subject: nullableSubjectSchema,
    ticket_title: nullableTitleSchema,
    ticket_description: nullableDescriptionSchema,
    needs_clarification: z.boolean(),
    clarification_question: nullableQuestionSchema,
  })
  .strict();

export const intentResultSchema = intentResultBaseSchema.superRefine(
  (result, context) => {
    const textFields = [
      ["subject", result.subject],
      ["ticket_title", result.ticket_title],
      ["ticket_description", result.ticket_description],
      ["clarification_question", result.clarification_question],
    ] as const;

    for (const [field, value] of textFields) {
      if (value !== null && value.trim().length === 0) {
        context.addIssue({
          code: "custom",
          path: [field],
          message: "Must contain non-whitespace text.",
        });
      }
    }

    switch (result.intent) {
      case "attendance_lookup":
        if (result.subject === null) {
          context.addIssue({
            code: "custom",
            path: ["subject"],
            message: "Attendance lookups require a subject.",
          });
        }
        if (
          result.ticket_title !== null ||
          result.ticket_description !== null ||
          result.needs_clarification ||
          result.clarification_question !== null
        ) {
          context.addIssue({
            code: "custom",
            message: "Attendance lookups cannot include ticket or clarification fields.",
          });
        }
        break;

      case "create_ticket":
        if (
          result.subject === null ||
          result.ticket_title === null ||
          result.ticket_description === null
        ) {
          context.addIssue({
            code: "custom",
            message: "Ticket requests require a subject, title, and description.",
          });
        }
        if (result.needs_clarification || result.clarification_question !== null) {
          context.addIssue({
            code: "custom",
            message: "Incomplete ticket requests must be clarified first.",
          });
        }
        break;

      case "clarify":
        if (!result.needs_clarification || result.clarification_question === null) {
          context.addIssue({
            code: "custom",
            message: "Clarification intents require a question.",
          });
        }
        if (result.ticket_title !== null || result.ticket_description !== null) {
          context.addIssue({
            code: "custom",
            message: "Clarification intents cannot include ticket details.",
          });
        }
        break;

      case "unsupported":
        if (
          result.subject !== null ||
          result.ticket_title !== null ||
          result.ticket_description !== null ||
          result.needs_clarification ||
          result.clarification_question !== null
        ) {
          context.addIssue({
            code: "custom",
            message: "Unsupported intents cannot include actionable fields.",
          });
        }
        break;
    }
  },
);

export type IntentResult = z.infer<typeof intentResultSchema>;

export const intentResultJsonSchema = z.toJSONSchema(intentResultBaseSchema);

export class InvalidIntentOutputError extends Error {
  constructor() {
    super("Gemini returned an invalid intent response.");
    this.name = "InvalidIntentOutputError";
  }
}

export function parseIntentOutput(output: string): IntentResult {
  let value: unknown;

  try {
    value = JSON.parse(output);
  } catch {
    throw new InvalidIntentOutputError();
  }

  const parsed = intentResultSchema.safeParse(value);
  if (!parsed.success) {
    throw new InvalidIntentOutputError();
  }

  return parsed.data;
}
