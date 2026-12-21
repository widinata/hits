export interface ParsedGoogleMapsUrl {
  normalizedUrl: string;
  latitude: number | null;
  longitude: number | null;
  placeName: string | null;
  placeId: string | null;
  cid: string | null;
}

const ALLOWED_HOST_SUFFIXES = [
  'google.com',
  'google.co.id',
  'goo.gl',
];

const EXACT_ALLOWED_HOSTS = new Set([
  'maps.app.goo.gl',
  'maps.google.com',
  'maps.google.co.id',
  'www.google.com',
  'google.com',
  'www.google.co.id',
  'google.co.id',
  'goo.gl',
]);

const PRIVATE_OR_LOCAL_IPV4 =
  /^(?:0\.|10\.|127\.|169\.254\.|172\.(?:1[6-9]|2\d|3[01])\.|192\.168\.|100\.(?:6[4-9]|[7-9]\d|1[01]\d|12[0-7])\.)/;

function isBlockedIpOrLocalhost(hostname: string): boolean {
  const host = hostname.toLowerCase().replace(/^\[|\]$/g, '');
  if (!host) return true;
  if (
    host === 'localhost' ||
    host.endsWith('.localhost') ||
    host.endsWith('.local') ||
    host.endsWith('.internal')
  ) {
    return true;
  }
  if (host === '::1' || host === '::' || host.startsWith('fe80:') || host.startsWith('fc') || host.startsWith('fd')) {
    return true;
  }
  if (host.startsWith('::ffff:')) {
    const v4 = host.slice('::ffff:'.length);
    if (PRIVATE_OR_LOCAL_IPV4.test(v4)) return true;
  }
  if (/^\d{1,3}(?:\.\d{1,3}){3}$/.test(host) && PRIVATE_OR_LOCAL_IPV4.test(host)) {
    return true;
  }
  return false;
}

export function isAllowedGoogleMapsHost(hostname: string): boolean {
  const host = hostname.toLowerCase().trim();
  if (!host || isBlockedIpOrLocalhost(host)) return false;
  if (EXACT_ALLOWED_HOSTS.has(host)) return true;

  for (const suffix of ALLOWED_HOST_SUFFIXES) {
    if (host.endsWith(`.${suffix}`)) {
      const sub = host.slice(0, -(suffix.length + 1));
      if (suffix === 'goo.gl') {
        return sub === 'maps.app';
      }
      if (sub === 'maps' || sub === 'www') return true;
    }
  }
  return false;
}

export function validateGoogleMapsUrl(
  rawUrl: string
): { ok: true; url: URL } | { ok: false; error: string } {
  const trimmed = String(rawUrl || '').trim();
  if (!trimmed) {
    return { ok: false, error: 'Masukkan link Google Maps tempat praktik terlebih dahulu.' };
  }
  if (trimmed.length > 2048) {
    return { ok: false, error: 'Link Google Maps terlalu panjang.' };
  }

  let candidate = trimmed;
  if (!/^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(candidate)) {
    candidate = `https://${candidate}`;
  }

  let parsed: URL;
  try {
    parsed = new URL(candidate);
  } catch {
    return { ok: false, error: 'Format link Google Maps tidak valid.' };
  }

  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    return { ok: false, error: 'Hanya link http/https Google Maps yang diizinkan.' };
  }

  if (parsed.username || parsed.password) {
    return { ok: false, error: 'Link Google Maps tidak boleh memuat kredensial.' };
  }

  if (!isAllowedGoogleMapsHost(parsed.hostname)) {
    return {
      ok: false,
      error:
        'Gunakan link resmi Google Maps (maps.app.goo.gl, goo.gl/maps, atau google.com/maps).',
    };
  }

  const host = parsed.hostname.toLowerCase();
  const path = parsed.pathname.toLowerCase();
  if (host === 'goo.gl' && !path.startsWith('/maps')) {
    return { ok: false, error: 'Link goo.gl harus berupa tautan Google Maps (goo.gl/maps/...).' };
  }
  if (
    (host === 'google.com' ||
      host === 'www.google.com' ||
      host === 'google.co.id' ||
      host === 'www.google.co.id') &&
    !path.startsWith('/maps')
  ) {
    return { ok: false, error: 'Tautan Google harus mengarah ke halaman /maps.' };
  }

  return { ok: true, url: parsed };
}

function isValidCoord(lat: number, lng: number): boolean {
  return (
    Number.isFinite(lat) &&
    Number.isFinite(lng) &&
    lat >= -90 &&
    lat <= 90 &&
    lng >= -180 &&
    lng <= 180
  );
}

function roundCoord(value: number): number {
  return Math.round(value * 1_000_000) / 1_000_000;
}

function safeDecode(segment: string): string {
  try {
    return decodeURIComponent(segment.replace(/\+/g, ' '));
  } catch {
    return segment.replace(/\+/g, ' ');
  }
}

