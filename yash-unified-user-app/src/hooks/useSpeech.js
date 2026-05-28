import { useCallback, useEffect, useRef, useState } from "react";

// Define voice style profiles
const VOICE_PROFILES = {
  soft: {
    pitch: 2,
    rate: 1.5,
    volume: 1,
  },
  energetic: {
    pitch: 1.9,
    rate: 1.25,
    volume: 1,
  },
  calm: {
    pitch: 2,
    rate: 0.9,
    volume: 0.6,
  },
};

export const useSpeech = (defaultProfile = "soft") => {
  const [speechSynthesis, setSpeechSynthesis] = useState(null);
  const [voices, setVoices] = useState([]);
  const currentUtteranceRef = useRef(null);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [currentSpeakingId, setCurrentSpeakingId] = useState(null);
  const [profile, setProfile] = useState(defaultProfile);

  useEffect(() => {
    if (globalThis.speechSynthesis) {
      setSpeechSynthesis(globalThis.speechSynthesis);

      // Load voices (can be async)
      const loadVoices = () => {
        setVoices(globalThis.speechSynthesis.getVoices());
      };

      globalThis.speechSynthesis.onvoiceschanged = loadVoices;
      loadVoices();
    }
  }, []);

  const speak = useCallback(
    (text, messageId) => {
      if (!speechSynthesis || !text.trim()) return;

      // Stop current speech
      speechSynthesis.cancel();

      // Clean text
      const cleanText = text
        .replaceAll(/[#*_`~[\]()]/g, "")
        .replaceAll(/\n+/g, " ")
        .replaceAll(/\s+/g, " ")
        .trim();

      const utterance = new SpeechSynthesisUtterance(cleanText);

      // Pick a female voice if available
      const femaleVoice =
        voices.find((v) =>
          /female|woman|zira|susan|samantha|victoria|aria/i.test(v.name)
        ) || voices[0];
      if (femaleVoice) utterance.voice = femaleVoice;

      // Apply profile settings
      const settings = VOICE_PROFILES[profile] || VOICE_PROFILES.soft;
      utterance.pitch = settings.pitch;
      utterance.rate = settings.rate;
      utterance.volume = settings.volume;

      // Event handlers
      utterance.onstart = () => {
        setIsSpeaking(true);
        setCurrentSpeakingId(messageId);
      };
      utterance.onend = () => {
        setIsSpeaking(false);
        setCurrentSpeakingId(null);
        currentUtteranceRef.current = null;
      };
      utterance.onerror = () => {
        setIsSpeaking(false);
        setCurrentSpeakingId(null);
        currentUtteranceRef.current = null;
      };

      currentUtteranceRef.current = utterance;
      speechSynthesis.speak(utterance);
    },
    [speechSynthesis, voices, profile]
  );

  const stop = useCallback(() => {
    if (speechSynthesis) {
      speechSynthesis.cancel();
      setIsSpeaking(false);
      setCurrentSpeakingId(null);
      currentUtteranceRef.current = null;
    }
  }, [speechSynthesis]);

  const toggle = useCallback(
    (text, messageId) => {
      if (isSpeaking && currentSpeakingId === messageId) {
        stop();
      } else {
        speak(text, messageId);
      }
    },
    [isSpeaking, currentSpeakingId, speak, stop]
  );

  return {
    speak,
    stop,
    toggle,
    isSpeaking,
    currentSpeakingId,
    isSupported: !!speechSynthesis,
    voices,
    profile,
    setProfile, // <-- allows switching profiles dynamically
    availableProfiles: Object.keys(VOICE_PROFILES),
  };
};
