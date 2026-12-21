import React, { useRef, useState } from 'react';
import { Globe, ImagePlus, Loader2, Trash2, Upload } from 'lucide-react';
import { HITS_LOGO_SRC } from './BalineseBrandLockup';
import type { GooglePlacePhoto } from '../../domain/types';

export interface LocationPhotoSourceControlProps {
  photoMode: 'google_view' | 'manual';
  onChangeMode: (mode: 'google_view' | 'manual') => void;
  googlePhotoUrl: string;
  onChangeGooglePhotoUrl: (val: string) => void;
  googlePhotos: GooglePlacePhoto[] | null;
  onChangeGooglePhotos: (photos: GooglePlacePhoto[] | null) => void;
  onStatusMessage?: (msg: { ok: boolean; message: string }) => void;
  disabled?: boolean;
}

const MAX_MANUAL_PHOTOS = 6;
const MAX_UPLOAD_BYTES = 5 * 1024 * 1024; // raw input file max 5MB before resize/compress

async function compressImageToDataUrl(file: File): Promise<string> {
  if (!/^image\/(jpeg|jpg|png|webp)$/i.test(file.type)) {
    throw new Error('Gunakan file gambar berformat JPG, PNG, atau WebP.');
  }
  if (file.size > MAX_UPLOAD_BYTES) {
    throw new Error('Ukuran file gambar maksimal 5 MB.');
  }

  const bitmapUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('File gambar tidak dapat dibaca.'));
      el.src = bitmapUrl;
    });

    const maxWidth = 1024;
    const scale = img.width > maxWidth ? maxWidth / img.width : 1;
    const width = Math.max(1, Math.round(img.width * scale));
    const height = Math.max(1, Math.round(img.height * scale));

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Browser gagal memproses gambar.');
    ctx.drawImage(img, 0, 0, width, height);

    let quality = 0.78;
    let dataUrl = canvas.toDataURL('image/jpeg', quality);
    while (dataUrl.length > 900_000 && quality > 0.4) {
      quality -= 0.12;
      dataUrl = canvas.toDataURL('image/jpeg', quality);
    }
    if (dataUrl.length > 1_000_000) {
      throw new Error('Gambar terlalu besar setelah dikompresi. Gunakan foto berukuran lebih kecil.');
    }
    return dataUrl;
  } finally {
    URL.revokeObjectURL(bitmapUrl);
  }
}

