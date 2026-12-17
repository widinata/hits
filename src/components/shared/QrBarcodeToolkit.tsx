import React, { useEffect, useRef, useState } from 'react';
import QRCode from 'qrcode';
import jsQR from 'jsqr';
import { Camera, Download, Printer, QrCode, Upload, X } from 'lucide-react';
import { Modal } from './Modal';

export const QrCodeGraphic: React.FC<{
  value: string;
  size?: number;
  className?: string;
}> = ({ value, size = 180, className = '' }) => {
  const [dataUrl, setDataUrl] = useState<string>('');

  useEffect(() => {
    let active = true;
    if (!value) {
      setDataUrl('');
      return;
    }
    QRCode.toDataURL(value, {
      width: size,
      margin: 2,
      color: { dark: '#0F172A', light: '#FFFFFF' },
    })
      .then((url) => {
        if (active) setDataUrl(url);
      })
      .catch(() => {
        if (active) setDataUrl('');
      });
    return () => {
      active = false;
    };
  }, [value, size]);

  if (!dataUrl) {
    return (
      <div
        style={{ width: size, height: size }}
        className={`flex items-center justify-center bg-white border border-slate-200 rounded-xl text-xs text-slate-500 ${className}`}
      >
        Memuat QR...
      </div>
    );
  }

  return (
    <img
      src={dataUrl}
      alt={`QR Code Lokasi ${value}`}
      width={size}
      height={size}
      className={`rounded-xl border border-slate-200 bg-white p-1.5 mx-auto ${className}`}
    />
  );
};

export const QrBarcodeExportActions: React.FC<{
  value: string;
  locationName: string;
}> = ({ value, locationName }) => {
  const handleDownload = async () => {
    try {
      const url = await QRCode.toDataURL(value, {
        width: 420,
        margin: 2,
        color: { dark: '#0F172A', light: '#FFFFFF' },
      });
      const a = document.createElement('a');
      a.href = url;
      a.download = `QR-Absen-${value}.png`;
      a.click();
    } catch {
      // Ignore canvas export failure
    }
  };

  return (
    <div className="flex flex-wrap gap-2 mt-3 justify-center">
      <button
        type="button"
        onClick={handleDownload}
        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-800 border border-slate-300 bg-white hover:bg-slate-50 rounded-lg"
      >
        <Download className="w-3.5 h-3.5" aria-hidden="true" />
        Unduh PNG
      </button>
      <button
        type="button"
        onClick={() => window.print()}
        title={`Cetak Poster QR ${locationName}`}
        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-800 border border-slate-300 bg-white hover:bg-slate-50 rounded-lg"
      >
        <Printer className="w-3.5 h-3.5" aria-hidden="true" />
        Cetak QR
      </button>
    </div>
  );
};

export interface StudentQrScannerModalProps {
  open: boolean;
  onClose: () => void;
  onScanned: (code: string) => void;
  currentCode: string;
}

