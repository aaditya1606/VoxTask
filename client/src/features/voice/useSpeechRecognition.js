import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { getBestVoiceCommand } from "./voiceCommands.js";

const errorMessages = {
  "not-allowed": "Microphone permission denied. Allow microphone access in your browser settings.",
  "service-not-allowed": "The browser has blocked its speech recognition service.",
  "no-speech": "No speech detected. Please try again.",
  "audio-capture": "Microphone not found. Check your microphone connection.",
  network: "The browser could not reach its speech recognition service. Check your internet connection.",
  aborted: "Voice recognition was interrupted.",
  "language-not-supported": "Indian English recognition is not supported by this browser.",
};

export function useSpeechRecognition(onCommand) {
  const recognitionRef = useRef(null);
  const onCommandRef = useRef(onCommand);
  const [status, setStatus] = useState("idle");
  const [voiceMessage, setVoiceMessage] = useState("");

  useLayoutEffect(() => {
    onCommandRef.current = onCommand;
  }, [onCommand]);

  useEffect(() => () => {
    const recognition = recognitionRef.current;
    if (!recognition) return;
    recognitionRef.current = null;
    recognition.onstart = null;
    recognition.onresult = null;
    recognition.onerror = null;
    recognition.onend = null;
    try {
      recognition.abort();
    } catch {
      // A browser can end the session before the component unmounts.
    }
  }, []);

  function toggleVoice() {
    const current = recognitionRef.current;
    if (current) {
      if (status === "stopping") return;
      try {
        setStatus("stopping");
        setVoiceMessage("Stopping voice input...");
        current.stop();
      } catch {
        finish(current);
        setVoiceMessage("Unable to stop voice input. Please try again.");
      }
      return;
    }

    if (!window.isSecureContext) {
      setVoiceMessage("Voice recognition requires HTTPS or localhost.");
      return;
    }
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRecognition) {
      setVoiceMessage("Speech recognition is not supported in this browser. Please use manual input.");
      return;
    }

    let recognition;
    try {
      recognition = new SpeechRecognition();
      recognitionRef.current = recognition;
      recognition.lang = "en-IN";
      recognition.continuous = false;
      recognition.interimResults = false;
      recognition.maxAlternatives = 5;

      let receivedResult = false;
      recognition.onstart = () => {
        if (recognitionRef.current !== recognition || receivedResult) return;
        setStatus((currentStatus) => currentStatus === "starting" ? "listening" : currentStatus);
        setVoiceMessage((message) =>
          message === "Starting microphone..." ? "Listening... Speak your command." : message,
        );
      };

      recognition.onresult = (event) => {
        if (recognitionRef.current !== recognition || receivedResult) return;
        const result = event.results?.[event.resultIndex] || event.results?.[0];
        if (result?.isFinal === false) return;
        receivedResult = true;
        const bestMatch = getBestVoiceCommand(result);
        if (bestMatch.transcript) {
          onCommandRef.current(bestMatch, setVoiceMessage);
        } else {
          setVoiceMessage("No clear speech detected. Please try again.");
        }
      };

      recognition.onerror = (event) => {
        if (recognitionRef.current !== recognition) return;
        const code = event.error || "unknown";
        setVoiceMessage(errorMessages[code] || `Speech recognition error: ${code}`);
        finish(recognition);
      };

      recognition.onend = () => {
        if (recognitionRef.current !== recognition) return;
        if (!receivedResult) setVoiceMessage("No speech was captured.");
        finish(recognition);
      };

      setStatus("starting");
      setVoiceMessage("Starting microphone...");
      recognition.start();
    } catch {
      if (recognition) finish(recognition);
      setVoiceMessage("Unable to start the microphone. Please try again.");
    }
  }

  function finish(recognition) {
    if (recognitionRef.current !== recognition) return;
    recognitionRef.current = null;
    setStatus("idle");
  }

  return { status, voiceMessage, setVoiceMessage, toggleVoice };
}
