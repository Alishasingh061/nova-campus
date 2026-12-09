import { demoAttendance } from "./demo-data";
import { MAX_CONTEXT_MESSAGES } from "./limits";
import type { ConversationMessage } from "./intent-schema";

type ConversationEntry = ConversationMessage | {
  role: "notice";
  content: string;
};

const PREVIOUS_EXCHANGE_MESSAGES = 2;
const CLARIFICATION_SUMMARY =
  "NOVA was clarifying the subject for an attendance request; the current message provides that subject.";
const UNRESOLVED_ATTENDANCE_SUMMARY =
  "The last completed NOVA exchange concerned an attendance request, but its subject was not resolved.";

const contextualFollowUps = [
  /^(?:and )?what about (?:it|that|this|that subject)$/,
  /^what (?:should|can) i do about (?:it|that|this)$/,
  /^(?:can you )?help me report (?:it|that|this)$/,
  /^(?:can i )?report (?:it|that|this)$/,
  /^tell me more about (?:it|that|this)$/,
  /^what does (?:it|that) mean$/,
  /^how (?:do i|can i) (?:check|report) (?:it|that|this)$/,
];

function normalizeText(text: string): string {
  return text
    .trim()
    .toLowerCase()
    .replace(/\s+/g, " ")
    .replace(/[?.!]+$/, "");
}

function mentionsKnownSubject(message: string): boolean {
  const normalizedMessage = message.toLowerCase();
  return demoAttendance.some(({ subject }) =>
    normalizedMessage.includes(subject.toLowerCase()),
  );
}

function getKnownSubject(...messages: string[]): string | null {
  const normalizedMessages = messages.join(" ").toLowerCase();
  const subjects = demoAttendance
    .filter(({ subject }) => normalizedMessages.includes(subject.toLowerCase()))
    .map(({ subject }) => subject);

  return subjects.length === 1 ? subjects[0] : null;
}

function isKnownSubjectAnswer(message: string): boolean {
  const normalizedMessage = normalizeText(message);
  return demoAttendance.some(
    ({ subject }) => normalizedMessage === subject.toLowerCase(),
  );
}

function isAnswerToSubjectClarification(
  message: string,
  previousUserMessage: string,
  previousAssistantMessage: string,
): boolean {
  return (
    isKnownSubjectAnswer(message) &&
    /\bsubject\b/i.test(previousAssistantMessage) &&
    /\b(attendance|report|ticket|issue)\b/i.test(previousUserMessage)
  );
}

function makeContextSummary(content: string): ConversationMessage[] {
  const summary: ConversationMessage[] = [{ role: "assistant", content }];
  return summary.slice(-MAX_CONTEXT_MESSAGES);
}

function isAllowedContextSummary(content: string): boolean {
  return (
    content === CLARIFICATION_SUMMARY ||
    content === UNRESOLVED_ATTENDANCE_SUMMARY ||
    demoAttendance.some(
      ({ subject }) =>
        content ===
          `The last completed NOVA exchange concerned ${subject} attendance in the fictional demo workspace.` ||
        content ===
          `The last completed NOVA exchange concerned ${subject} attendance support in the fictional demo workspace.`,
    )
  );
}

function selectPrecomputedSummary(
  message: string,
  summary: ConversationMessage,
): ConversationMessage[] {
  if (!isAllowedContextSummary(summary.content)) {
    return [];
  }

  const isClarificationAnswer =
    summary.content === CLARIFICATION_SUMMARY && isKnownSubjectAnswer(message);
  const isContextualFollowUp = contextualFollowUps.some((pattern) =>
    pattern.test(normalizeText(message)),
  );
  if (
    (!isContextualFollowUp && !isClarificationAnswer) ||
    (mentionsKnownSubject(message) && !isClarificationAnswer)
  ) {
    return [];
  }

  return makeContextSummary(summary.content);
}

export function selectRelevantConversationHistory(
  message: string,
  entries: ConversationEntry[],
): ConversationMessage[] {
  if (entries.at(-1)?.role !== "assistant") {
    return [];
  }

  if (entries.length === 1 && entries[0].role === "assistant") {
    return selectPrecomputedSummary(message, entries[0]);
  }

  const messages = entries.filter(
    (entry): entry is ConversationMessage =>
      entry.role === "user" || entry.role === "assistant",
  );
  const exchange = messages.slice(-PREVIOUS_EXCHANGE_MESSAGES);
  if (
    exchange.length !== PREVIOUS_EXCHANGE_MESSAGES ||
    exchange[0].role !== "user" ||
    exchange[1].role !== "assistant"
  ) {
    return [];
  }

  const [previousUser, previousAssistant] = exchange;
  const isContextualFollowUp = contextualFollowUps.some((pattern) =>
    pattern.test(normalizeText(message)),
  );
  const isClarificationAnswer = isAnswerToSubjectClarification(
    message,
    previousUser.content,
    previousAssistant.content,
  );

  if (
    (!isContextualFollowUp && !isClarificationAnswer) ||
    (mentionsKnownSubject(message) && !isClarificationAnswer)
  ) {
    return [];
  }

  if (isClarificationAnswer) {
    return makeContextSummary(
      CLARIFICATION_SUMMARY,
    );
  }

  const subject = getKnownSubject(
    previousUser.content,
    previousAssistant.content,
  );
  if (subject) {
    const isSupportRequest =
      /\b(report|ticket|support request|discrepancy|issue)\b/i.test(
        `${previousUser.content} ${previousAssistant.content}`,
      );
    return makeContextSummary(
      `The last completed NOVA exchange concerned ${subject} attendance${isSupportRequest ? " support" : ""} in the fictional demo workspace.`,
    );
  }

  if (/\battendance\b/i.test(`${previousUser.content} ${previousAssistant.content}`)) {
    return makeContextSummary(UNRESOLVED_ATTENDANCE_SUMMARY);
  }

  return [];
}
