import React, { useState, useEffect, useRef } from 'react';
import { Button } from './Button';
import { SpeechRecognition, SpeechRecognitionEvent } from '../types';

interface VoiceInputProps {
  onResult: (transcript: string) => void;
  onCancel: () => void;
}

export const VoiceInput: React.FC<VoiceInputProps> = ({ onResult, onCancel }) => {
  const [isListening, setIsListening] = useState(false);
  const [transcript, setTranscript] = useState("Listening...");
  const recognitionRef = useRef<SpeechRecognition | null>(null);

  useEffect(() => {
    // Initialize SpeechRecognition
    const SpeechRecognitionConstructor = window.SpeechRecognition || window.webkitSpeechRecognition;
    
    if (SpeechRecognitionConstructor) {
      const recognition = new SpeechRecognitionConstructor();
      recognition.continuous = false;
      recognition.interimResults = true;
      recognition.lang = 'en-US';

      recognition.onresult = (event: SpeechRecognitionEvent) => {
        let interimTranscript = '';
        for (let i = event.resultIndex; i < event.results.length; ++i) {
          if (event.results[i].isFinal) {
            const finalTranscript = event.results[i][0].transcript;
            setTranscript(finalTranscript);
            // Slight delay to allow user to see text before processing
            setTimeout(() => onResult(finalTranscript), 800);
          } else {
            interimTranscript += event.results[i][0].transcript;
            setTranscript(interimTranscript);
          }
        }
      };

      recognition.onerror = (event: Event) => {
        console.error("Speech recognition error", event);
        setTranscript("Did not hear anything. Try again.");
        setIsListening(false);
      };
      
      recognition.onend = () => {
        setIsListening(false);
      };

      recognitionRef.current = recognition;
      recognition.start();
      setIsListening(true);
    } else {
      setTranscript("Voice input not supported in this browser.");
    }

    return () => {
      if (recognitionRef.current) {
        recognitionRef.current.abort();
      }
    };
  }, [onResult]);

  const handleStop = () => {
    if (recognitionRef.current) {
      recognitionRef.current.stop();
    }
    onCancel();
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/95 flex flex-col items-center justify-center p-6">
      <div className="mb-12 text-center">
        <div className={`w-24 h-24 rounded-full bg-red-600 mx-auto mb-6 flex items-center justify-center ${isListening ? 'animate-pulse' : ''}`}>
          <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor" className="w-12 h-12 text-white">
            <path strokeLinecap="round" strokeLinejoin="round" d="M12 18.75a6 6 0 006-6v-1.5m-6 7.5a6 6 0 01-6-6v-1.5m6 7.5v3.75m-3.75 0h7.5M12 1.5a3 3 0 013 3v1.5a3 3 0 01-6 0v-1.5a3 3 0 013-3z" />
          </svg>
        </div>
        <p className="text-3xl font-bold text-white mb-4">{transcript}</p>
        <p className="text-gray-400">Speak clearly...</p>
      </div>
      
      <Button 
        onClick={handleStop} 
        label="Cancel" 
        variant="secondary"
        className="w-full max-w-sm"
      />
    </div>
  );
};