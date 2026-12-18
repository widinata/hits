import React, { useEffect, useMemo, useState } from 'react';
import {
  Building2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Edit3,
  ExternalLink,
  Eye,
  MapPin,
  Pause,
  Play,
  QrCode,
  ShieldCheck,
  Star,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import mayaSanurImg from '../../assets/images/maya_sanur_resort_1797599875697.jpg';
import muliaNusaDuaImg from '../../assets/images/mulia_nusa_dua_1797599876068.jpg';
import padmaLegianImg from '../../assets/images/padma_legian_resort_1797599876561.jpg';
import {
  sanitizeExternalHttpUrl,
  type PublicLocationHighlight,
} from '../../domain/rules';
import type {
  LocationShift,
  PracticeAdmin,
  PracticeLocation,
  StudentPlacement,
  User,
} from '../../domain/types';

export interface ShowcaseAdminInfo {
  id: string;
  name: string;
  position: string;
  phone?: string;
  email?: string;
}

export interface ShowcaseLocationItem {
  id: string;
  name: string;
  industrySector: string;
  address: string;
  latitude: number;
  longitude: number;
  radiusMeters: number;
  dynamicQrCode?: string;
  googleViewUrl: string | null;
  googlePhotoUrl: string | null;
  googleRating: number | null;
  googleReviewCount: number | null;
  googleReviewSummary: string | null;
  admins: ShowcaseAdminInfo[];
  activeStudentsCount: number;
  shifts?: LocationShift[];
}

const DEFAULT_RESORT_IMAGES: Record<string, string> = {
  'loc-1': mayaSanurImg,
  'loc-2': muliaNusaDuaImg,
  'loc-3': padmaLegianImg,
};

export function getFallbackLocationImage(locationId: string, index = 0): string {
  if (DEFAULT_RESORT_IMAGES[locationId]) {
    return DEFAULT_RESORT_IMAGES[locationId];
  }
  const pool = [mayaSanurImg, muliaNusaDuaImg, padmaLegianImg];
  return pool[index % pool.length];
}

export function resolveSafeLocationPhotoUrl(
  loc: Pick<ShowcaseLocationItem, 'id' | 'googlePhotoUrl'>,
  index = 0
): string {
  if (loc.googlePhotoUrl) {
    const checked = sanitizeExternalHttpUrl(loc.googlePhotoUrl);
    if (checked.valid && checked.normalized) {
      return checked.normalized;
    }
  }
  return getFallbackLocationImage(loc.id, index);
}

export function mapPublicLocationsToShowcase(
  locations: PublicLocationHighlight[]
): ShowcaseLocationItem[] {
  return locations.map((loc) => ({
    id: loc.id,
    name: loc.name,
    industrySector: loc.industrySector,
    address: loc.address,
    latitude: loc.latitude,
    longitude: loc.longitude,
    radiusMeters: loc.radiusMeters,
    googleViewUrl: loc.googleViewUrl,
    googlePhotoUrl: loc.googlePhotoUrl,
    googleRating: loc.googleRating,
    googleReviewCount: loc.googleReviewCount,
    googleReviewSummary: loc.googleReviewSummary,
    admins: loc.admins ?? [],
    activeStudentsCount: loc.activeStudentsCount ?? 0,
  }));
}

export function buildShowcaseLocations(params: {
  practiceLocations: PracticeLocation[];
  practiceAdmins: PracticeAdmin[];
  placements: StudentPlacement[];
  locationShifts?: LocationShift[];
  users?: User[];
}): ShowcaseLocationItem[] {
  const userMap = new Map((params.users ?? []).map((u) => [u.id, u]));
  return params.practiceLocations.map((loc) => {
    const admins: ShowcaseAdminInfo[] = params.practiceAdmins
      .filter((a) => a.locationId === loc.id)
      .map((a) => {
        const usr = userMap.get(a.userId);
        return {
          id: a.id,
          name: a.name,
          position: a.position,
          phone: usr?.phone && usr.phone !== '-' ? usr.phone : undefined,
          email: usr?.email,
        };
      });
    const activeStudentsCount = params.placements.filter(
      (p) => p.locationId === loc.id && p.status === 'Aktif'
    ).length;
    const shifts = (params.locationShifts ?? []).filter((s) => s.locationId === loc.id);
    return {
      id: loc.id,
      name: loc.name,
      industrySector: loc.industrySector,
      address: loc.address,
      latitude: loc.latitude,
      longitude: loc.longitude,
      radiusMeters: loc.radiusMeters,
      dynamicQrCode: loc.dynamicQrCode,
      googleViewUrl: loc.googleViewUrl ?? null,
      googlePhotoUrl: loc.googlePhotoUrl ?? null,
      googleRating: loc.googleRating ?? null,
      googleReviewCount: loc.googleReviewCount ?? null,
      googleReviewSummary: loc.googleReviewSummary ?? null,
      admins,
      activeStudentsCount,
      shifts,
    };
  });
}

function renderGoogleStars(rating: number | null) {
  if (rating === null || !Number.isFinite(rating)) {
    return (
      <span className="inline-flex items-center gap-0.5 text-slate-400" aria-label="Belum ada rating Google">
        {[1, 2, 3, 4, 5].map((n) => (
          <Star key={n} className="w-3.5 h-3.5 text-slate-400/60" />
        ))}
      </span>
    );
  }
  const fullCount = Math.round(rating);
  return (
    <span className="inline-flex items-center gap-0.5 text-amber-400" aria-label={`Rating ${rating.toFixed(1)} dari 5`}>
      {[1, 2, 3, 4, 5].map((n) => (
        <Star
          key={n}
          className={`w-3.5 h-3.5 ${
            n <= fullCount ? 'fill-amber-400 text-amber-400' : 'text-slate-400/50'
          }`}
        />
      ))}
    </span>
  );
}

interface LocationSlideshowProps {
  locations: ShowcaseLocationItem[];
  onInspectDetail: (locationId: string) => void;
  canEditLocation?: (loc: ShowcaseLocationItem) => boolean;
  onEditLocation?: (locationId: string) => void;
  variant?: 'hero' | 'dashboard';
  heading?: string;
}

export const LocationSlideshow: React.FC<LocationSlideshowProps> = ({
  locations,
  onInspectDetail,
  canEditLocation,
  onEditLocation,
  variant = 'dashboard',
  heading = 'Mitra Tempat Praktik & Review Google View',
}) => {
  const [activeIndex, setActiveIndex] = useState(0);
  const [isPaused, setIsPaused] = useState(false);
  const [failedPhotos, setFailedPhotos] = useState<Record<string, boolean>>({});

  useEffect(() => {
    if (activeIndex >= locations.length && locations.length > 0) {
      setActiveIndex(0);
    }
  }, [activeIndex, locations.length]);

  useEffect(() => {
    if (isPaused || locations.length <= 1) return;
    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) return;
    const timer = window.setInterval(() => {
      setActiveIndex((prev) => (prev + 1) % locations.length);
    }, 6000);
    return () => window.clearInterval(timer);
  }, [isPaused, locations.length]);

  if (locations.length === 0) {
    return null;
  }

  const current = locations[activeIndex] ?? locations[0];
  const primaryPhoto = failedPhotos[current.id]
    ? getFallbackLocationImage(current.id, activeIndex)
    : resolveSafeLocationPhotoUrl(current, activeIndex);
  const safeViewUrl = sanitizeExternalHttpUrl(current.googleViewUrl);
  const editable = Boolean(canEditLocation?.(current) && onEditLocation);
  const isHero = variant === 'hero';

  const handlePrev = () => {
    setActiveIndex((prev) => (prev - 1 + locations.length) % locations.length);
  };
  const handleNext = () => {
    setActiveIndex((prev) => (prev + 1) % locations.length);
  };

  return (
    <section
      aria-label={heading}
      data-testid="location-slideshow"
      className={`rounded-2xl overflow-hidden border ${
        isHero
          ? 'bg-slate-900/90 border-white/15 text-white shadow-2xl'
          : 'bg-white border-slate-200 text-slate-900 shadow-sm'
      }`}
    >
      {/* Top Bar */}
      <div
        className={`px-4 py-2.5 flex items-center justify-between gap-2 border-b ${
          isHero
            ? 'border-white/10 bg-white/5 text-slate-200'
            : 'border-slate-100 bg-slate-50/80 text-slate-700'
        }`}
      >
        <div className="flex items-center gap-2 min-w-0">
          <Building2 className={`w-4 h-4 shrink-0 ${isHero ? 'text-amber-300' : 'text-amber-600'}`} />
          <span className="text-xs font-semibold tracking-wide truncate">{heading}</span>
        </div>
        <div className="flex items-center gap-1.5 shrink-0">
          <span className={`text-[11px] font-medium mr-1 ${isHero ? 'text-slate-300' : 'text-slate-500'}`}>
            {activeIndex + 1} / {locations.length}
          </span>
          {locations.length > 1 && (
            <>
              <button
                type="button"
                onClick={() => setIsPaused((p) => !p)}
                aria-label={isPaused ? 'Lanjutkan slideshow otomatis' : 'Jeda slideshow otomatis'}
                title={isPaused ? 'Lanjutkan slideshow' : 'Jeda slideshow'}
                className={`p-1.5 rounded-lg transition-colors cursor-pointer ${
                  isHero
                    ? 'hover:bg-white/15 text-slate-200'
                    : 'hover:bg-slate-200/80 text-slate-600'
                }`}
              >
                {isPaused ? <Play className="w-3.5 h-3.5" /> : <Pause className="w-3.5 h-3.5" />}
              </button>
              <button
                type="button"
                onClick={handlePrev}
                aria-label="Tempat praktik sebelumnya"
                className={`p-1.5 rounded-lg transition-colors cursor-pointer ${
                  isHero
                    ? 'hover:bg-white/15 text-slate-200'
                    : 'hover:bg-slate-200/80 text-slate-600'
                }`}
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={handleNext}
                aria-label="Tempat praktik berikutnya"
                className={`p-1.5 rounded-lg transition-colors cursor-pointer ${
                  isHero
                    ? 'hover:bg-white/15 text-slate-200'
                    : 'hover:bg-slate-200/80 text-slate-600'
                }`}
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </>
          )}
        </div>
      </div>

      {/* Main Slide Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12">
        {/* Photo Panel */}
        <div className="lg:col-span-5 relative min-h-[210px] sm:min-h-[235px] bg-slate-900">
          <img
            src={primaryPhoto}
            alt={`Foto ${current.name}`}
            onError={() => setFailedPhotos((prev) => ({ ...prev, [current.id]: true }))}
            className="w-full h-full object-cover absolute inset-0"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-slate-950/90 via-slate-950/35 to-slate-950/20" />

          <div className="relative z-10 h-full flex flex-col justify-between p-4 text-white">
            <div className="flex items-start justify-between gap-2">
              <span className="text-[11px] font-semibold px-2.5 py-1 rounded-lg bg-slate-950/75 border border-white/15 backdrop-blur-sm">
                {current.industrySector}
              </span>
              {current.googleRating !== null && (
                <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-slate-950/80 border border-amber-400/35 backdrop-blur-sm">
                  <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
                  <span className="text-xs font-bold text-amber-300">
                    {current.googleRating.toFixed(1)}
                  </span>
                  {current.googleReviewCount !== null && (
                    <span className="text-[11px] text-slate-300">
                      ({current.googleReviewCount.toLocaleString('id-ID')})
                    </span>
                  )}
                </div>
              )}
            </div>

            <div>
              <h4 className="text-base sm:text-lg font-bold leading-snug text-white">
                {current.name}
              </h4>
              <p className="text-xs text-slate-200 flex items-center gap-1.5 mt-1 line-clamp-1">
                <MapPin className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                <span>{current.address}</span>
              </p>
            </div>
          </div>
        </div>

        {/* Details & Google Review Panel */}
        <div className="lg:col-span-7 p-4 sm:p-5 flex flex-col justify-between gap-3">
          <div className="space-y-2.5">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
              <span
                className={`inline-flex items-center gap-1.5 font-semibold ${
                  current.googleRating !== null
                    ? isHero
                      ? 'text-amber-300'
                      : 'text-amber-700'
                    : isHero
                    ? 'text-slate-200'
                    : 'text-slate-700'
                }`}
              >
                {renderGoogleStars(current.googleRating)}
                <span>
                  {current.googleRating !== null
                    ? `${current.googleRating.toFixed(1)} / 5.0`
                    : 'Mitra Terverifikasi'}
                </span>
              </span>
              {current.googleReviewCount !== null && (
                <span className={isHero ? 'text-slate-300' : 'text-slate-500'}>
                  · {current.googleReviewCount.toLocaleString('id-ID')} ulasan Google
                </span>
              )}
              <span className={isHero ? 'text-slate-300' : 'text-slate-600'}>
                · {current.activeStudentsCount} siswa aktif
              </span>
              <span className={isHero ? 'text-slate-300' : 'text-slate-600'}>
                · Radius {current.radiusMeters}m
              </span>
            </div>

            <div
              className={`rounded-xl p-3 text-xs leading-relaxed ${
                isHero
                  ? 'bg-white/10 border border-white/15 text-slate-100'
                  : 'bg-amber-50/70 border border-amber-200/80 text-slate-700'
              }`}
            >
              <p className={`text-[11px] font-semibold mb-1 ${isHero ? 'text-amber-300' : 'text-amber-800'}`}>
                Ringkasan Review Google Tempat Praktik
              </p>
              <p className="line-clamp-2">
                {current.googleReviewSummary ||
                  'Mitra industri perhotelan Program HITS dengan lingkungan pembelajaran terstruktur.'}
              </p>
            </div>

            <p className={`text-xs ${isHero ? 'text-slate-300' : 'text-slate-600'}`}>
              <span className="font-semibold">Admin Tempat Praktik:</span>{' '}
              {current.admins.length > 0
                ? current.admins.map((a) => `${a.name} (${a.position})`).join(', ')
                : 'Terhubung melalui penempatan aktif'}
            </p>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-200/20">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => onInspectDetail(current.id)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                  isHero
                    ? 'bg-amber-500 text-slate-950 hover:bg-amber-400'
                    : 'bg-slate-900 text-white hover:bg-slate-800'
                }`}
              >
                <Eye className="w-3.5 h-3.5" />
                Lihat Detail Lengkap
              </button>

              {safeViewUrl.valid && safeViewUrl.normalized && (
                <a
                  href={safeViewUrl.normalized}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors ${
                    isHero
                      ? 'border-white/25 text-white hover:bg-white/10'
                      : 'border-slate-300 text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  Buka Google View
                </a>
              )}

              {editable && (
                <button
                  type="button"
                  onClick={() => onEditLocation?.(current.id)}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors cursor-pointer ${
                    isHero
                      ? 'border-amber-400/50 text-amber-200 hover:bg-amber-400/15'
                      : 'border-amber-300 bg-amber-50 text-amber-800 hover:bg-amber-100'
                  }`}
                >
                  <Edit3 className="w-3.5 h-3.5" />
                  Edit Lokasi
                </button>
              )}
            </div>

            {locations.length > 1 && (
              <div className="flex items-center gap-1.5" role="tablist" aria-label="Pilih tempat praktik">
                {locations.map((loc, idx) => (
                  <button
                    key={loc.id}
                    type="button"
                    role="tab"
                    aria-selected={idx === activeIndex}
                    aria-label={`Tampilkan ${loc.name}`}
                    onClick={() => setActiveIndex(idx)}
                    className={`h-2 rounded-full transition-all cursor-pointer ${
                      idx === activeIndex
                        ? isHero
                          ? 'w-5 bg-amber-400'
                          : 'w-5 bg-slate-900'
                        : isHero
                        ? 'w-2 bg-white/30 hover:bg-white/60'
                        : 'w-2 bg-slate-300 hover:bg-slate-400'
                    }`}
                  />
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
};

interface LocationDetailModalProps {
  location: ShowcaseLocationItem | null;
  onClose: () => void;
  canEdit?: boolean;
  onEdit?: () => void;
  canViewQr?: boolean;
}

export const LocationDetailModal: React.FC<LocationDetailModalProps> = ({
  location,
  onClose,
  canEdit = false,
  onEdit,
  canViewQr = false,
}) => {
  const [imgFailed, setImgFailed] = useState(false);

  useEffect(() => {
    setImgFailed(false);
  }, [location?.id]);

  const safeViewUrl = useMemo(
    () => sanitizeExternalHttpUrl(location?.googleViewUrl ?? null),
    [location?.googleViewUrl]
  );

  if (!location) return null;

  const photoSrc = imgFailed
    ? getFallbackLocationImage(location.id, 0)
    : resolveSafeLocationPhotoUrl(location, 0);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/65 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label={`Detail Tempat Praktik ${location.name}`}
    >
      <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-2xl max-h-[90vh] overflow-y-auto">
        {/* Header Image */}
        <div className="relative h-52 sm:h-60 bg-slate-900">
          <img
            src={photoSrc}
            alt={`Foto ${location.name}`}
            onError={() => setImgFailed(true)}
            className="w-full h-full object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-slate-950/90 via-slate-950/35 to-slate-950/20" />

          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup detail tempat praktik"
            className="absolute top-3 right-3 p-2 rounded-xl bg-slate-950/75 text-white hover:bg-slate-900 border border-white/20 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>

          <div className="absolute bottom-4 left-4 right-4 text-white">
            <div className="flex flex-wrap items-center gap-2 mb-1.5">
              <span className="text-[11px] font-semibold px-2.5 py-0.5 rounded-lg bg-amber-500 text-slate-950">
                {location.industrySector}
              </span>
              {location.googleRating !== null && (
                <span className="inline-flex items-center gap-1 text-xs font-bold px-2.5 py-0.5 rounded-lg bg-slate-950/80 border border-amber-400/40 text-amber-300">
                  <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
                  {location.googleRating.toFixed(1)}
                  {location.googleReviewCount !== null && (
                    <span className="font-normal text-slate-300">
                      ({location.googleReviewCount.toLocaleString('id-ID')} ulasan)
                    </span>
                  )}
                </span>
              )}
            </div>
            <h3 className="text-xl font-bold leading-snug">{location.name}</h3>
            <p className="text-xs text-slate-200 flex items-center gap-1.5 mt-1">
              <MapPin className="w-3.5 h-3.5 text-amber-400 shrink-0" />
              {location.address}
            </p>
          </div>
        </div>

        {/* Body */}
        <div className="p-5 sm:p-6 space-y-5 text-sm text-slate-700">
          {/* Google Review Box */}
          <div className="rounded-xl bg-amber-50/70 border border-amber-200 p-4 space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                {renderGoogleStars(location.googleRating)}
                <span className="text-sm font-bold text-slate-900">
                  {location.googleRating !== null
                    ? `${location.googleRating.toFixed(1)} / 5.0`
                    : 'Belum ada rating'}
                </span>
                {location.googleReviewCount !== null && (
                  <span className="text-xs text-slate-600">
                    ({location.googleReviewCount.toLocaleString('id-ID')} ulasan Google)
                  </span>
                )}
              </div>
              {safeViewUrl.valid && safeViewUrl.normalized && (
                <a
                  href={safeViewUrl.normalized}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white border border-amber-300 text-xs font-semibold text-amber-800 hover:bg-amber-100"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  Buka di Google View / Maps
                </a>
              )}
            </div>
            <p className="text-xs text-slate-700 leading-relaxed">
              {location.googleReviewSummary ||
                'Ringkasan review Google belum ditambahkan oleh pengelola lokasi.'}
            </p>
          </div>

          {/* Core Specs */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
              <p className="text-[11px] font-semibold text-slate-500 flex items-center gap-1">
                <Users className="w-3.5 h-3.5 text-slate-600" />
                Siswa Aktif
              </p>
              <p className="text-base font-bold text-slate-900 mt-1">
                {location.activeStudentsCount} Siswa
              </p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
              <p className="text-[11px] font-semibold text-slate-500 flex items-center gap-1">
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
                Batas Radius Absen
              </p>
              <p className="text-base font-bold text-slate-900 mt-1">
                {location.radiusMeters} meter
              </p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
              <p className="text-[11px] font-semibold text-slate-500 flex items-center gap-1">
                <MapPin className="w-3.5 h-3.5 text-rose-600" />
                Titik Koordinat GPS
              </p>
              <p className="text-xs font-mono font-semibold text-slate-900 mt-1.5">
                {location.latitude.toFixed(5)}, {location.longitude.toFixed(5)}
              </p>
            </div>
          </div>

          {canViewQr && location.dynamicQrCode && (
            <div className="rounded-xl border border-slate-200 bg-slate-900 text-white p-3.5 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <QrCode className="w-5 h-5 text-amber-400 shrink-0" />
                <div>
                  <p className="text-[11px] text-slate-300">Token QR Absensi Lokasi</p>
                  <p className="text-sm font-mono font-bold tracking-wider text-amber-300">
                    {location.dynamicQrCode}
                  </p>
                </div>
              </div>
              <span className="text-[11px] text-slate-300">Hanya Admin & Super Admin</span>
            </div>
          )}

          {/* Admin Tempat Praktik List */}
          <div>
            <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-2 flex items-center gap-1.5">
              <UserCheck className="w-4 h-4 text-slate-600" />
              Daftar Admin / Mentor Tempat Praktik ({location.admins.length})
            </h4>
            {location.admins.length === 0 ? (
              <p className="text-xs text-slate-500 italic">
                Belum ada Admin Tempat Praktik yang ditautkan ke lokasi ini.
              </p>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {location.admins.map((adm) => (
                  <div
                    key={adm.id}
                    className="rounded-xl border border-slate-200 bg-white p-3 flex flex-col gap-0.5"
                  >
                    <p className="text-sm font-bold text-slate-900">{adm.name}</p>
                    <p className="text-xs text-slate-600">{adm.position}</p>
                    {(adm.email || adm.phone) && (
                      <p className="text-[11px] text-slate-500 mt-1">
                        {[adm.phone, adm.email].filter(Boolean).join(' · ')}
                      </p>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Operational Shifts */}
          {location.shifts && location.shifts.length > 0 && (
            <div>
              <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-2 flex items-center gap-1.5">
                <Clock className="w-4 h-4 text-slate-600" />
                Pedoman Shift Operasional ({location.shifts.length})
              </h4>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {location.shifts.map((sh) => (
                  <div
                    key={sh.id}
                    className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 flex items-center justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-slate-900 truncate">{sh.shiftName}</p>
                      {sh.description && (
                        <p className="text-[11px] text-slate-500 truncate">{sh.description}</p>
                      )}
                    </div>
                    <span className="text-xs font-mono font-semibold text-slate-700 shrink-0">
                      {sh.startTime}–{sh.endTime}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Footer Actions */}
          <div className="pt-3 border-t border-slate-200 flex items-center justify-end gap-2">
            {canEdit && onEdit && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onEdit();
                }}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-amber-500 text-slate-950 text-xs font-bold hover:bg-amber-400 cursor-pointer"
              >
                <Edit3 className="w-3.5 h-3.5" />
                Edit Tempat Praktik
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl border border-slate-300 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
            >
              Tutup
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
