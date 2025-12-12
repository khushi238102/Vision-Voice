import React, { useRef, useEffect, useCallback } from 'react';
import { Button } from './Button';

interface CameraProps {
  onCapture: (imageData: string) => void;
  onClose: () => void;
  instructions: string;
}

export const Camera: React.FC<CameraProps> = ({ onCapture, onClose, instructions }) => {
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const startCamera = useCallback(async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ 
        video: { 
          facingMode: { ideal: "environment" }, // Prefer back camera
          width: { ideal: 1280 },
          height: { ideal: 720 }
        } 
      });
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        streamRef.current = stream;
      }
    } catch (err) {
      console.error("Camera access denied:", err);
      alert("Unable to access camera. Please check permissions.");
      onClose();
    }
  }, [onClose]);

  useEffect(() => {
    startCamera();
    return () => {
      if (streamRef.current) {
        streamRef.current.getTracks().forEach(track => track.stop());
      }
    };
  }, [startCamera]);

  const handleCapture = () => {
    if (videoRef.current && canvasRef.current) {
      const video = videoRef.current;
      const canvas = canvasRef.current;
      
      canvas.width = video.videoWidth;
      canvas.height = video.videoHeight;
      
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
        // Get JPEG base64 string
        const dataUrl = canvas.toDataURL('image/jpeg', 0.8);
        // Remove prefix to get raw base64
        const base64 = dataUrl.split(',')[1];
        onCapture(base64);
      }
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black flex flex-col">
      <div className="relative flex-1 bg-gray-900 overflow-hidden">
        <video 
          ref={videoRef}
          autoPlay 
          playsInline
          muted
          className="absolute inset-0 w-full h-full object-cover"
        />
        <canvas ref={canvasRef} className="hidden" />
        
        {/* Overlay instructions for high visibility */}
        <div className="absolute top-0 left-0 right-0 p-6 bg-gradient-to-b from-black/80 to-transparent">
          <p className="text-vision-yellow text-2xl font-bold text-center drop-shadow-md">
            {instructions}
          </p>
        </div>
      </div>

      <div className="p-6 pb-8 bg-black flex flex-col gap-4">
        <Button 
          onClick={handleCapture} 
          label="Capture Image" 
          fullWidth 
          variant="primary"
          style={{ minHeight: '80px', fontSize: '1.5rem' }}
        />
        <Button 
          onClick={onClose} 
          label="Cancel" 
          fullWidth 
          variant="secondary"
        />
      </div>
    </div>
  );
};