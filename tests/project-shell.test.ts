import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import Home from "../app/page";
import ChatMessage from "../components/ChatMessage";
import MessageInput from "../components/MessageInput";
import ResultCard from "../components/ResultCard";
import VoiceButton from "../components/VoiceButton";

describe("NOVA assistant interface", () => {
  it("renders the accessible workspace and demo boundaries", () => {
    const markup = renderToStaticMarkup(createElement(Home));

    expect(markup).toContain("<main");
    expect(markup).toContain("<h1");
    expect(markup).toContain("What can I help you with?");
    expect(markup).toContain("Demo mode");
    expect(markup).toContain("Requests are processed by Gemini");
    expect(markup).toContain('aria-label="Conversation"');
    expect(markup).toContain('aria-label="Send message"');
    expect(markup).toContain("fictional attendance data");
    expect(markup).not.toContain("64%");
  });

  it("keeps text alternatives clear when browser speech is unavailable", () => {
    const markup = renderToStaticMarkup(createElement(Home));

    expect(markup).toMatch(
      /<button(?=[^>]*disabled="")(?=[^>]*aria-label="Voice input unavailable in this browser")[^>]*>/,
    );
    expect(markup).toContain("A separate confirmation is required");
    expect(markup).toContain("No college system connected");
    expect(markup).toContain(
      "Spoken responses are unavailable in this browser. NOVA responses remain available as text.",
    );
  });

  it("shows a visible listening state and an accessible stop control", () => {
    const markup = renderToStaticMarkup(
      createElement(VoiceButton, {
        isSupported: true,
        isListening: true,
        isSubmitting: false,
        onStart: () => {},
        onStop: () => {},
      }),
    );

    expect(markup).toContain("Listening…");
    expect(markup).toContain('aria-label="Stop voice input"');
    expect(markup).toContain('aria-pressed="true"');
  });

  it("renders loading and notice entries without nested live regions", () => {
    const loadingMarkup = renderToStaticMarkup(
      createElement(ChatMessage, { role: "loading" }),
    );
    const noticeMarkup = renderToStaticMarkup(
      createElement(ChatMessage, {
        role: "notice",
        content: "This message was not sent.",
      }),
    );

    expect(loadingMarkup).not.toContain('role="status"');
    expect(loadingMarkup).not.toContain("aria-live");
    expect(loadingMarkup).toContain("NOVA is preparing a response");
    expect(noticeMarkup).not.toContain('role="alert"');
    expect(noticeMarkup).not.toContain("aria-live");
    expect(noticeMarkup).toContain("This message was not sent.");
  });

  it("keeps the message field focusable while a request is in progress", () => {
    const markup = renderToStaticMarkup(
      createElement(MessageInput, {
        value: "",
        inputRef: { current: null },
        onValueChange: () => {},
        onSubmit: () => {},
        isSubmitting: true,
        isVoiceSupported: false,
        isListening: false,
        voiceError: null,
        onVoiceStart: () => {},
        onVoiceStop: () => {},
      }),
    );

    expect(markup).toMatch(
      /<input(?=[^>]*id="nova-message")(?=[^>]*readOnly="")[^>]*>/,
    );
    expect(markup).not.toMatch(
      /<input(?=[^>]*id="nova-message")(?=[^>]*disabled="")[^>]*>/,
    );
  });

  it("labels attendance results as sample data", () => {
    const markup = renderToStaticMarkup(
      createElement(ResultCard, {
        state: "result",
        subject: "DBMS",
        percentage: 64,
      }),
    );

    expect(markup).toContain("DBMS");
    expect(markup).toContain("64%");
    expect(markup).toContain("Fictional demo data");
  });
});
