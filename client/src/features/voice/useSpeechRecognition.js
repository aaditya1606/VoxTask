import { useEffect, useLayoutEffect, useRef, useState } from "react";

const errorMessages = {
  "not-allowed": "Microphone permission denied. Allow microphone access in your browser settings.",
  "service-not-allowed": "The browser has blocked its speech recognition service.",
  "no-speech": "No speech detected. Please try again.",
  "audio-capture": "Microphone not found. Check your microphone connection.",
  network: "The browser could not reach its speech recognition service. Check your internet connection.",
  aborted: "Voice recognition was interrupted.",
  "language-not-supported": "Indian English recognition is not supported by this browser.",
};

export function useSpeechRecognition(onResult) {
  const recognitionRef = useRef(null);
  const captureTargetRef = useRef(null);
  const onResultRef = useRef(onResult);
  const [status, setStatus] = useState("idle");
  const [voiceMessage, setVoiceMessage] = useState("");
  const [questionVoiceMessage, setQuestionVoiceMessage] = useState("");
  const [captureTarget, setCaptureTarget] = useState(null);

  useLayoutEffect(() => {
    onResultRef.current = onResult;
  }, [onResult]);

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

  function toggleVoice(target = "command") {
    const current = recognitionRef.current;
    const isQuestion = target === "question";
    const report = isQuestion ? setQuestionVoiceMessage : setVoiceMessage;
    if (current) {
      if (status === "stopping" || captureTargetRef.current !== target) return;
      try {
        setStatus("stopping");
        report("Stopping voice input...");
        current.stop();
      } catch {
        finish(current);
        report("Unable to stop voice input. Please try again.");
      }
      return;
    }

    if (!window.isSecureContext) {
      report("Voice recognition requires HTTPS or localhost.");
      return;
    }
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRecognition) {
      report("Speech recognition is not supported in this browser. Please use manual input.");
      return;
    }

    let recognition;
    try {
      recognition = new SpeechRecognition();
      recognitionRef.current = recognition;
      captureTargetRef.current = target;
      setCaptureTarget(target);
      recognition.lang = "en-IN";
      recognition.continuous = false;
      recognition.interimResults = false;
      recognition.maxAlternatives = 5;

      let receivedResult = false;
      recognition.onstart = () => {
        if (recognitionRef.current !== recognition || receivedResult) return;
        setStatus((currentStatus) => currentStatus === "starting" ? "listening" : currentStatus);
        report((message) =>
          message === "Starting microphone..." ? `Listening... Speak your ${isQuestion ? "question" : "command"}.` : message,
        );
      };

      recognition.onresult = (event) => {
        if (recognitionRef.current !== recognition || receivedResult) return;
        const result = event.results?.[event.resultIndex] || event.results?.[0];
        if (result?.isFinal === false) return;
        receivedResult = true;
        onResultRef.current(result, report, target);
      };

      recognition.onerror = (event) => {
        if (recognitionRef.current !== recognition) return;
        const code = event.error || "unknown";
        report(errorMessages[code] || `Speech recognition error: ${code}`);
        finish(recognition);
      };

      recognition.onend = () => {
        if (recognitionRef.current !== recognition) return;
        if (!receivedResult) report("No speech was captured.");
        finish(recognition);
      };

      setStatus("starting");
      report("Starting microphone...");
      recognition.start();
    } catch {
      if (recognition) finish(recognition);
      report("Unable to start the microphone. Please try again.");
    }
  }

  function finish(recognition) {
    if (recognitionRef.current !== recognition) return;
    recognitionRef.current = null;
    captureTargetRef.current = null;
    setCaptureTarget(null);
    setStatus("idle");
  }

  return {
    status, captureTarget, voiceMessage, setVoiceMessage, questionVoiceMessage, setQuestionVoiceMessage, toggleVoice,
  };
}
