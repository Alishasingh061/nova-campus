import { describe, expect, it } from "vitest";
import {
  InvalidIntentOutputError,
  parseIntentOutput,
  type IntentResult,
} from "../lib/intent-schema";

const supportedResults: IntentResult[] = [
  {
    intent: "attendance_lookup",
    subject: "DBMS",
    ticket_title: null,
    ticket_description: null,
    needs_clarification: false,
    clarification_question: null,
  },
  {
    intent: "create_ticket",
    subject: "DBMS",
    ticket_title: "Attendance discrepancy",
    ticket_description: "The displayed attendance appears incorrect.",
    needs_clarification: false,
    clarification_question: null,
  },
  {
    intent: "clarify",
    subject: null,
    ticket_title: null,
    ticket_description: null,
    needs_clarification: true,
    clarification_question: "Which subject's attendance do you mean?",
  },
  {
    intent: "unsupported",
    subject: null,
    ticket_title: null,
    ticket_description: null,
    needs_clarification: false,
    clarification_question: null,
  },
];

describe("intent output validation", () => {
  it.each(supportedResults)(
    "accepts the $intent intent",
    (result) => {
      expect(parseIntentOutput(JSON.stringify(result))).toEqual(result);
    },
  );

  it("rejects unknown intents and additional output fields", () => {
    expect(() =>
      parseIntentOutput(
        JSON.stringify({
          ...supportedResults[0],
          intent: "run_action",
        }),
      ),
    ).toThrow(InvalidIntentOutputError);

    expect(() =>
      parseIntentOutput(
        JSON.stringify({
          ...supportedResults[0],
          action: "create_ticket",
        }),
      ),
    ).toThrow(InvalidIntentOutputError);
  });

  it("rejects inconsistent or incomplete intent fields", () => {
    expect(() =>
      parseIntentOutput(
        JSON.stringify({
          ...supportedResults[0],
          subject: null,
        }),
      ),
    ).toThrow(InvalidIntentOutputError);

    expect(() =>
      parseIntentOutput(
        JSON.stringify({
          ...supportedResults[1],
          ticket_description: null,
        }),
      ),
    ).toThrow(InvalidIntentOutputError);

    expect(() =>
      parseIntentOutput(
        JSON.stringify({
          ...supportedResults[2],
          needs_clarification: false,
        }),
      ),
    ).toThrow(InvalidIntentOutputError);
  });

  it("rejects malformed JSON and whitespace-only fields", () => {
    expect(() => parseIntentOutput("{")).toThrow(InvalidIntentOutputError);
    expect(() =>
      parseIntentOutput(
        JSON.stringify({
          ...supportedResults[0],
          subject: "   ",
        }),
      ),
    ).toThrow(InvalidIntentOutputError);
  });
});
