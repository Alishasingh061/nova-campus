import { describe, expect, it } from "vitest";
import { getAttendance, resolveAssistantIntent } from "../lib/actions";
import type { IntentResult } from "../lib/intent-schema";

describe("attendance actions", () => {
  it("returns only matching records from the fictional dataset", () => {
    expect(getAttendance("  dbms  ")).toEqual({
      subject: "DBMS",
      percentage: 64,
    });
    expect(getAttendance("data   structures")).toEqual({
      subject: "Data Structures",
      percentage: 78,
    });
    expect(getAttendance("unknown subject")).toBeNull();
  });

  it("turns unknown-subject attendance requests into clarification", () => {
    const intent: IntentResult = {
      intent: "attendance_lookup",
      subject: "Unknown subject",
      ticket_title: null,
      ticket_description: null,
      needs_clarification: false,
      clarification_question: null,
    };

    expect(resolveAssistantIntent(intent)).toMatchObject({
      type: "clarification",
      message: expect.stringContaining("fictional demo dataset"),
    });
  });
});
