import { COMPLAINT_CATEGORIES } from "./portal-schemas";
import type { ComplaintCategory } from "./portal-schemas";

export type VoiceCommandAction =
  | { type: "navigate"; path: string; spokenText: string }
  | { type: "speak"; spokenText: string; navigateTo?: string }
  | { type: "read_page"; spokenText: string }
  | {
      type: "start_complaint_flow";
      initialCategory?: ComplaintCategory;
      spokenText: string;
    }
  | { type: "logout"; spokenText: string }
  | { type: "unknown"; spokenText: string };

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function hasOnlyKeys(
  value: Record<string, unknown>,
  keys: readonly string[],
): boolean {
  return Object.keys(value).every((key) => keys.includes(key));
}

function isSpokenText(value: unknown): value is string {
  return typeof value === "string" && value.length <= 2_000;
}

function isInternalPath(value: unknown): value is string {
  return (
    typeof value === "string" &&
    value.length <= 512 &&
    value.startsWith("/") &&
    !value.startsWith("//") &&
    !value.includes("\\") &&
    !/[\u0000-\u001f]/.test(value)
  );
}

function isComplaintCategory(value: unknown): value is ComplaintCategory {
  return (
    typeof value === "string" &&
    COMPLAINT_CATEGORIES.some((category) => category === value)
  );
}

function parseVoiceCommandAction(value: unknown): VoiceCommandAction | null {
  if (!isRecord(value) || typeof value.type !== "string") {
    return null;
  }

  if (value.type === "navigate") {
    if (
      !hasOnlyKeys(value, ["type", "path", "spokenText"]) ||
      !isInternalPath(value.path) ||
      !isSpokenText(value.spokenText)
    ) {
      return null;
    }
    return {
      type: "navigate",
      path: value.path,
      spokenText: value.spokenText,
    };
  }

  if (value.type === "speak") {
    if (
      !hasOnlyKeys(value, ["type", "spokenText", "navigateTo"]) ||
      !isSpokenText(value.spokenText) ||
      (value.navigateTo !== undefined && !isInternalPath(value.navigateTo))
    ) {
      return null;
    }
    return {
      type: "speak",
      spokenText: value.spokenText,
      ...(value.navigateTo === undefined ? {} : { navigateTo: value.navigateTo }),
    };
  }

  if (value.type === "start_complaint_flow") {
    if (
      !hasOnlyKeys(value, ["type", "initialCategory", "spokenText"]) ||
      !isSpokenText(value.spokenText) ||
      (value.initialCategory !== undefined &&
        !isComplaintCategory(value.initialCategory))
    ) {
      return null;
    }
    return {
      type: "start_complaint_flow",
      spokenText: value.spokenText,
      ...(value.initialCategory === undefined
        ? {}
        : { initialCategory: value.initialCategory }),
    };
  }

  if (
    value.type === "read_page" ||
    value.type === "logout" ||
    value.type === "unknown"
  ) {
    if (
      !hasOnlyKeys(value, ["type", "spokenText"]) ||
      !isSpokenText(value.spokenText)
    ) {
      return null;
    }
    return { type: value.type, spokenText: value.spokenText };
  }

  return null;
}

export function parseVoiceCommandResponse(
  value: unknown,
): { action: VoiceCommandAction } | null {
  if (!isRecord(value) || !hasOnlyKeys(value, ["action"])) {
    return null;
  }

  const action = parseVoiceCommandAction(value.action);
  return action ? { action } : null;
}
