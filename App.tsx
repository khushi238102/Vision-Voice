import React, { useState, useEffect, useCallback, useRef } from 'react';
import { Camera } from './components/Camera';
import { VoiceInput } from './components/VoiceInput';
import { Button } from './components/Button';
import { generateVisionAnalysis, generateSpeech } from './services/geminiService';
import { playAudioBuffer } from './services/audioUtils';
import { AppMode, VisionTask } from './types';

// Icons
const EyeIcon = () => <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor" className="w-8 h-8"><path d="M12 15a3 3 0 100-6 3 3 0 000 6z" /><path fillRule="evenodd" d="M1.323 11.447C2.811 6.976 7.028 3.75 12.001 3.75c4.97 0 9.185 3.223 10.675 7.69.12.362.12.752 0 1.113-1.487 4.471-5.705 7.697-10.677 7.697-4.97 0-9.186-3.223-10.675-7.69a1.762 1.762 0 010-1.113zM17.25 12a5.25 5.25 0 11-10.5 0 5.25 5.25 0 0110.5 0z" clipRule="evenodd" /></svg>;
const TextIcon = () => <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor" className="w-8 h-8"><path fillRule="evenodd" d="M5.625 1.5H9a3.75 3.75 0 013.75 3.75v1.875c0 1.036.84 1.875 1.875 1.875H16.5a3.75 3.75 0 013.75 3.75v7.875c0 1.035-.84 1.875-1.875 1.875H5.625a1.875 1.875 0 01-1.875-1.875V3.375c0-1.036.84-1.875 1.875-1.875zM12.75 12a.75.75 0 00-1.5 0v2.25H9a.75.75 0 000 1.5h2.25V18a.75.75 0 001.5 0v-2.25H15a.75.75 0 000-1.5h-2.25V12z" clipRule="evenodd" /><path d="M14.25 5.25a5.23 5.23 0 00-1.279-3.434 9.768 9.768 0 016.963 6.963A5.23 5.23 0 0016.5 7.5h-1.875a.375.375 0 01-.375-.375V5.25z" /></svg>;
const WarningIcon = () => <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor" className="w-8 h-8"><path fillRule="evenodd" d="M9.401 3.003c1.155-2 4.043-2 5.197 0l7.355 12.748c1.154 2-.29 4.5-2.599 4.5H4.645c-2.309 0-3.752-2.5-2.598-4.5L9.4 3.003zM12 8.25a.75.75 0 01.75.75v3.75a.75.75 0 01-1.5 0V9a.75.75 0 01.75-.75zm0 8.25a.75.75 0 100-1.5.75.75 0 000 1.5z" clipRule="evenodd" /></svg>;
const MicIcon = () => <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor" className="w-8 h-8"><path d="M8.25 4.5a3.75 3.75 0 117.5 0v8.25a3.75 3.75 0 11-7.5 0V4.5z" /><path d="M6 10.5a.75.75 0 01.75.75v1.5a5.25 5.25 0 1010.5 0v-1.5a.75.75 0 011.5 0v1.5a6.751 6.751 0 01-6 6.709v2.291h3a.75.75 0 010 1.5h-7.5a.75.75 0 010-1.5h3v-2.291a6.751 6.751 0 01-6-6.709v-1.5A.75.75 0 016 10.5z" /></svg>;

