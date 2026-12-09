import { describe, expect, it } from "vitest";
import { parseVoiceCommandResponse } from "../lib/voice-command-schema";

describe("voice command response validation", () => {
  it("accepts valid local command actions", () => {
    expect(
      parseVoiceCommandResponse({
        action: {
          type: "speak",
          spokenText: "Your attendance is 80 percent.",
          navigateTo: "/attendance",
        },
      }),
    ).toEqual({
      action: {
        type: "speak",
        spokenText: "Your attendance is 80 percent.",
        navigateTo: "/attendance",
      },
    });
  });

  it.each(["https://example.com", "//example.com", "javascript:alert(1)"])(
    "rejects non-local navigation targets",
    (navigateTo) => {
      expect(
        parseVoiceCommandResponse({
          action: {
            type: "speak",
            spokenText: "Opening the requested page.",
            navigateTo,
          },
        }),
      ).toBeNull();
    },
  );

  it("rejects unknown action types and extra fields", () => {
    expect(
      parseVoiceCommandResponse({
        action: { type: "execute", spokenText: "Unexpected action" },
      }),
    ).toBeNull();
    expect(
      parseVoiceCommandResponse({
        action: {
          type: "navigate",
          path: "/dashboard",
          spokenText: "Opening dashboard.",
          externalUrl: "https://example.com",
        },
      }),
    ).toBeNull();
  });
});