export function parseGoogleMapsUrlMetadata(rawUrl: string): ParsedGoogleMapsUrl {
  const normalizedUrl = String(rawUrl || '').trim();
  let latitude: number | null = null;
  let longitude: number | null = null;
  let placeName: string | null = null;
  let placeId: string | null = null;
  let cid: string | null = null;

  // Priority 1: Exact pin coordinates (!3d<lat>!4d<lng>) in Google Maps data segment.
  const exactMatches = [...normalizedUrl.matchAll(/!3d(-?\d+(?:\.\d+)?)!4d(-?\d+(?:\.\d+)?)/g)];
  if (exactMatches.length > 0) {
    const last = exactMatches[exactMatches.length - 1];
    const lat = Number(last[1]);
    const lng = Number(last[2]);
    if (isValidCoord(lat, lng)) {
      latitude = roundCoord(lat);
      longitude = roundCoord(lng);
    }
  }

  let parsedUrl: URL | null = null;
  try {
    parsedUrl = new URL(normalizedUrl);
  } catch {
    parsedUrl = null;
  }

  if (parsedUrl) {
    // Priority 2: Query parameters (q, query, ll, center, destination).
    if (latitude === null || longitude === null) {
      const coordParams = ['q', 'query', 'll', 'center', 'destination', 'sll'];
      for (const param of coordParams) {
        const val = parsedUrl.searchParams.get(param);
        if (!val) continue;
        const m = val.match(/^\s*(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)\s*$/);
        if (m) {
          const lat = Number(m[1]);
          const lng = Number(m[2]);
          if (isValidCoord(lat, lng)) {
            latitude = roundCoord(lat);
            longitude = roundCoord(lng);
            break;
          }
        }
      }
    }

    // Place ID query param.
    const qPlaceId =
      parsedUrl.searchParams.get('query_place_id') ||
      parsedUrl.searchParams.get('place_id') ||
      parsedUrl.searchParams.get('ftid');
    if (qPlaceId && /^[A-Za-z0-9_-]{10,200}$/.test(qPlaceId)) {
      placeId = qPlaceId;
    }

    const qCid = parsedUrl.searchParams.get('cid');
    if (qCid && /^\d{5,30}$/.test(qCid)) {
      cid = qCid;
    }

    // Place name from /maps/place/<Name>/...
    const placePathMatch = parsedUrl.pathname.match(/\/maps\/place\/([^/]+)/i);
    if (placePathMatch?.[1]) {
      const decoded = safeDecode(placePathMatch[1]).trim();
      if (decoded && !/^-?\d+(?:\.\d+)?,-?\d+(?:\.\d+)?$/.test(decoded)) {
        placeName = decoded;
      }
    }

    // Fallback place name from ?q=<name> (when q is not coordinates).
    if (!placeName) {
      const q = parsedUrl.searchParams.get('q') || parsedUrl.searchParams.get('query');
      if (q) {
        const cleaned = q.trim();
        if (cleaned && !/^-?\d+(?:\.\d+)?\s*,\s*-?\d+(?:\.\d+)?$/.test(cleaned)) {
          placeName = cleaned;
        }
      }
    }
  }

  // Priority 3: Viewport center (@lat,lng,zoom).
  if (latitude === null || longitude === null) {
    const atMatch = normalizedUrl.match(/@(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)(?:[,z]|$)/);
    if (atMatch) {
      const lat = Number(atMatch[1]);
      const lng = Number(atMatch[2]);
      if (isValidCoord(lat, lng)) {
        latitude = roundCoord(lat);
        longitude = roundCoord(lng);
      }
    }
  }

  // Priority 4: ChIJ place_id embedded in URL path/data segment.
  if (!placeId) {
    const chijMatch = normalizedUrl.match(/(ChIJ[A-Za-z0-9_-]{10,120})/);
    if (chijMatch?.[1]) {
      placeId = chijMatch[1];
    }
  }

  return {
    normalizedUrl,
    latitude,
    longitude,
    placeName,
    placeId,
    cid,
  };
}

export function isValidPlacesPhotoName(name: string): boolean {
  const trimmed = String(name || '').trim();
  return /^places\/[A-Za-z0-9_-]+\/photos\/[A-Za-z0-9_-]+$/.test(trimmed);
}

export function buildProxyPhotoUrl(photoName: string, maxWidthPx = 1200): string {
  const clamped = Math.min(1600, Math.max(200, Math.round(Number(maxWidthPx) || 1200)));
  return `/api/locations/google-photo?name=${encodeURIComponent(photoName)}&maxWidthPx=${clamped}`;
}

const SAFE_IMAGE_DATA_URL_RE = /^data:image\/(?:png|jpeg|jpg|webp);base64,[A-Za-z0-9+/=]+$/;
const MAX_STORED_DATA_URL_LEN = 1_050_000; // ~750 KB binary image

export function sanitizeStoredPhotoUrl(rawUrl: string): string | null {
  const trimmed = String(rawUrl || '').trim();
  if (!trimmed) return null;
  if (trimmed.startsWith('/api/locations/google-photo?')) {
    return trimmed.slice(0, 1000);
  }
  if (trimmed.startsWith('data:image/')) {
    if (trimmed.length <= MAX_STORED_DATA_URL_LEN && SAFE_IMAGE_DATA_URL_RE.test(trimmed)) {
      return trimmed;
    }
    return null;
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString().slice(0, 1000);
    }
  } catch {
    return null;
  }
  return null;
}

export function formatPlaceReviewsSummary(params: {
  editorialOrAiSummary?: string | null;
  rating?: number | null;
  reviewCount?: number | null;
  reviewsCountReturned?: number;
}): string | null {
  const direct = String(params.editorialOrAiSummary || '').trim();
  if (direct) return direct.slice(0, 600);

  const rating =
    typeof params.rating === 'number' && Number.isFinite(params.rating)
      ? params.rating.toFixed(1)
      : null;
  const count =
    typeof params.reviewCount === 'number' && Number.isFinite(params.reviewCount) && params.reviewCount > 0
      ? Math.round(params.reviewCount)
      : null;

  if (rating && count) {
    const extra =
      params.reviewsCountReturned && params.reviewsCountReturned > 0
        ? ` Menampilkan ${params.reviewsCountReturned} ulasan terbaru dari Google Maps.`
        : '';
    return `Rating ${rating}/5 berdasarkan ${count.toLocaleString('id-ID')} ulasan di Google Maps.${extra}`;
  }
  if (rating) {
    return `Rating ${rating}/5 di Google Maps.`;
  }
  return null;
}
