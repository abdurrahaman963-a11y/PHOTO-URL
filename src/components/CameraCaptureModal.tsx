import React, { useState, useRef, useEffect } from 'react';
import { 
  Camera, 
  RefreshCw, 
  Check, 
  X, 
  FlipHorizontal, 
  Sparkles, 
  AlertTriangle,
  Zap,
  Image as ImageIcon,
  Crop,
  ShieldAlert
} from 'lucide-react';
import { Student } from '../types';
import { processAndCompressImage, formatBytes } from '../services/imageProcessor';

interface CameraCaptureModalProps {
  student: Student;
  isOpen: boolean;
  onClose: () => void;
  onPhotoCaptured: (blob: Blob, dataUrl: string, stats: { originalSize: number; compressedSize: number }) => void;
}

export const CameraCaptureModal: React.FC<CameraCaptureModalProps> = ({
  student,
  isOpen,
  onClose,
  onPhotoCaptured,
}) => {
  const [streamActive, setStreamActive] = useState<boolean>(false);
  const [cameraFacing, setCameraFacing] = useState<'environment' | 'user'>('environment');
  const [capturedPreview, setCapturedPreview] = useState<string | null>(null);
  const [rawCapturedBlob, setRawCapturedBlob] = useState<Blob | null>(null);
  const [compressedResult, setCompressedResult] = useState<{
    dataUrl: string;
    blob: Blob;
    originalSize: number;
    compressedSize: number;
  } | null>(null);
  const [isProcessing, setIsProcessing] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [flashEffect, setFlashEffect] = useState<boolean>(false);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const nativeFileInputRef = useRef<HTMLInputElement | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);

  // Initialize camera stream when modal opens
  useEffect(() => {
    if (isOpen && !capturedPreview) {
      startCamera(cameraFacing);
    } else {
      stopCamera();
    }

    return () => {
      stopCamera();
    };
  }, [isOpen, cameraFacing, capturedPreview]);

  const startCamera = async (facingMode: 'environment' | 'user') => {
    stopCamera();
    setErrorMsg(null);

    try {
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        throw new Error('Camera API is not supported in this browser. Please use Direct Native Camera.');
      }

      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: { ideal: facingMode },
          width: { ideal: 1920 },
          height: { ideal: 1080 },
        },
        audio: false,
      });

      mediaStreamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }
      setStreamActive(true);
    } catch (err: any) {
      console.warn('Live camera stream error:', err);
      setStreamActive(false);
      setErrorMsg(
        err.name === 'NotAllowedError'
          ? 'Camera permission was denied. Please allow camera access in browser settings or use the Direct Native Camera button below.'
          : 'Unable to start in-app viewfinder. Please tap "Use Native Mobile Camera" below.'
      );
    }
  };

  const stopCamera = () => {
    if (mediaStreamRef.current) {
      mediaStreamRef.current.getTracks().forEach((track) => track.stop());
      mediaStreamRef.current = null;
    }
    setStreamActive(false);
  };

  const handleFlipCamera = () => {
    setCameraFacing((prev) => (prev === 'environment' ? 'user' : 'environment'));
  };

  // Capture snapshot from live video stream
  const handleSnapLiveVideo = async () => {
    if (!videoRef.current) return;

    // Trigger visual flash animation
    setFlashEffect(true);
    setTimeout(() => setFlashEffect(false), 200);

    const video = videoRef.current;
    const canvas = document.createElement('canvas');
    canvas.width = video.videoWidth || 1280;
    canvas.height = video.videoHeight || 720;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // If front camera, mirror horizontally for natural feel
    if (cameraFacing === 'user') {
      ctx.translate(canvas.width, 0);
      ctx.scale(-1, 1);
    }

    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);

    canvas.toBlob(async (blob) => {
      if (blob) {
        setRawCapturedBlob(blob);
        stopCamera();
        await optimizePhoto(blob);
      }
    }, 'image/jpeg', 0.95);
  };

  // Handle native mobile file input capture (<input type="file" accept="image/*" capture="environment">)
  const handleNativeFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setRawCapturedBlob(file);
    stopCamera();
    await optimizePhoto(file);
    e.target.value = ''; // reset
  };

  const optimizePhoto = async (source: Blob | File) => {
    setIsProcessing(true);
    setErrorMsg(null);
    try {
      const result = await processAndCompressImage(source, {
        maxWidth: 1080,
        maxHeight: 1440,
        quality: 0.82,
        forcePortraitAspect: false,
      });

      setCompressedResult(result);
      setCapturedPreview(result.dataUrl);
    } catch (err: any) {
      setErrorMsg('Failed to process and compress photo: ' + err.message);
    } finally {
      setIsProcessing(false);
    }
  };

  const handleRetake = () => {
    setCapturedPreview(null);
    setCompressedResult(null);
    setRawCapturedBlob(null);
    startCamera(cameraFacing);
  };

  const handleConfirm = () => {
    if (!compressedResult) return;
    onPhotoCaptured(compressedResult.blob, compressedResult.dataUrl, {
      originalSize: compressedResult.originalSize,
      compressedSize: compressedResult.compressedSize,
    });
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/90 backdrop-blur-md">
      <div 
        id="camera-capture-modal"
        className="w-full max-w-lg bg-slate-900 border border-slate-800 rounded-3xl overflow-hidden shadow-2xl flex flex-col max-h-[92vh]"
      >
        {/* Header */}
        <div className="px-5 py-3.5 bg-slate-950 border-b border-slate-800 flex items-center justify-between">
          <div>
            <div className="flex items-center gap-2">
              <span className="text-xs font-bold px-2 py-0.5 rounded bg-blue-500/20 text-blue-300 font-mono">
                {student.class}
              </span>
              <span className="text-xs font-bold px-2 py-0.5 rounded bg-slate-800 text-slate-300 font-mono">
                Roll: {student.roll}
              </span>
            </div>
            <h3 className="text-sm font-bold text-white mt-1 truncate max-w-[260px] sm:max-w-xs">
              {student.name}
            </h3>
          </div>

          <button
            id="btn-close-camera-modal"
            type="button"
            onClick={onClose}
            className="p-2 rounded-full text-slate-400 hover:text-white hover:bg-slate-800 transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Viewfinder / Preview Body */}
        <div className="relative flex-1 bg-black flex items-center justify-center overflow-hidden min-h-[360px] sm:min-h-[420px]">
          {/* Flash Effect */}
          {flashEffect && (
            <div className="absolute inset-0 z-40 bg-white animate-out fade-out duration-200 pointer-events-none" />
          )}

          {capturedPreview ? (
            /* Preview Stage */
            <div className="relative w-full h-full flex flex-col items-center justify-center p-4">
              <div className="relative max-h-[380px] max-w-full rounded-2xl overflow-hidden shadow-2xl border-2 border-blue-500/50 bg-slate-950">
                <img
                  src={capturedPreview}
                  alt="Captured student portrait"
                  className="object-contain max-h-[360px] w-auto mx-auto"
                />
              </div>

              {/* Compression stats pill */}
              {compressedResult && (
                <div className="mt-3 flex items-center gap-2 text-xs bg-slate-900/90 text-slate-200 px-3 py-1.5 rounded-full border border-slate-700 backdrop-blur-sm">
                  <Sparkles className="w-3.5 h-3.5 text-blue-400" />
                  <span>
                    Optimized: <strong className="text-emerald-400">{formatBytes(compressedResult.compressedSize)}</strong>
                  </span>
                  <span className="text-slate-500">|</span>
                  <span className="text-slate-400">
                    Saved {Math.max(0, Math.round((1 - compressedResult.compressedSize / compressedResult.originalSize) * 100))}%
                  </span>
                </div>
              )}
            </div>
          ) : streamActive ? (
            /* Live Camera Stream */
            <div className="relative w-full h-full flex items-center justify-center">
              <video
                ref={videoRef}
                autoPlay
                playsInline
                muted
                className="w-full h-full object-cover"
              />

              {/* Portrait Oval Alignment Overlay */}
              <div className="absolute inset-0 pointer-events-none flex items-center justify-center">
                <div className="w-64 h-80 sm:w-72 sm:h-96 border-2 border-dashed border-white/60 rounded-[50%] shadow-[0_0_0_9999px_rgba(0,0,0,0.35)] flex flex-col items-center justify-start pt-6">
                  <span className="text-[11px] font-semibold text-white/90 bg-black/60 px-2.5 py-0.5 rounded-full backdrop-blur-sm">
                    Position Face in Oval
                  </span>
                </div>
              </div>

              {/* Live camera controls */}
              <div className="absolute top-4 right-4 flex items-center gap-2 z-20">
                <button
                  type="button"
                  id="btn-flip-camera"
                  onClick={handleFlipCamera}
                  title="Switch Front/Rear Camera"
                  className="p-2.5 rounded-full bg-black/60 hover:bg-black/80 text-white border border-white/20 backdrop-blur-sm transition active:scale-95"
                >
                  <FlipHorizontal className="w-5 h-5" />
                </button>
              </div>
            </div>
          ) : (
            /* Camera Permission / Error Fallback */
            <div className="p-6 text-center max-w-sm">
              <div className="w-14 h-14 rounded-2xl bg-amber-500/20 text-amber-400 flex items-center justify-center mx-auto mb-3 border border-amber-500/30">
                <Camera className="w-7 h-7" />
              </div>
              <h4 className="text-base font-bold text-white mb-1">
                Direct Mobile Camera Ready
              </h4>
              <p className="text-xs text-slate-400 mb-5 leading-relaxed">
                {errorMsg || 'Tap below to launch your phone camera directly.'}
              </p>

              {/* Direct Native Camera Trigger Button */}
              <button
                type="button"
                id="btn-launch-native-camera"
                onClick={() => nativeFileInputRef.current?.click()}
                className="w-full py-3.5 px-4 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-bold text-sm shadow-lg shadow-blue-500/25 flex items-center justify-center gap-2 transition active:scale-98"
              >
                <Camera className="w-5 h-5" />
                <span>Open Phone Camera</span>
              </button>
            </div>
          )}

          {/* Hidden Direct Native Camera input */}
          <input
            ref={nativeFileInputRef}
            id="native-camera-file-input"
            type="file"
            accept="image/*"
            capture="environment"
            onChange={handleNativeFileChange}
            className="hidden"
          />
        </div>

        {/* Action Controls Footer */}
        <div className="p-4 bg-slate-950 border-t border-slate-800">
          {capturedPreview ? (
            /* Review Actions */
            <div className="flex items-center gap-3">
              <button
                id="btn-retake-photo"
                type="button"
                onClick={handleRetake}
                className="flex-1 py-3 px-4 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 font-semibold text-sm border border-slate-700 transition flex items-center justify-center gap-2"
              >
                <RefreshCw className="w-4 h-4" />
                <span>Retake</span>
              </button>

              <button
                id="btn-confirm-upload"
                type="button"
                onClick={handleConfirm}
                disabled={isProcessing}
                className="flex-1 py-3 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-sm shadow-lg shadow-emerald-500/25 transition flex items-center justify-center gap-2"
              >
                <Check className="w-4 h-4" />
                <span>Save to Drive & Sheet</span>
              </button>
            </div>
          ) : streamActive ? (
            /* Live Camera Shutter */
            <div className="flex items-center justify-between px-4">
              {/* Fallback Native camera icon */}
              <button
                type="button"
                id="btn-switch-native-capture"
                onClick={() => nativeFileInputRef.current?.click()}
                title="Use System Native Camera"
                className="p-3 rounded-full bg-slate-800 hover:bg-slate-700 text-slate-300 border border-slate-700 transition"
              >
                <ImageIcon className="w-5 h-5" />
              </button>

              {/* Big Shutter Button */}
              <button
                id="btn-shutter-snap"
                type="button"
                onClick={handleSnapLiveVideo}
                className="w-16 h-16 rounded-full bg-white p-1 shadow-xl shadow-white/20 active:scale-95 transition flex items-center justify-center"
              >
                <div className="w-full h-full rounded-full border-2 border-slate-900 bg-white flex items-center justify-center">
                  <div className="w-11 h-11 rounded-full bg-blue-600" />
                </div>
              </button>

              {/* Close button */}
              <button
                type="button"
                onClick={onClose}
                className="p-3 rounded-full bg-slate-800 hover:bg-slate-700 text-slate-300 border border-slate-700 transition"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
          ) : (
            <div className="text-center">
              <button
                type="button"
                onClick={() => startCamera('environment')}
                className="text-xs text-blue-400 hover:underline inline-flex items-center gap-1"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                Try opening In-App Viewfinder again
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
