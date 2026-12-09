import type { IntentResult } from "./intent-schema";
import { demoAttendance, type DemoAttendance } from "./demo-data";
import type { AssistantResponse } from "./api-schemas";

export function getAttendance(subject: string): DemoAttendance | null {
  const normalizedSubject = subject.trim().replace(/\s+/g, " ").toLowerCase();
  return (
    demoAttendance.find(
      (record) =>
        record.subject.trim().replace(/\s+/g, " ").toLowerCase() ===
        normalizedSubject,
    ) ?? null
  );
}

function unknownSubjectMessage(subject: string): string {
  const availableSubjects = demoAttendance.map((record) => record.subject);
  return `I don't have ${subject} in the fictional demo dataset. I can check ${availableSubjects.join(", ")}. Which subject would you like?`;
}

export function resolveAssistantIntent(
  intent: IntentResult,
): AssistantResponse {
  switch (intent.intent) {
    case "attendance_lookup": {
      const attendance = intent.subject
        ? getAttendance(intent.subject)
        : null;

      if (!attendance) {
        return {
          type: "clarification",
          message: unknownSubjectMessage(intent.subject ?? "that subject"),
        };
      }

      return {
        type: "attendance_result",
        message: `Your ${attendance.subject} attendance in the fictional demo dataset is ${attendance.percentage}%. This is sample data, not a real student record.`,
        data: {
          subject: attendance.subject,
          percentage: attendance.percentage,
          isDemoData: true,
        },
      };
    }

    case "create_ticket": {
      const attendance = intent.subject
        ? getAttendance(intent.subject)
        : null;

      if (!attendance) {
        return {
          type: "clarification",
          message: unknownSubjectMessage(intent.subject ?? "that subject"),
        };
      }

      return {
        type: "ticket_preview",
        message:
          "I've prepared a demo attendance request. Review and edit the details before confirming; nothing has been submitted.",
        preview: {
          subject: attendance.subject,
          category: "attendance_issue",
          title: intent.ticket_title ?? "Attendance record review",
          description:
            intent.ticket_description ??
            "Please review the attendance record for this subject.",
        },
      };
    }

    case "clarify":
      return {
        type: "clarification",
        message:
          intent.clarification_question ??
          "What subject or attendance issue can I help with?",
      };

    case "unsupported":
      return {
        type: "unsupported",
        message:
          "I can check attendance in the fictional dataset or prepare a demo attendance support request.",
      };
  }
}
