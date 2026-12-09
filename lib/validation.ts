import { z } from "zod";

export const ticketConfirmationSchema = z
  .object({
    confirmed: z.literal(true),
    subject: z.string().trim().min(1).max(100),
    category: z.literal("attendance_issue"),
    title: z.string().trim().min(1).max(120),
    description: z.string().trim().min(1).max(1_000),
  })
  .strict();

export type TicketConfirmation = z.infer<typeof ticketConfirmationSchema>;
