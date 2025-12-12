import { GoogleGenAI, Modality } from "@google/genai";
import { decodeAudioData } from "./audioUtils";

// Initialize Gemini Client
const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });

// Models
const VISION_MODEL = 'gemini-3-pro-preview';
const TTS_MODEL = 'gemini-2.5-flash-preview-tts';

export const generateVisionAnalysis = async (
  imageBase64: string, 
  prompt: string
): Promise<string> => {
  try {
    const response = await ai.models.generateContent({
      model: VISION_MODEL,
      contents: {
        parts: [
          {
            inlineData: {
              mimeType: 'image/jpeg',
              data: imageBase64
            }
          },
          { text: prompt }
        ]
      }
    });

    return response.text || "I couldn't analyze the image. Please try again.";
  } catch (error) {
    console.error("Gemini Vision Error:", error);
    throw new Error("Failed to analyze image.");
  }
};

export const generateSpeech = async (
  text: string, 
  audioContext: AudioContext
): Promise<AudioBuffer | null> => {
  try {
    // Limit text length for TTS to avoid massive latency on long descriptions
    const truncatedText = text.length > 500 ? text.substring(0, 500) + "..." : text;

    const response = await ai.models.generateContent({
      model: TTS_MODEL,
      contents: { parts: [{ text: truncatedText }] },
      config: {
        responseModalities: [Modality.AUDIO],
        speechConfig: {
          voiceConfig: {
            prebuiltVoiceConfig: { voiceName: 'Kore' }, // 'Kore' is usually a good clear voice
          },
        },
      },
    });

    const base64Audio = response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
    
    if (base64Audio) {
      return await decodeAudioData(base64Audio, audioContext);
    }
    return null;
  } catch (error) {
    console.error("Gemini TTS Error:", error);
    // Non-blocking error - we can fall back to browser TTS in the UI layer if this returns null
    return null; 
  }
};