export const LocationPhotoSourceControl: React.FC<LocationPhotoSourceControlProps> = ({
  photoMode,
  onChangeMode,
  googlePhotoUrl,
  onChangeGooglePhotoUrl,
  googlePhotos,
  onChangeGooglePhotos,
  onStatusMessage,
  disabled = false,
}) => {
  const fileRef = useRef<HTMLInputElement | null>(null);
  const [uploading, setUploading] = useState(false);

  const photosList = Array.isArray(googlePhotos) ? googlePhotos : [];

  const handleUploadFiles = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []);
    e.target.value = '';
    if (files.length === 0) return;

    setUploading(true);
    try {
      const added: GooglePlacePhoto[] = [];
      for (const file of files.slice(0, MAX_MANUAL_PHOTOS - photosList.length)) {
        const dataUrl = await compressImageToDataUrl(file);
        added.push({
          url: dataUrl,
          authorName: 'Unggahan Manual',
          authorUri: null,
        });
      }
      if (added.length === 0) {
        onStatusMessage?.({
          ok: false,
          message: `Maksimal ${MAX_MANUAL_PHOTOS} foto manual per tempat praktik.`,
        });
        return;
      }
      const next = [...photosList, ...added].slice(0, MAX_MANUAL_PHOTOS);
      onChangeGooglePhotos(next);
      if (!googlePhotoUrl || photoMode === 'manual') {
        onChangeGooglePhotoUrl(next[0].url);
      }
      onStatusMessage?.({
        ok: true,
        message: `${added.length} foto manual berhasil ditambahkan ke galeri slideshow.`,
      });
    } catch (err: any) {
      onStatusMessage?.({
        ok: false,
        message: err?.message || 'Gagal mengunggah foto manual.',
      });
    } finally {
      setUploading(false);
    }
  };

  const handleAddUrlToGallery = () => {
    const trimmed = googlePhotoUrl.trim();
    if (!trimmed) {
      onStatusMessage?.({ ok: false, message: 'Masukkan link URL foto terlebih dahulu.' });
      return;
    }
    if (!/^https?:\/\//i.test(trimmed) && !trimmed.startsWith('/api/locations/google-photo?')) {
      onStatusMessage?.({ ok: false, message: 'Link foto harus diawali https:// atau http://.' });
      return;
    }
    const next = [
      { url: trimmed, authorName: 'Foto Manual', authorUri: null },
      ...photosList.filter((p) => p.url !== trimmed),
    ].slice(0, MAX_MANUAL_PHOTOS);
    onChangeGooglePhotos(next);
    onStatusMessage?.({ ok: true, message: 'URL foto ditambahkan ke slideshow.' });
  };

  const handleRemovePhoto = (index: number) => {
    const next = photosList.filter((_, idx) => idx !== index);
    onChangeGooglePhotos(next.length > 0 ? next : null);
    if (next.length > 0) {
      onChangeGooglePhotoUrl(next[0].url);
    } else if (photoMode === 'manual') {
      onChangeGooglePhotoUrl('');
    }
  };

  return (
    <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs font-bold text-slate-800">Sumber Foto Slideshow</span>
        <div className="inline-flex rounded-lg border border-slate-300 bg-white p-0.5 text-[11px] font-semibold">
          <button
            type="button"
            disabled={disabled}
            onClick={() => onChangeMode('google_view')}
            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md transition-colors cursor-pointer ${
              photoMode === 'google_view'
                ? 'bg-slate-900 text-white'
                : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            <Globe className="w-3 h-3" aria-hidden="true" />
            Google View
          </button>
          <button
            type="button"
            disabled={disabled}
            onClick={() => onChangeMode('manual')}
            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md transition-colors cursor-pointer ${
              photoMode === 'manual'
                ? 'bg-amber-600 text-white'
                : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            <ImagePlus className="w-3 h-3" aria-hidden="true" />
            Input Manual
          </button>
        </div>
      </div>

      {photoMode === 'google_view' ? (
        <p className="text-[11px] text-slate-600 leading-relaxed">
          Foto diambil otomatis saat Anda menarik link Google Maps di atas. Jika Google tidak mengembalikan foto, slideshow otomatis menampilkan <strong>Logo HITS</strong>.
        </p>
      ) : (
        <div className="space-y-2.5">
          <div className="flex flex-col sm:flex-row gap-2">
            <input
              type="url"
              disabled={disabled || uploading}
              value={googlePhotoUrl.startsWith('data:image/') ? '' : googlePhotoUrl}
              onChange={(e) => onChangeGooglePhotoUrl(e.target.value)}
              placeholder="Tempel URL foto manual (https://...)"
              aria-label="URL foto manual tempat praktik"
              className="flex-1 px-3 py-1.5 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-amber-400"
            />
            <button
              type="button"
              disabled={disabled || uploading}
              onClick={handleAddUrlToGallery}
              className="px-3 py-1.5 text-xs font-semibold bg-amber-600 hover:bg-amber-700 text-white rounded-lg disabled:opacity-50 cursor-pointer shrink-0"
            >
              Tambah URL
            </button>
            <button
              type="button"
              disabled={disabled || uploading || photosList.length >= MAX_MANUAL_PHOTOS}
              onClick={() => fileRef.current?.click()}
              className="inline-flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-semibold bg-slate-900 hover:bg-slate-800 text-white rounded-lg disabled:opacity-50 cursor-pointer shrink-0"
            >
              {uploading ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                  Memproses...
                </>
              ) : (
                <>
                  <Upload className="w-3.5 h-3.5" aria-hidden="true" />
                  Upload Foto
                </>
              )}
            </button>
            <input
              ref={fileRef}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              multiple
              className="hidden"
              onChange={(e) => void handleUploadFiles(e)}
            />
          </div>
          <p className="text-[11px] text-slate-500">
            Format JPG/PNG/WebP (otomatis dikompresi maks. {MAX_MANUAL_PHOTOS} foto). Jika dikosongkan, slideshow otomatis memakai <strong>Logo HITS</strong>.
          </p>
        </div>
      )}

      {/* Preview Strip */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1">
        {photosList.length > 0 ? (
          photosList.map((ph, idx) => (
            <div
              key={`${idx}-${ph.url.slice(0, 32)}`}
              className="relative w-20 h-14 rounded-lg overflow-hidden border border-slate-300 bg-slate-900 shrink-0 group"
            >
              <img
                src={ph.url}
                alt={`Foto slide ${idx + 1}`}
                className="w-full h-full object-cover"
              />
              {!disabled && (
                <button
                  type="button"
                  onClick={() => handleRemovePhoto(idx)}
                  aria-label={`Hapus foto ${idx + 1}`}
                  className="absolute top-0.5 right-0.5 p-1 rounded bg-rose-600/90 text-white opacity-90 hover:opacity-100 cursor-pointer"
                >
                  <Trash2 className="w-2.5 h-2.5" aria-hidden="true" />
                </button>
              )}
            </div>
          ))
        ) : (
          <div className="flex items-center gap-2.5 rounded-lg border border-dashed border-slate-300 bg-white px-3 py-2 w-full">
            <img
              src={HITS_LOGO_SRC}
              alt="Fallback Logo HITS"
              className="w-10 h-10 rounded-full object-cover border border-amber-300 bg-[#0B1726] shrink-0"
            />
            <span className="text-[11px] text-slate-600">
              Belum ada foto lokasi — slideshow akan menampilkan <strong>Logo HITS</strong> sebagai default.
            </span>
          </div>
        )}
      </div>
    </div>
  );
};
