import { z } from "zod";

export const ROLE_NAMES = ["student", "faculty", "admin"] as const;
export type RoleName = (typeof ROLE_NAMES)[number];

export const DAYS_OF_WEEK = [
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
] as const;
export type DayOfWeek = (typeof DAYS_OF_WEEK)[number];

export const COMPLAINT_CATEGORIES = [
  "Academic Issues",
  "Attendance Issues",
  "Timetable Issues",
  "Faculty Issues",
  "Infrastructure Issues",
  "Technical Issues",
  "Examination Issues",
  "Other",
] as const;
export type ComplaintCategory = (typeof COMPLAINT_CATEGORIES)[number];

export const COMPLAINT_PRIORITIES = ["Low", "Medium", "High", "Urgent"] as const;
export type ComplaintPriority = (typeof COMPLAINT_PRIORITIES)[number];

export const COMPLAINT_STATUSES = [
  "Submitted",
  "Under Review",
  "In Progress",
  "Resolved",
  "Rejected",
] as const;
export type ComplaintStatus = (typeof COMPLAINT_STATUSES)[number];

export const SUPPORTED_LANGUAGES = ["en-IN", "en-US", "hi-IN"] as const;
export type SupportedLanguage = (typeof SUPPORTED_LANGUAGES)[number];

export const emailSchema = z
  .string()
  .trim()
  .toLowerCase()
  .email("Enter a valid email address.")
  .max(160);

export const passwordSchema = z
  .string()
  .min(8, "Password must be at least 8 characters.")
  .max(128, "Password is too long.")
  .regex(/[A-Za-z]/, "Password must contain at least one letter.")
  .regex(/[0-9]/, "Password must contain at least one number.");

export const registerSchema = z
  .object({
    fullName: z.string().trim().min(2, "Enter your full name.").max(100),
    email: emailSchema,
    password: passwordSchema,
    program: z
      .string()
      .trim()
      .min(2)
      .max(120)
      .default("B.Tech Computer Science & Engineering"),
    semester: z.coerce.number().int().min(1).max(8).default(4),
    section: z.string().trim().min(1).max(20).default("CSE-A"),
    phone: z.string().trim().max(30).optional(),
  })
  .strict();

export const loginSchema = z
  .object({
    email: emailSchema,
    password: z.string().min(1, "Enter your password.").max(128),
  })
  .strict();

export const forgotPasswordSchema = z
  .object({
    email: emailSchema,
  })
  .strict();

export const resetPasswordSchema = z
  .object({
    token: z.string().trim().min(16, "Invalid reset token.").max(256),
    password: passwordSchema,
  })
  .strict();

export const profileUpdateSchema = z
  .object({
    fullName: z.string().trim().min(2).max(100),
    phone: z.string().trim().max(30).nullable().optional(),
    guardianName: z.string().trim().max(100).nullable().optional(),
  })
  .strict();

export const settingsUpdateSchema = z
  .object({
    preferredLanguage: z.enum(SUPPORTED_LANGUAGES),
    voiceEnabled: z.boolean(),
  })
  .strict();

export const timetableUpdateSchema = z
  .object({
    subjectId: z.string().trim().min(1),
    dayOfWeek: z.enum(DAYS_OF_WEEK),
    startTime: z.string().regex(/^\d{2}:\d{2}$/, "Use HH:MM 24-hour format."),
    endTime: z.string().regex(/^\d{2}:\d{2}$/, "Use HH:MM 24-hour format."),
    displayTime: z.string().trim().min(3).max(40),
    classroom: z.string().trim().min(2).max(50),
    section: z.string().trim().min(1).max(20).default("CSE-A"),
  })
  .strict();

export const markAttendanceSchema = z
  .object({
    subjectId: z.string().trim().min(1),
    sessionDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Use YYYY-MM-DD format."),
    startTime: z.string().regex(/^\d{2}:\d{2}$/, "Use HH:MM format.").default("09:00"),
    topic: z.string().trim().min(2).max(160),
    records: z
      .array(
        z
          .object({
            studentUserId: z.string().trim().min(1),
            status: z.enum(["present", "absent"]),
            remarks: z.string().trim().max(240).nullable().optional(),
          })
          .strict(),
      )
      .min(1),
  })
  .strict();

export const createComplaintSchema = z
  .object({
    title: z.string().trim().min(4, "Enter a brief complaint title.").max(140),
    category: z.enum(COMPLAINT_CATEGORIES),
    description: z
      .string()
      .trim()
      .min(10, "Provide at least 10 characters describing the issue.")
      .max(2_000),
    priority: z.enum(COMPLAINT_PRIORITIES).default("Medium"),
    attachmentName: z.string().trim().max(180).nullable().optional(),
    attachmentMime: z.string().trim().max(100).nullable().optional(),
    attachmentDataUrl: z.string().max(1_500_000).nullable().optional(),
  })
  .strict();

export const updateComplaintAdminSchema = z
  .object({
    status: z.enum(COMPLAINT_STATUSES),
    assignedDepartment: z.string().trim().max(120).nullable().optional(),
    assignedAdminId: z.string().trim().max(100).nullable().optional(),
    comment: z.string().trim().min(3, "Enter a response or update note.").max(1_500),
    resolutionNotes: z.string().trim().max(1_500).nullable().optional(),
  })
  .strict();
