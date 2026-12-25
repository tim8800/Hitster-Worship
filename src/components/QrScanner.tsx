import { useEffect, useRef, useState } from 'react';
import jsQR from 'jsqr';
import { CameraOff, X } from 'lucide-react';

interface QrScannerProps {
  onScan: (rawText: string) => void;
  onClose: () => void;
}

export function QrScanner({ onScan, onClose }: QrScannerProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [status, setStatus] = useState<string>('Kamera wird gestartet …');

  useEffect(() => {
    let stream: MediaStream | null = null;
    let timer: number | null = null;
    let stopped = false;

    async function start() {
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        setError(
          'Kamera-Zugriff ist in diesem Browser nicht verfügbar. Tipp: Für QR-Scanning auf dem Handy muss die Website über HTTPS (oder localhost) laufen.'
        );
        return;
      }

      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: {
            facingMode: { ideal: 'environment' },
            width: { ideal: 1280 },
            height: { ideal: 720 },
          },
          audio: false,
        });

        if (stopped) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }

        const video = videoRef.current;
        if (!video) return;
        video.srcObject = stream;
        await video.play();
        setStatus('Halte den QR-Code einer Karte in den Rahmen');

        const canvas = canvasRef.current || document.createElement('canvas');
        canvasRef.current = canvas;
        const ctx = canvas.getContext('2d', { willReadFrequently: true });

        timer = window.setInterval(() => {
          if (stopped || !video || !ctx || video.readyState < 2) return;
          const vw = video.videoWidth;
          const vh = video.videoHeight;
          if (!vw || !vh) return;

          const scale = Math.min(1, 640 / vw);
          const cw = Math.floor(vw * scale);
          const ch = Math.floor(vh * scale);
          canvas.width = cw;
          canvas.height = ch;
          ctx.drawImage(video, 0, 0, cw, ch);

          const img = ctx.getImageData(0, 0, cw, ch);
          const code = jsQR(img.data, cw, ch, { inversionAttempts: 'attemptBoth' });
          if (code && code.data) {
            const val = code.data.trim();
            if (val) {
              stopped = true;
              if (timer) clearInterval(timer);
              stream?.getTracks().forEach((t) => t.stop());
              onScan(val);
            }
          }
        }, 120);
      } catch (err) {
        const msg = err instanceof Error ? err.message : '';
        if (/Permission|NotAllowed/i.test(msg)) {
          setError('Kamerazugriff wurde verweigert. Erlaube die Kamera in den Browser-Einstellungen oder gib die Kartennummer manuell ein.');
        } else {
          setError('Kamera konnte nicht gestartet werden. Du kannst jederzeit die Kartennummer eingeben oder digital ziehen.');
        }
      }
    }

    void start();

    return () => {
      stopped = true;
      if (timer) clearInterval(timer);
      stream?.getTracks().forEach((t) => t.stop());
    };
  }, [onScan]);

  return (
    <div className="scanner-overlay" role="dialog" aria-modal="true" aria-label="QR-Scanner">
      <div className="scanner-card glass-panel">
        <div className="scanner-header">
          <div>
            <h3>QR-Code scannen</h3>
            <p className="muted-sm">{status}</p>
          </div>
          <button className="icon-btn" onClick={onClose} aria-label="Scanner schließen">
            <X size={20} />
          </button>
        </div>

        {error ? (
          <div className="scanner-error">
            <CameraOff size={38} />
            <p>{error}</p>
            <button className="btn btn-primary" onClick={onClose}>
              Nummer manuell eingeben
            </button>
          </div>
        ) : (
          <div className="scanner-viewport">
            <video ref={videoRef} playsInline muted className="scanner-video" />
            <div className="scanner-reticle">
              <span className="corner tl" />
              <span className="corner tr" />
              <span className="corner bl" />
              <span className="corner br" />
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
