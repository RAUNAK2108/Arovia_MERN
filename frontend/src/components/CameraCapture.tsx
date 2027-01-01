import { useEffect, useRef, useState } from 'react';
import { Camera, RefreshCw, X } from 'lucide-react';

export default function CameraCapture({ onCapture, onClose }: { onCapture: (file: File) => void; onClose: () => void }) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const [error, setError] = useState('');
  const [facingMode, setFacingMode] = useState<'environment' | 'user'>('environment');
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let cancelled = false;
    setError(''); setReady(false);

    async function start() {
      try {
        if (!navigator.mediaDevices?.getUserMedia) {
          throw new Error('Camera access is not supported in this browser.');
        }
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode, width: { ideal: 1920 }, height: { ideal: 1080 } },
          audio: false,
        });
        if (cancelled) { stream.getTracks().forEach(t => t.stop()); return; }
        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play();
        }
        setReady(true);
      } catch (e) {
        // Common on desktops with no camera, or when permission is denied —
        // give a clear reason rather than a silent black box.
        setError(e instanceof Error ? e.message : 'Could not access the camera.');
      }
    }
    start();

    return () => {
      cancelled = true;
      streamRef.current?.getTracks().forEach(t => t.stop());
    };
  }, [facingMode]);

  function capture() {
    const video = videoRef.current;
    if (!video || !ready) return;
    const canvas = document.createElement('canvas');
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    canvas.toBlob(blob => {
      if (!blob) return;
      onCapture(new File([blob], `prescription-${Date.now()}.jpg`, { type: 'image/jpeg' }));
    }, 'image/jpeg', 0.92);
  }

  return (
    <div className="camera-overlay" role="dialog" aria-modal="true" aria-label="Capture prescription photo">
      <div className="camera-panel">
        <div className="camera-head">
          <span>Position the prescription in frame</span>
          <button className="icon-btn" onClick={onClose} aria-label="Close camera"><X /></button>
        </div>
        {error
          ? <div className="camera-error"><p>{error}</p><p className="muted">You can still upload a photo from your gallery instead.</p></div>
          : <video ref={videoRef} playsInline muted className="camera-video" />}
        <div className="camera-actions">
          <button className="secondary-btn" onClick={() => setFacingMode(m => m === 'environment' ? 'user' : 'environment')} disabled={!!error}>
            <RefreshCw size={16} /> Switch camera
          </button>
          <button className="primary-btn wide" onClick={capture} disabled={!ready || !!error}>
            <Camera size={18} /> Capture
          </button>
        </div>
      </div>
    </div>
  );
}