const App: React.FC = () => {
  const [mode, setMode] = useState<AppMode>(AppMode.IDLE);
  const [activeTask, setActiveTask] = useState<VisionTask>(VisionTask.SCENE);
  const [resultText, setResultText] = useState<string>("");
  const [customPrompt, setCustomPrompt] = useState<string>("");
  const [isSpeaking, setIsSpeaking] = useState(false);
  
  const audioContextRef = useRef<AudioContext | null>(null);

  useEffect(() => {
    // Initialize AudioContext on mount (or first user interaction technically required by some browsers, handled in startTask)
    if (!audioContextRef.current) {
      audioContextRef.current = new (window.AudioContext || window.webkitAudioContext)({sampleRate: 24000});
    }
  }, []);

  const speakResult = useCallback(async (text: string) => {
    if (!audioContextRef.current) return;
    setIsSpeaking(true);
    
    // Try Gemini TTS first
    try {
      const buffer = await generateSpeech(text, audioContextRef.current);
      if (buffer) {
        const source = playAudioBuffer(audioContextRef.current, buffer);
        source.onended = () => setIsSpeaking(false);
        return;
      }
    } catch (e) {
      console.warn("Gemini TTS failed, falling back to browser TTS", e);
    }

    // Fallback to Browser SpeechSynthesis
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.onend = () => setIsSpeaking(false);
    window.speechSynthesis.speak(utterance);
  }, []);

  const announce = useCallback((text: string) => {
    // Simple announcer for UI state changes
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    window.speechSynthesis.speak(utterance);
  }, []);

  const startTask = (task: VisionTask) => {
    setActiveTask(task);
    
    // Resume audio context if suspended
    if (audioContextRef.current?.state === 'suspended') {
      audioContextRef.current.resume();
    }

    if (task === VisionTask.CUSTOM) {
      setMode(AppMode.CAMERA); // We will intercept this flow to show VoiceInput first
    } else {
      announce(`Starting ${task}. Camera active.`);
      setMode(AppMode.CAMERA);
    }
  };

  const handleCapture = async (imageBase64: string) => {
    setMode(AppMode.PROCESSING);
    announce("Processing image. Please wait.");

    let prompt = "";
    switch (activeTask) {
      case VisionTask.OCR:
        prompt = "Read all visible text in this image clearly and reading order. If there is no text, say 'No text found'.";
        break;
      case VisionTask.OBJECT:
        prompt = "Identify the main object in the center of the frame and describe its appearance briefly.";
        break;
      case VisionTask.SCENE:
        prompt = "Describe this scene in detail for a visually impaired person. Mention layout, lighting, and key elements.";
        break;
      case VisionTask.SAFETY:
        prompt = "Analyze this image for potential hazards, obstacles, or safety issues for a blind person. Be concise and warning-focused.";
        break;
      case VisionTask.CUSTOM:
        prompt = customPrompt || "Describe this image.";
        break;
    }

    try {
      const text = await generateVisionAnalysis(imageBase64, prompt);
      setResultText(text);
      setMode(AppMode.RESULT);
      speakResult(text);
    } catch (error) {
      setResultText("An error occurred. Please try again.");
      setMode(AppMode.RESULT);
      speakResult("An error occurred. Please try again.");
    }
  };

  const handleVoiceResult = (transcript: string) => {
    setCustomPrompt(transcript);
    // After getting voice, go to camera to take picture
    announce(`I heard: ${transcript}. Now taking picture.`);
    // We are technically already in 'CAMERA' flow logic, but we need to show camera UI now.
    // The View logic below handles this switch.
  };

  const reset = () => {
    window.speechSynthesis.cancel();
    setMode(AppMode.IDLE);
    setResultText("");
    setCustomPrompt("");
    announce("Ready.");
  };

  // ---------------- RENDER HELPERS ----------------

  if (mode === AppMode.CAMERA) {
    if (activeTask === VisionTask.CUSTOM && !customPrompt) {
      return (
        <VoiceInput 
          onResult={handleVoiceResult} 
          onCancel={reset} 
        />
      );
    }
    return (
      <Camera 
        onCapture={handleCapture} 
        onClose={reset}
        instructions={activeTask === VisionTask.CUSTOM ? customPrompt : activeTask} 
      />
    );
  }

  if (mode === AppMode.PROCESSING) {
    return (
      <div className="flex flex-col items-center justify-center min-h-screen bg-vision-black text-vision-yellow p-8">
        <div className="w-16 h-16 border-4 border-vision-yellow border-t-transparent rounded-full animate-spin mb-8"></div>
        <h2 className="text-3xl font-bold text-center">Processing...</h2>
      </div>
    );
  }

  if (mode === AppMode.RESULT) {
    return (
      <div className="flex flex-col min-h-screen bg-vision-black text-vision-white p-6">
        <div className="flex-1 flex flex-col items-center justify-center text-center">
          <div className="mb-8 p-6 border-2 border-gray-700 rounded-xl bg-gray-900 w-full">
             <h2 className="text-xl text-gray-400 mb-4 uppercase tracking-wider font-bold">{activeTask === VisionTask.CUSTOM ? 'Answer' : activeTask}</h2>
             <p className="text-2xl md:text-4xl font-bold leading-relaxed text-vision-yellow">
               {resultText}
             </p>
          </div>
          
          <div className="flex gap-4 w-full max-w-md flex-col">
            <Button 
              onClick={() => speakResult(resultText)} 
              label={isSpeaking ? "Speaking..." : "Replay Audio"} 
              variant="primary"
              fullWidth
              disabled={isSpeaking}
            />
            <Button 
              onClick={reset} 
              label="Start Over" 
              variant="secondary"
              fullWidth
            />
          </div>
        </div>
      </div>
    );
  }

  // IDLE / DASHBOARD
  return (
    <div className="min-h-screen bg-vision-black text-vision-white flex flex-col p-4 md:p-6 max-w-2xl mx-auto">
      <header className="py-6 mb-4">
        <h1 className="text-4xl md:text-5xl font-extrabold text-vision-yellow tracking-tight mb-2">Vision Voice</h1>
        <p className="text-lg text-gray-400">AI Accessibility Assistant</p>
      </header>

      <main className="flex-1 grid grid-cols-1 gap-4">
        <Button 
          onClick={() => startTask(VisionTask.OCR)} 
          label="Read Text" 
          icon={<TextIcon />}
          className="h-24 md:h-32 text-xl"
        />
        
        <Button 
          onClick={() => startTask(VisionTask.SCENE)} 
          label="Describe Scene" 
          icon={<EyeIcon />}
          className="h-24 md:h-32 text-xl"
        />
        
        <Button 
          onClick={() => startTask(VisionTask.SAFETY)} 
          label="Safety Check" 
          icon={<WarningIcon />}
          variant="danger" // Red for safety
          className="h-24 md:h-32 text-xl bg-red-800 hover:bg-red-700"
        />

        <div className="mt-4 pt-4 border-t border-gray-800">
           <Button 
            onClick={() => startTask(VisionTask.CUSTOM)} 
            label="Ask Question" 
            icon={<MicIcon />}
            variant="secondary"
            className="h-24 md:h-32 text-xl border-vision-blue text-vision-blue hover:bg-blue-900/20"
          />
          <p className="text-center text-gray-500 mt-3 text-sm">
            Tap 'Ask Question' to speak a custom query for the camera.
          </p>
        </div>
      </main>

      <footer className="mt-8 py-4 text-center text-gray-600 text-sm">
        Powered by Gemini 3 Pro
      </footer>
    </div>
  );
};

export default App;