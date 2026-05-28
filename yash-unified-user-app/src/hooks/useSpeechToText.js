// custom-hooks/useSpeechToText.js
import { useState, useRef, useCallback, useEffect } from 'react';

export const useSpeechToText = () => {
  const [isListening, setIsListening] = useState(false);
  const [transcript, setTranscript] = useState('');
  const [isSupported, setIsSupported] = useState(false);
  const [error, setError] = useState(null);
  const [isInitialized, setIsInitialized] = useState(false);

  const recognitionRef = useRef(null);
  const timeoutRef = useRef(null);
  const silenceTimeoutRef = useRef(null);
  const restartTimeoutRef = useRef(null);
  const finalTranscriptRef = useRef('');
  const isManualStopRef = useRef(false);

  // Initialize speech recognition
  useEffect(() => {
    const SpeechRecognition = globalThis.SpeechRecognition || globalThis.webkitSpeechRecognition;

    if (SpeechRecognition) {
      setIsSupported(true);

      try {
        recognitionRef.current = new SpeechRecognition();

        // Enhanced configuration
        recognitionRef.current.continuous = true;
        recognitionRef.current.interimResults = true;
        recognitionRef.current.lang = 'en-US';
        recognitionRef.current.maxAlternatives = 1;

        // Set service type for better accuracy (Chrome)
        if ('webkitSpeechRecognition' in globalThis) {
          recognitionRef.current.serviceURI = 'ws://localhost:8080/';
        }

        setIsInitialized(true);
      } catch (initError) {
        console.error('Failed to initialize speech recognition:', initError);
        setError('Failed to initialize speech recognition');
        setIsSupported(false);
      }
    } else {
      setIsSupported(false);
      setError('Speech recognition not supported in this browser');
    }

    // Cleanup on unmount
    return () => {
      clearAllTimeouts();
      if (recognitionRef.current && isListening) {
        try {
          recognitionRef.current.abort();
        } catch (e) {
          console.warn('Error during cleanup:', e);
        }
      }
    };
  }, []);

  // Clear all timeouts
  const clearAllTimeouts = useCallback(() => {
    if (timeoutRef.current) clearTimeout(timeoutRef.current);
    if (silenceTimeoutRef.current) clearTimeout(silenceTimeoutRef.current);
    if (restartTimeoutRef.current) clearTimeout(restartTimeoutRef.current);
  }, []);

  // Setup event listeners when recognition is initialized
  useEffect(() => {
    if (!recognitionRef.current || !isInitialized) return;

    const recognition = recognitionRef.current;

    // Handle successful results
    const handleResult = (event) => {
      clearAllTimeouts();

      let finalTranscript = '';
      let interimTranscript = '';

      // Process all results
      for (let i = event.resultIndex; i < event.results.length; i++) {
        const result = event.results[i];
        const resultTranscript = result[0].transcript;

        if (result.isFinal) {
          finalTranscript += resultTranscript;
        } else {
          interimTranscript += resultTranscript;
        }
      }

      // Update final transcript ref
      if (finalTranscript) {
        finalTranscriptRef.current += finalTranscript;
      }

      // Set combined transcript
      const combinedTranscript = finalTranscriptRef.current + interimTranscript;
      setTranscript(combinedTranscript.trim());

      // Set silence timeout for auto-stop
      silenceTimeoutRef.current = setTimeout(() => {
        if (isListening && !isManualStopRef.current) {
          console.log('Auto-stopping due to silence');
          stopListening();
        }
      }, 3000); // 3 seconds of silence
    };

    // Handle speech start
    const handleSpeechStart = () => {
      console.log('Speech started');
      clearAllTimeouts();
    };

    // Handle speech end
    const handleSpeechEnd = () => {
      console.log('Speech ended');
      // Don't immediately stop, wait for silence timeout
    };

    // Handle recognition start
    const handleStart = () => {
      console.log('Recognition started');
      setError(null);
      setIsListening(true);
      isManualStopRef.current = false;
    };

    // Handle recognition end
    const handleEnd = () => {
      console.log('Recognition ended');
      setIsListening(false);
      clearAllTimeouts();

      // If it wasn't a manual stop and we're supposed to be listening, restart
      if (!isManualStopRef.current && isListening) {
        console.log('Unexpected end, restarting...');
        restartTimeoutRef.current = setTimeout(() => {
          if (!isManualStopRef.current) {
            startListening();
          }
        }, 100);
      }
    };

    // Handle errors with specific error handling
    const handleError = (event) => {
      console.error('Speech recognition error:', event.error);
      clearAllTimeouts();

      let errorMessage;

      switch (event.error) {
        case 'no-speech':
          errorMessage = 'No speech detected. Please try again.';
          break;
        case 'audio-capture':
          errorMessage = 'Audio capture failed. Please check your microphone.';
          break;
        case 'not-allowed':
          errorMessage = 'Microphone access denied. Please allow microphone access.';
          break;
        case 'network':
          errorMessage = 'Network error. Please check your internet connection.';
          break;
        case 'service-not-allowed':
          errorMessage = 'Speech service not allowed. Please try again.';
          break;
        case 'bad-grammar':
          errorMessage = 'Speech recognition failed. Please try again.';
          break;
        case 'language-not-supported':
          errorMessage = 'Language not supported.';
          break;
        default:
          errorMessage = `Speech recognition error: ${event.error}`;
      }

      setError(errorMessage);
      setIsListening(false);
    };

    // Attach event listeners
    recognition.onresult = handleResult;
    recognition.onspeechstart = handleSpeechStart;
    recognition.onspeechend = handleSpeechEnd;
    recognition.onstart = handleStart;
    recognition.onend = handleEnd;
    recognition.onerror = handleError;

    // Cleanup function
    return () => {
      recognition.onresult = null;
      recognition.onspeechstart = null;
      recognition.onspeechend = null;
      recognition.onstart = null;
      recognition.onend = null;
      recognition.onerror = null;
    };
  }, [isInitialized, isListening, clearAllTimeouts]);

  // Start listening function
  const startListening = useCallback(() => {
    if (!isSupported || !recognitionRef.current || !isInitialized) {
      setError('Speech recognition not available');
      return;
    }

    if (isListening) {
      console.log('Already listening');
      return;
    }

    try {
      // Reset state
      setError(null);
      finalTranscriptRef.current = '';
      setTranscript('');
      isManualStopRef.current = false;
      clearAllTimeouts();

      // Start recognition
      console.log('Starting speech recognition...');
      recognitionRef.current.start();

    } catch (startError) {
      console.error('Error starting speech recognition:', startError);
      setError('Failed to start speech recognition. Please try again.');
      setIsListening(false);
    }
  }, [isSupported, isListening, isInitialized]);

  // Stop listening function
  const stopListening = useCallback(() => {
    if (!recognitionRef.current) return;

    console.log('Stopping speech recognition...');
    isManualStopRef.current = true;
    clearAllTimeouts();

    try {
      if (isListening) {
        recognitionRef.current.stop();
      }
    } catch (stopError) {
      console.error('Error stopping speech recognition:', stopError);
    }

    setIsListening(false);
  }, [isListening]);

  // Toggle function
  const toggle = useCallback(() => {
    if (isListening) {
      stopListening();
    } else {
      startListening();
    }
  }, [isListening, startListening, stopListening]);

  // Reset transcript
  const resetTranscript = useCallback(() => {
    finalTranscriptRef.current = '';
    setTranscript('');
  }, []);

  // Clear error
  const clearError = useCallback(() => {
    setError(null);
  }, []);

  return {
    isListening,
    transcript,
    isSupported,
    error,
    isInitialized,
    startListening,
    stopListening,
    toggle,
    resetTranscript,
    clearError
  };
};
