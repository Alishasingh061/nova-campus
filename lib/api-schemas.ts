import { z } from "zod";

const ticketPreviewSchema = z
  .object({
    subject: z.string().min(1),
    category: z.literal("attendance_issue"),
    title: z.string().min(1),
    description: z.string().min(1),
  })
  .strict();

export const assistantResponseSchema = z.discriminatedUnion("type", [
  z
    .object({
      type: z.literal("attendance_result"),
      message: z.string().min(1),
      data: z
        .object({
          subject: z.string().min(1),
          percentage: z.number().min(0).max(100),
          isDemoData: z.literal(true),
        })
        .strict(),
    })
    .strict(),
  z
    .object({
      type: z.literal("ticket_preview"),
      message: z.string().min(1),
      preview: ticketPreviewSchema,
    })
    .strict(),
  z
    .object({
      type: z.literal("clarification"),
      message: z.string().min(1),
    })
    .strict(),
  z
    .object({
      type: z.literal("unsupported"),
      message: z.string().min(1),
    })
    .strict(),
]);

export const demoTicketReceiptSchema = z
  .object({
    success: z.literal(true),
    message: z.string().min(1),
    ticket: z
      .object({
        id: z.string().min(1),
        subject: z.string().min(1),
        category: z.literal("attendance_issue"),
        status: z.literal("created"),
        isDemo: z.literal(true),
        createdAt: z.string().datetime(),
      })
      .strict(),
  })
  .strict();

export type AssistantResponse = z.infer<typeof assistantResponseSchema>;
export type TicketPreview = z.infer<typeof ticketPreviewSchema>;
export type DemoTicketReceipt = z.infer<typeof demoTicketReceiptSchema>;
