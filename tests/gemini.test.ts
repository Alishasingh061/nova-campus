import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { mockCreate, mockConstruct } = vi.hoisted(() => ({
  mockCreate: vi.fn(),
  mockConstruct: vi.fn(),
}));

vi.mock("server-only", () => ({}));

vi.mock("@google/genai", () => ({
  GoogleGenAI: class {
    interactions = { create: mockCreate };

    constructor(options: unknown) {
      mockConstruct(options);
    }
  },
}));

import { classifyIntent, GeminiServiceError } from "../lib/gemini";

const validOutput = {
  intent: "attendance_lookup",
  subject: "DBMS",
  ticket_title: null,
  ticket_description: null,
  needs_clarification: false,
  clarification_question: null,
};

const originalApiKey = process.env.GEMINI_API_KEY;

describe("Gemini intent classification", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    process.env.GEMINI_API_KEY = "test-api-key";
  });

  afterEach(() => {
    if (originalApiKey === undefined) {
      delete process.env.GEMINI_API_KEY;
    } else {
      process.env.GEMINI_API_KEY = originalApiKey;
    }
  });

  it("uses stateless structured output and validates the model response", async () => {
    mockCreate.mockResolvedValue({
      output_text: JSON.stringify(validOutput),
    });

    await expect(
      classifyIntent("Show my DBMS attendance", [
        { role: "user", content: "I am asking about DBMS." },
      ]),
    ).resolves.toEqual(validOutput);

    expect(mockConstruct).toHaveBeenCalledWith({
      apiKey: "test-api-key",
      httpOptions: {
        timeout: 15_000,
        retryOptions: { attempts: 1 },
      },
    });
    expect(mockCreate).toHaveBeenCalledWith(
      expect.objectContaining({
        model: "gemini-3.5-flash-lite",
        store: false,
        automatic_continuation: false,
        input: expect.stringContaining(
          "Student: I am asking about DBMS.",
        ),
        generation_config: expect.objectContaining({
          temperature: 0,
          max_output_tokens: 300,
          thinking_level: "minimal",
        }),
        response_format: expect.objectContaining({
          type: "text",
          mime_type: "application/json",
          schema: expect.objectContaining({ type: "object" }),
        }),
      }),
      {
        retries: { strategy: "none" },
        timeout_ms: 15_000,
      },
    );
    expect(mockCreate.mock.calls[0][0]).not.toHaveProperty("tools");
  });

  it("frames contextual messages as untrusted and only for resolving the current turn", async () => {
    mockCreate.mockResolvedValue({
      output_text: JSON.stringify({
        ...validOutput,
        intent: "clarify",
        subject: null,
        needs_clarification: true,
        clarification_question:
          "Are you asking about the DBMS attendance result?",
      }),
    });

    await classifyIntent("What should I do about it?", [
      {
        role: "assistant",
        content:
          "The last completed NOVA exchange concerned DBMS attendance in the fictional demo workspace.",
      },
    ]);

    expect(mockCreate).toHaveBeenCalledWith(
      expect.objectContaining({
        input: expect.stringContaining(
          "Recent minimal context (app-derived from the last completed exchange",
        ),
        system_instruction: expect.stringContaining(
          "never revive an older request",
        ),
      }),
    );
  });

  it("rejects invalid model output without exposing the raw output", async () => {
    mockCreate.mockResolvedValue({
      output_text: '{"intent":"unsupported","private":"model-detail"}',
    });

    const classification = classifyIntent("Do something");
    await expect(classification).rejects.toMatchObject({
      code: "invalid_model_output",
    });
    await expect(classification).rejects.not.toThrow("model-detail");
  });

  it("returns a typed configuration failure when the server key is missing or placeholder", async () => {
    delete process.env.GEMINI_API_KEY;

    const classification = classifyIntent("Show my attendance");
    await expect(classification).rejects.toBeInstanceOf(GeminiServiceError);
    await expect(classification).rejects.toMatchObject({ code: "missing_api_key" });

    process.env.GEMINI_API_KEY = "replace_with_your_gemini_api_key";
    await expect(classifyIntent("Show my attendance")).rejects.toMatchObject({
      code: "missing_api_key",
    });
    expect(mockCreate).not.toHaveBeenCalled();
  });

  it("recreates the Gemini client when GEMINI_API_KEY changes", async () => {
    mockCreate.mockResolvedValue({
      output_text: JSON.stringify(validOutput),
    });

    process.env.GEMINI_API_KEY = "first-key";
    await classifyIntent("Show my DBMS attendance");
    process.env.GEMINI_API_KEY = "second-key";
    await classifyIntent("Show my DBMS attendance");

    expect(mockConstruct).toHaveBeenLastCalledWith({
      apiKey: "second-key",
      httpOptions: {
        timeout: 15_000,
        retryOptions: { attempts: 1 },
      },
    });
  });

  it("maps rate limits, invalid API keys, and timeouts to specific error codes", async () => {
    mockCreate.mockRejectedValueOnce(
      Object.assign(new Error("Rate limit exceeded"), {
        name: "RateLimitError",
        status: 429,
      }),
    );
    await expect(classifyIntent("Show my attendance")).rejects.toMatchObject({
      code: "rate_limited",
    });

    mockCreate.mockRejectedValueOnce(
      Object.assign(new Error("API key not valid"), {
        name: "BadRequestError",
        status: 400,
      }),
    );
    await expect(classifyIntent("Show my attendance")).rejects.toMatchObject({
      code: "invalid_api_key",
    });

    mockCreate.mockRejectedValueOnce(
      Object.assign(new Error("Request timed out"), {
        name: "APIConnectionTimeoutError",
      }),
    );
    await expect(classifyIntent("Show my attendance")).rejects.toMatchObject({
      code: "timeout",
    });
  });

  it("normalizes provider errors without forwarding their details", async () => {
    mockCreate.mockRejectedValue(new Error("provider-secret-detail"));

    await expect(classifyIntent("Show my attendance")).rejects.toMatchObject({
      code: "provider_failure",
      message: "NOVA could not process the request.",
    });
  });
});
