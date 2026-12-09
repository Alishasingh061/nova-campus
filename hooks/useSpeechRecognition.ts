"use client";

import { useEffect, useRef, useState } from "react";
import { useSyncExternalStore } from "react";

type SpeechResultLike = ArrayLike<{ transcript: string }>;

type SpeechResultEventLike = {
  resultIndex: number;
  results: ArrayLike<SpeechResultLike>;
};

type SpeechErrorEventLike = {
  error: string;
};

type SpeechRecognitionLike = {
  lang: string;
  interimResults: boolean;
  onresult: ((event: SpeechResultEventLike) => void) | null;
  onerror: ((event: SpeechErrorEventLike) => void) | null;
  onstart: (() => void) | null;
  onaudiostart: (() => void) | null;
  onsoundstart: (() => void) | null;
  onspeechstart: (() => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
};

type SpeechRecognitionConstructor = new () => SpeechRecognitionLike;

type SpeechWindow = Window & {
  SpeechRecognition?: SpeechRecognitionConstructor;
  webkitSpeechRecognition?: SpeechRecognitionConstructor;
};

function subscribeToBrowserCapability() {
  return () => {};
}

function getSpeechRecognitionSupport(): boolean {
  const speechWindow = window as SpeechWindow;
  return Boolean(
    speechWindow.SpeechRecognition || speechWindow.webkitSpeechRecognition,
  );
}

function getServerSpeechRecognitionSupport(): boolean {
  return false;
}

type SpeechCaptureState = {
  audioStarted: boolean;
  soundDetected: boolean;
  speechDetected: boolean;
};

function getErrorMessage(
  error: string,
  capture: SpeechCaptureState,
): string {
  if (error === "not-allowed" || error === "service-not-allowed") {
    return "Microphone or speech-service permission was denied. Allow microphone access for this site and try again.";
  }
  if (error === "no-speech") {
    if (!capture.audioStarted) {
      return "Speech recognition did not start microphone capture. Check this site's microphone permission and Windows microphone privacy settings.";
    }
    if (!capture.soundDetected) {
      return "Microphone capture started, but no sound reached Chrome. Check the selected microphone, its mute switch, and Windows input level.";
    }
    if (!capture.speechDetected) {
      return "Chrome received sound but did not detect speech. Speak clearly in the selected language (English India or Hindi).";
    }
    return "Chrome detected speech but returned no transcript. Check the browser speech service/network, or type your request.";
  }
  if (error === "audio-capture") {
    return "A microphone could not be accessed. Check its connection or type your request.";
  }
  if (error === "network") {
    return "Speech recognition was interrupted by a network problem. Try again or type your request.";
  }
  if (error === "language-not-supported") {
    return "This browser's speech service does not support the selected language. Choose English (India) or Hindi and try again.";
  }
  if (error === "aborted") {
    return "Voice input was stopped before speech was recognized.";
  }
  return `Speech recognition failed (${error}). Check microphone access or type your request.`;
}

function getStartErrorMessage(error: unknown): string {
  if (
    error instanceof Error &&
    (error.name === "NotAllowedError" || error.name === "SecurityError")
  ) {
    return "Microphone permission was denied. You can still type your request.";
  }
  return "Voice input could not start. You can still type your request.";
}

export default function useSpeechRecognition() {
  const [isListening, setIsListening] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const startAttemptRef = useRef(0);
  const isStartingRef = useRef(false);
  const captureStateRef = useRef<SpeechCaptureState>({
    audioStarted: false,
    soundDetected: false,
    speechDetected: false,
  });
  const transcriptHandlerRef = useRef<((transcript: string) => void) | null>(
    null,
  );
  const isSupported = useSyncExternalStore(
    subscribeToBrowserCapability,
    getSpeechRecognitionSupport,
    getServerSpeechRecognitionSupport,
  );

  useEffect(() => {
    return () => {
      startAttemptRef.current += 1;
      isStartingRef.current = false;
      const recognition = recognitionRef.current;
      recognitionRef.current = null;
      try {
        recognition?.stop();
      } catch {
        // The component is unmounting; there is no UI to report a stop failure.
      }
    };
  }, []);

  function startListening(
    onTranscript: (transcript: string) => void,
    lang: "en-IN" | "hi-IN" = "en-IN",
  ) {
    const speechWindow = window as SpeechWindow;
    const Recognition =
      speechWindow.SpeechRecognition ?? speechWindow.webkitSpeechRecognition;

    if (!Recognition) {
      setError("Voice input is unavailable in this browser. You can type instead.");
      return;
    }

    if (recognitionRef.current || isStartingRef.current) {
      return;
    }

    const attempt = ++startAttemptRef.current;
    isStartingRef.current = true;
    captureStateRef.current = {
      audioStarted: false,
      soundDetected: false,
      speechDetected: false,
    };
    transcriptHandlerRef.current = onTranscript;
    setError(null);
    setIsListening(true);

    let recognition: SpeechRecognitionLike;
    try {
      recognition = new Recognition();
      const transcriptParts: string[] = [];
      recognition.lang = lang;
      recognition.interimResults = true;
      recognition.onstart = () => {
        if (recognitionRef.current === recognition) {
          setIsListening(true);
        }
      };
      recognition.onaudiostart = () => {
        captureStateRef.current.audioStarted = true;
      };
      recognition.onsoundstart = () => {
        captureStateRef.current.soundDetected = true;
      };
      recognition.onspeechstart = () => {
        captureStateRef.current.speechDetected = true;
      };
      recognition.onresult = (event) => {
        if (recognitionRef.current !== recognition) {
          return;
        }

        for (
          let index = event.resultIndex;
          index < event.results.length;
          index += 1
        ) {
          transcriptParts[index] =
            event.results[index]?.[0]?.transcript?.trim() ?? "";
        }
        const transcript = transcriptParts.filter(Boolean).join(" ").trim();
        if (transcript) {
          transcriptHandlerRef.current?.(transcript);
        }
      };
      recognition.onerror = (event) => {
        if (recognitionRef.current !== recognition) {
          return;
        }

        setError(getErrorMessage(event.error, captureStateRef.current));
        setIsListening(false);
        recognitionRef.current = null;
      };
      recognition.onend = () => {
        if (recognitionRef.current !== recognition) {
          return;
        }

        recognitionRef.current = null;
        setIsListening(false);
        const transcript = transcriptParts.filter(Boolean).join(" ").trim();
        if (transcript) {
          transcriptHandlerRef.current?.(transcript);
        } else {
          setError(getErrorMessage("no-speech", captureStateRef.current));
        }
      };
      recognitionRef.current = recognition;
      recognition.start();
    } catch (error) {
      if (attempt === startAttemptRef.current) {
        recognitionRef.current = null;
        setIsListening(false);
        setError(getStartErrorMessage(error));
      }
    } finally {
      if (attempt === startAttemptRef.current) {
        isStartingRef.current = false;
      }
    }
  }

  function stopListening() {
    if (isStartingRef.current) {
      startAttemptRef.current += 1;
      isStartingRef.current = false;
      setIsListening(false);
    }

    const recognition = recognitionRef.current;
    if (!recognition) {
      return;
    }

    try {
      recognition.stop();
    } catch {
      recognitionRef.current = null;
      setIsListening(false);
      setError("Voice input could not stop. You can still type your request.");
    }
  }

  return { isSupported, isListening, error, startListening, stopListening };
}
