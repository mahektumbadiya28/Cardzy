import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Camera,
  CheckCircle2,
  FlipHorizontal2,
  RefreshCw,
  Sparkles,
  Upload,
  ArrowRight,
  AlertCircle,
} from 'lucide-react';

interface CameraCaptureProps {
  side: 'front' | 'back';
  frontImage: string | null;
  backImage: string | null;
  onCaptureFront: (dataUrl: string) => void;
  onCaptureBack: (dataUrl: string) => void;
  onRetakeFront: () => void;
  onRetakeBack: () => void;
  onProceedToBack: () => void;
  onExtract: () => void;
  isExtracting: boolean;
}

function fileToResizedDataUrl(file: File, maxDim = 1600): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
        const canvas = document.createElement('canvas');
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);
        const ctx = canvas.getContext('2d');
        if (!ctx) return reject(new Error('Canvas unavailable'));
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL('image/jpeg', 0.9));
      };
      img.onerror = () => reject(new Error('Invalid image file'));
      img.src = String(reader.result);
    };
    reader.onerror = () => reject(new Error('Failed to read file'));
    reader.readAsDataURL(file);
  });
}

export const CameraCapture: React.FC<CameraCaptureProps> = ({
  side,
  frontImage,
  backImage,
  onCaptureFront,
  onCaptureBack,
  onRetakeFront,
  onRetakeBack,
  onProceedToBack,
  onExtract,
  isExtracting,
}) => {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [facingMode, setFacingMode] = useState<'environment' | 'user'>('environment');
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [cameraReady, setCameraReady] = useState(false);

  const activeImage = side === 'front' ? frontImage : backImage;

  const stopCamera = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    setCameraReady(false);
  }, []);

  const startCamera = useCallback(async () => {
    stopCamera();
    setCameraError(null);

    if (!navigator.mediaDevices?.getUserMedia) {
      setCameraError('Camera API is unavailable in this browser. Please use the upload button below.');
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: { ideal: facingMode },
          width: { ideal: 1920 },
          height: { ideal: 1080 },
        },
        audio: false,
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }
      setCameraReady(true);
    } catch {
      setCameraError(
        'Could not access camera. Grant camera permission or use the Upload Image fallback.'
      );
    }
  }, [facingMode, stopCamera]);

  useEffect(() => {
    if (!activeImage) {
      startCamera();
    } else {
      stopCamera();
    }
    return () => stopCamera();
  }, [activeImage, startCamera, stopCamera]);

  const handleCapture = () => {
    const video = videoRef.current;
    if (!video || !video.videoWidth) return;

    const canvas = document.createElement('canvas');
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    const dataUrl = canvas.toDataURL('image/jpeg', 0.92);

    if (side === 'front') {
      onCaptureFront(dataUrl);
    } else {
      onCaptureBack(dataUrl);
    }
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const dataUrl = await fileToResizedDataUrl(file);
      if (side === 'front') {
        onCaptureFront(dataUrl);
      } else {
        onCaptureBack(dataUrl);
      }
    } catch {
      setCameraError('Could not load the selected image file.');
    }
  };

  return (
    <div className="space-y-5">
      {/* Main Camera / Preview Stage */}
      <div className="relative overflow-hidden rounded-2xl border border-slate-800 bg-slate-950 shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-800/80 bg-slate-900/70 px-4 py-3">
          <div className="flex items-center gap-2.5">
            <span className="inline-flex h-2.5 w-2.5 rounded-full bg-indigo-400 animate-pulse" />
            <h2 className="text-sm sm:text-base font-semibold text-white">
              {side === 'front' ? 'Front Side of Card' : 'Back Side of Card'}
            </h2>
          </div>
          {!activeImage && (
            <button
              type="button"
              onClick={() => setFacingMode((m) => (m === 'environment' ? 'user' : 'environment'))}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800/80 px-2.5 py-1.5 text-xs font-medium text-slate-200 hover:bg-slate-700 transition"
              title="Switch Camera"
            >
              <FlipHorizontal2 className="h-3.5 w-3.5" />
              Flip
            </button>
          )}
        </div>

        <div className="relative aspect-[4/3] sm:aspect-[16/10] w-full bg-black flex items-center justify-center overflow-hidden">
          {activeImage ? (
            <img
              src={activeImage}
              alt={`${side} card preview`}
              className="h-full w-full object-contain bg-slate-950"
            />
          ) : (
            <>
              <video
                ref={videoRef}
                playsInline
                muted
                autoPlay
                className="h-full w-full object-cover"
              />
              {/* Card-shaped overlay guide */}
              {cameraReady && (
                <div className="pointer-events-none absolute inset-0 flex items-center justify-center p-6 sm:p-10">
                  <div className="relative w-full max-w-md aspect-[1.586/1] rounded-xl border-2 border-dashed border-indigo-400/80 shadow-[0_0_0_9999px_rgba(9,13,22,0.55)]">
                    <span className="absolute -top-1 -left-1 h-5 w-5 border-t-4 border-l-4 border-indigo-400 rounded-tl-md" />
                    <span className="absolute -top-1 -right-1 h-5 w-5 border-t-4 border-r-4 border-indigo-400 rounded-tr-md" />
                    <span className="absolute -bottom-1 -left-1 h-5 w-5 border-b-4 border-l-4 border-indigo-400 rounded-bl-md" />
                    <span className="absolute -bottom-1 -right-1 h-5 w-5 border-b-4 border-r-4 border-indigo-400 rounded-br-md" />
                    <div className="absolute inset-x-0 bottom-2 text-center">
                      <span className="rounded-full bg-slate-950/80 px-3 py-1 text-[11px] font-medium text-indigo-200 border border-indigo-500/30">
                        Align {side} of card inside frame
                      </span>
                    </div>
                  </div>
                </div>
              )}

              {cameraError && (
                <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-slate-950/90 p-6 text-center">
                  <AlertCircle className="h-10 w-10 text-amber-400" />
                  <p className="max-w-sm text-sm text-slate-300">{cameraError}</p>
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-500 transition"
                  >
                    <Upload className="h-4 w-4" />
                    Upload {side === 'front' ? 'Front' : 'Back'} Image
                  </button>
                </div>
              )}
            </>
          )}
        </div>

        {/* Action Controls */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-800/80 bg-slate-900/70 p-4">
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            capture="environment"
            onChange={handleFileChange}
            className="hidden"
          />

          {!activeImage ? (
            <>
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center gap-2 rounded-xl border border-slate-700 bg-slate-800/80 px-4 py-2.5 text-sm font-medium text-slate-200 hover:bg-slate-700 transition"
              >
                <Upload className="h-4 w-4" />
                Upload File
              </button>

              <button
                type="button"
                onClick={handleCapture}
                disabled={!cameraReady}
                className="inline-flex flex-1 sm:flex-none items-center justify-center gap-2 rounded-xl bg-indigo-600 px-6 py-2.5 text-sm font-semibold text-white shadow-lg shadow-indigo-600/25 hover:bg-indigo-500 disabled:opacity-40 disabled:cursor-not-allowed transition"
              >
                <Camera className="h-4 w-4" />
                Capture {side === 'front' ? 'Front' : 'Back'}
              </button>
            </>
          ) : (
            <>
              <button
                type="button"
                onClick={side === 'front' ? onRetakeFront : onRetakeBack}
                disabled={isExtracting}
                className="inline-flex items-center gap-2 rounded-xl border border-slate-700 bg-slate-800 px-4 py-2.5 text-sm font-medium text-slate-200 hover:bg-slate-700 disabled:opacity-50 transition"
              >
                <RefreshCw className="h-4 w-4" />
                Retake {side === 'front' ? 'Front' : 'Back'}
              </button>

              {side === 'front' ? (
                <button
                  type="button"
                  onClick={onProceedToBack}
                  className="inline-flex flex-1 sm:flex-none items-center justify-center gap-2 rounded-xl bg-indigo-600 px-6 py-2.5 text-sm font-semibold text-white shadow-lg shadow-indigo-600/25 hover:bg-indigo-500 transition"
                >
                  Next: Scan Back Side
                  <ArrowRight className="h-4 w-4" />
                </button>
              ) : (
                <button
                  type="button"
                  onClick={onExtract}
                  disabled={isExtracting}
                  className="inline-flex flex-1 sm:flex-none items-center justify-center gap-2 rounded-xl bg-emerald-600 px-6 py-2.5 text-sm font-semibold text-white shadow-lg shadow-emerald-600/25 hover:bg-emerald-500 disabled:opacity-60 transition"
                >
                  {isExtracting ? (
                    <>
                      <RefreshCw className="h-4 w-4 animate-spin" />
                      Scanning Card with AI...
                    </>
                  ) : (
                    <>
                      <Sparkles className="h-4 w-4" />
                      Extract Details
                    </>
                  )}
                </button>
              )}
            </>
          )}
        </div>
      </div>

      {/* Captured Thumbnails Strip */}
      <div className="grid grid-cols-2 gap-3 sm:gap-4">
        <div
          className={`rounded-xl border p-3 transition ${
            frontImage
              ? 'border-emerald-500/40 bg-emerald-500/5'
              : 'border-slate-800 bg-slate-900/40'
          }`}
        >
          <div className="mb-2 flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">
              1. Front Side
            </span>
            {frontImage && (
              <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-400">
                <CheckCircle2 className="h-3.5 w-3.5" /> Ready
              </span>
            )}
          </div>
          {frontImage ? (
            <div className="relative aspect-[1.586/1] overflow-hidden rounded-lg border border-slate-700/70 bg-slate-950">
              <img src={frontImage} alt="Front thumbnail" className="h-full w-full object-cover" />
            </div>
          ) : (
            <div className="flex aspect-[1.586/1] items-center justify-center rounded-lg border border-dashed border-slate-800 text-xs text-slate-500">
              Not captured yet
            </div>
          )}
        </div>

        <div
          className={`rounded-xl border p-3 transition ${
            backImage
              ? 'border-emerald-500/40 bg-emerald-500/5'
              : 'border-slate-800 bg-slate-900/40'
          }`}
        >
          <div className="mb-2 flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">
              2. Back Side
            </span>
            {backImage && (
              <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-400">
                <CheckCircle2 className="h-3.5 w-3.5" /> Ready
              </span>
            )}
          </div>
          {backImage ? (
            <div className="relative aspect-[1.586/1] overflow-hidden rounded-lg border border-slate-700/70 bg-slate-950">
              <img src={backImage} alt="Back thumbnail" className="h-full w-full object-cover" />
            </div>
          ) : (
            <div className="flex aspect-[1.586/1] flex-col items-center justify-center gap-1.5 rounded-lg border border-dashed border-slate-800 p-2 text-center text-xs text-slate-500">
              <span>Not captured yet</span>
              {side === 'back' && frontImage && (
                <button
                  type="button"
                  onClick={onExtract}
                  disabled={isExtracting}
                  className="text-indigo-400 hover:text-indigo-300 underline underline-offset-2 text-[11px]"
                >
                  Skip back &amp; scan front only
                </button>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