export const StudentQrScannerModal: React.FC<StudentQrScannerModalProps> = ({
  open,
  onClose,
  onScanned,
  currentCode,
}) => {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const rafRef = useRef<number | null>(null);

  const [cameraError, setCameraError] = useState<string>('');
  const [cameraReady, setCameraReady] = useState(false);
  const [scanError, setScanError] = useState<string>('');
  const [manualInput, setManualInput] = useState(currentCode);

  useEffect(() => {
    setManualInput(currentCode);
  }, [currentCode, open]);

  const stopCamera = () => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    setCameraReady(false);
  };

  useEffect(() => {
    if (!open) {
      stopCamera();
      setCameraError('');
      setScanError('');
      return;
    }

    let cancelled = false;
    const startCamera = async () => {
      if (!navigator.mediaDevices?.getUserMedia) {
        setCameraError(
          'Kamera browser tidak tersedia pada perangkat/mode ini. Anda dapat mengunggah foto QR atau memasukkan kode.'
        );
        return;
      }
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: 'environment' },
          audio: false,
        });
        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play();
          setCameraReady(true);
        }

        const scanFrame = () => {
          if (cancelled) return;
          const video = videoRef.current;
          const canvas = canvasRef.current;
          if (video && canvas && video.readyState === video.HAVE_ENOUGH_DATA) {
            const w = video.videoWidth || 320;
            const h = video.videoHeight || 240;
            canvas.width = w;
            canvas.height = h;
            const ctx = canvas.getContext('2d');
            if (ctx) {
              ctx.drawImage(video, 0, 0, w, h);
              const imgData = ctx.getImageData(0, 0, w, h);
              const decoded = jsQR(imgData.data, w, h, {
                inversionAttempts: 'dontInvert',
              });
              if (decoded?.data) {
                stopCamera();
                onScanned(decoded.data.trim());
                onClose();
                return;
              }
            }
          }
          rafRef.current = requestAnimationFrame(scanFrame);
        };
        rafRef.current = requestAnimationFrame(scanFrame);
      } catch {
        if (!cancelled) {
          setCameraError(
            'Izin kamera ditolak atau kamera tidak terdeteksi. Gunakan unggah gambar QR atau input kode cadangan.'
          );
        }
      }
    };

    void startCamera();
    return () => {
      cancelled = true;
      stopCamera();
    };
  }, [open, onScanned, onClose]);

  const handleScanImageFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setScanError('');
    try {
      const bitmap = await createImageBitmap(file);
      const canvas = document.createElement('canvas');
      canvas.width = bitmap.width;
      canvas.height = bitmap.height;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        setScanError('Gagal membaca file gambar QR.');
        return;
      }
      ctx.drawImage(bitmap, 0, 0);
      const imgData = ctx.getImageData(0, 0, bitmap.width, bitmap.height);
      const decoded = jsQR(imgData.data, bitmap.width, bitmap.height);
      if (decoded?.data) {
        stopCamera();
        onScanned(decoded.data.trim());
        onClose();
      } else {
        setScanError('QR / Barcode tidak terbaca di gambar tersebut. Coba gambar lebih jelas.');
      }
    } catch {
      setScanError('Gagal memproses file gambar QR.');
    } finally {
      e.target.value = '';
    }
  };

  return (
    <Modal
      open={open}
      onClose={() => {
        stopCamera();
        onClose();
      }}
      title="Scan QR / Barcode dari Admin"
      subtitle="Arahkan kamera ke QR Code yang ditampilkan oleh Admin Tempat Praktik."
      maxWidth="max-w-md"
    >
      <div className="space-y-4">
        <div className="relative rounded-xl overflow-hidden border border-slate-300 bg-slate-900 min-h-[220px] flex items-center justify-center">
          <video
            ref={videoRef}
            playsInline
            muted
            className={`w-full max-h-64 object-cover ${cameraReady ? 'block' : 'hidden'}`}
          />
          <canvas ref={canvasRef} className="hidden" />
          {!cameraReady && (
            <div className="p-5 text-center text-slate-200 space-y-2">
              <Camera className="w-8 h-8 mx-auto text-slate-400" aria-hidden="true" />
              <p className="text-xs leading-relaxed">
                {cameraError || 'Menghubungkan ke kamera perangkat...'}
              </p>
            </div>
          )}
          {cameraReady && (
            <div className="pointer-events-none absolute inset-6 border-2 border-emerald-400/80 rounded-xl" />
          )}
        </div>

        <div className="flex flex-col sm:flex-row gap-2">
          <label className="flex-1 inline-flex items-center justify-center gap-2 px-3 py-2 text-xs font-semibold text-slate-800 border border-slate-300 bg-white hover:bg-slate-50 rounded-lg cursor-pointer">
            <Upload className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Scan dari Foto / File QR</span>
            <input
              type="file"
              accept="image/*"
              onChange={handleScanImageFile}
              className="hidden"
            />
          </label>
        </div>

        {scanError && (
          <p className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
            {scanError}
          </p>
        )}

        <div className="border-t border-slate-200 pt-3 space-y-2">
          <label htmlFor="qr-manual-fallback" className="block text-xs font-semibold text-slate-700">
            Cadangan Input Kode QR (bila kamera bermasalah)
          </label>
          <div className="flex gap-2">
            <input
              id="qr-manual-fallback"
              type="text"
              value={manualInput}
              onChange={(e) => setManualInput(e.target.value.toUpperCase())}
              placeholder="Contoh: MAYA-SNR-8421"
              className="flex-1 px-3 py-2 text-xs font-mono uppercase border border-slate-300 rounded-lg"
            />
            <button
              type="button"
              onClick={() => {
                if (!manualInput.trim()) return;
                stopCamera();
                onScanned(manualInput.trim());
                onClose();
              }}
              className="inline-flex items-center gap-1 px-3 py-2 text-xs font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg"
            >
              <QrCode className="w-3.5 h-3.5" aria-hidden="true" />
              Gunakan
            </button>
          </div>
        </div>

        <div className="flex justify-end">
          <button
            type="button"
            onClick={() => {
              stopCamera();
              onClose();
            }}
            className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold text-slate-600 hover:text-slate-900"
          >
            <X className="w-3.5 h-3.5" aria-hidden="true" />
            Tutup
          </button>
        </div>
      </div>
    </Modal>
  );
};
