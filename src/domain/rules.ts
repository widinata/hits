import type {
  ActivityLog,
  AttendanceCorrection,
  AttendanceRecord,
  AttendanceStatus,
  AttendanceType,
  AttendanceValidation,
  CheckOutTimingStatus,
  DailyJournal,
  JournalReview,
  JournalStatus,
  LeaveOrSickRequest,
  LocationShift,
  LoginLog,
  PracticeAdmin,
  PracticeLocation,
  PracticeSchedule,
  RoleCode,
  Student,
  StudentPlacement,
  SystemSettings,
  Teacher,
  TeacherVisit,
  TeacherVisitObservation,
  User,
  WarningItem,
  WarningStatus,
} from './types.ts';

export const MAX_ATTENDANCE_RADIUS_METERS = 250;

export function validatePracticeRadiusMeters(rawRadius: number): {
  valid: boolean;
  normalized: number;
  error: string | null;
} {
  const num = Number(rawRadius);
  if (!Number.isFinite(num)) {
    return {
      valid: false,
      normalized: 150,
      error: 'Radius absensi harus berupa angka (10–250 meter).',
    };
  }
  const rounded = Math.round(num);
  if (rounded < 10) {
    return {
      valid: false,
      normalized: 10,
      error: 'Radius absensi minimal 10 meter.',
    };
  }
  if (rounded > MAX_ATTENDANCE_RADIUS_METERS) {
    return {
      valid: false,
      normalized: MAX_ATTENDANCE_RADIUS_METERS,
      error: `Radius absensi maksimal ${MAX_ATTENDANCE_RADIUS_METERS} meter dari titik tempat praktik.`,
    };
  }
  return { valid: true, normalized: rounded, error: null };
}

/**
 * Computes distance in meters between two WGS-84 coordinates using Haversine formula.
 */
export function calculateHaversineDistanceMeters(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number
): number {
  const R = 6371000;
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) *
      Math.cos(toRad(lat2)) *
      Math.sin(dLng / 2) *
      Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(R * c);
}

/**
 * Converts HH:mm string to minutes since midnight.
 */
export function timeToMinutes(hhmm: string): number {
  const [h, m] = hhmm.split(':').map(Number);
  if (Number.isNaN(h) || Number.isNaN(m)) return 0;
  return h * 60 + m;
}

export function formatMinutesToHHmm(totalMinutes: number): string {
  const norm = ((Math.round(totalMinutes) % 1440) + 1440) % 1440;
  const h = String(Math.floor(norm / 60)).padStart(2, '0');
  const m = String(norm % 60).padStart(2, '0');
  return `${h}:${m}`;
}

export interface GpsCheckInInput {
  studentLat?: number | null;
  studentLng?: number | null;
  locationLat: number;
  locationLng: number;
  radiusMeters: number;
  gpsAccuracyMeters: number;
  maxGpsAccuracyMeters: number;
  scheduledStartTime: string;
  checkInTime: string;
  lateGraceMinutes: number;
  hasActiveSchedule: boolean;
  requireDynamicQr?: boolean;
  providedQrCode?: string;
  expectedQrCode?: string;
  attendanceType?: AttendanceType;
  externalTaskDetail?: string | null;
  photoProofName?: string | null;
  photoProofUrl?: string | null;
  isOfflineFallback?: boolean;
  gpsErrorFallback?: boolean;
}

export interface GpsCheckInEvaluation {
  allowed: boolean;
  distanceMeters: number;
  distanceMeasured: boolean;
  withinRadius: boolean;
  gpsAccurateEnough: boolean;
  qrMatched: boolean;
  attendanceStatus: AttendanceStatus;
  warnings: string[];
  rejectionReason: string | null;
}

export function sanitizeSelfieProofDataUrl(raw?: string | null): {
  valid: boolean;
  normalized: string | null;
  error?: string;
} {
  if (!raw || !String(raw).trim()) {
    return { valid: true, normalized: null };
  }
  const trimmed = String(raw).trim();
  if (!/^data:image\/(jpeg|jpg|png|webp);base64,[A-Za-z0-9+/=]+$/i.test(trimmed)) {
    return {
      valid: false,
      normalized: null,
      error: 'Format foto selfie tidak valid. Gunakan JPG, PNG, atau WebP.',
    };
  }
  if (trimmed.length > 1_800_000) {
    return {
      valid: false,
      normalized: null,
      error: 'Ukuran foto selfie terlalu besar setelah dikompresi (maks. ~1,3 MB).',
    };
  }
  return { valid: true, normalized: trimmed };
}

export const DAILY_ATTENDANCE_MIN_MINUTES = 6 * 60; // 06:00
export const DAILY_ATTENDANCE_MAX_MINUTES = 24 * 60; // 24:00
export const MAX_JOURNAL_UNLOCK_COUNT = 3;

export function normalizeHHmmInput(raw: string): string {
  const cleaned = String(raw ?? '').trim().replace(/\./g, ':');
  const match = /^(\d{1,2}):(\d{1,2})(?::\d{1,2})?$/.exec(cleaned);
  if (!match) return cleaned;
  const h = Number(match[1]);
  const m = Number(match[2]);
  if (h > 24 || m > 59 || (h === 24 && m > 0)) return cleaned;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

export function evaluateDailyAttendanceTimeWindow(hhmm: string): {
  valid: boolean;
  minutes: number;
  error: string | null;
} {
  const normalized = normalizeHHmmInput(hhmm);
  const match = /^(\d{2}):(\d{2})$/.exec(normalized);
  if (!match) {
    return {
      valid: false,
      minutes: 0,
      error: 'Format jam absen tidak valid (gunakan HH:mm).',
    };
  }
  const hours = Number(match[1]);
  const mins = Number(match[2]);
  if (hours > 24 || mins > 59 || (hours === 24 && mins > 0)) {
    return {
      valid: false,
      minutes: 0,
      error: 'Jam absen tidak valid (batas maksimal 24:00).',
    };
  }
  const total = hours * 60 + mins;
  if (total < DAILY_ATTENDANCE_MIN_MINUTES || total > DAILY_ATTENDANCE_MAX_MINUTES) {
    return {
      valid: false,
      minutes: total,
      error: 'Absen harian hanya dibuka pukul 06:00–24:00 WITA.',
    };
  }
  return { valid: true, minutes: total, error: null };
}

export function getEffectiveAttendanceStatus(
  record: AttendanceRecord,
  referenceDate?: string
): AttendanceStatus {
  if (
    referenceDate &&
    record.date < referenceDate &&
    record.checkInTime &&
    !record.checkOutTime &&
    (record.attendanceStatus === 'Hadir' ||
      record.attendanceStatus === 'Terlambat' ||
      record.attendanceStatus === 'Tugas Luar')
  ) {
    return 'Alpa';
  }
  return record.attendanceStatus;
}

export function evaluateGpsCheckIn(input: GpsCheckInInput): GpsCheckInEvaluation {
  const hasValidCoords =
    typeof input.studentLat === 'number' &&
    Number.isFinite(input.studentLat) &&
    typeof input.studentLng === 'number' &&
    Number.isFinite(input.studentLng);
  const distanceMeters = hasValidCoords
    ? calculateHaversineDistanceMeters(
        input.studentLat as number,
        input.studentLng as number,
        input.locationLat,
        input.locationLng
      )
    : 0;
  const effectiveRadiusMeters = Math.min(
    MAX_ATTENDANCE_RADIUS_METERS,
    Math.max(10, Math.round(Number(input.radiusMeters) || 150))
  );
  const withinRadius = hasValidCoords && distanceMeters <= effectiveRadiusMeters;
  const gpsAccurateEnough = hasValidCoords && input.gpsAccuracyMeters <= input.maxGpsAccuracyMeters;
  const attendanceType: AttendanceType = input.attendanceType ?? 'praktek_ditempat';
  const dailyWindow = evaluateDailyAttendanceTimeWindow(input.checkInTime);

  if (attendanceType === 'tugas_luar') {
    if (!dailyWindow.valid) {
      return {
        allowed: false,
        distanceMeters,
        distanceMeasured: hasValidCoords,
        withinRadius,
        gpsAccurateEnough,
        qrMatched: true,
        attendanceStatus: 'Belum Absen',
        warnings: [],
        rejectionReason: dailyWindow.error,
      };
    }
    const cleanDetail = (input.externalTaskDetail ?? '').trim();
    if (cleanDetail.length < 5) {
      return {
        allowed: false,
        distanceMeters,
        distanceMeasured: hasValidCoords,
        withinRadius,
        gpsAccurateEnough,
        qrMatched: true,
        attendanceStatus: 'Belum Absen',
        warnings: [],
        rejectionReason: 'Keterangan kegiatan tugas luar (atau alasan GPS error/offline) wajib diisi minimal 5 karakter.',
      };
    }
    const requiresSelfie =
      Boolean(input.isOfflineFallback) || Boolean(input.gpsErrorFallback) || !hasValidCoords;
    const selfieCheck = sanitizeSelfieProofDataUrl(input.photoProofUrl);
    if (!selfieCheck.valid) {
      return {
        allowed: false,
        distanceMeters,
        distanceMeasured: hasValidCoords,
        withinRadius,
        gpsAccurateEnough,
        qrMatched: true,
        attendanceStatus: 'Belum Absen',
        warnings: [],
        rejectionReason: selfieCheck.error || 'Format foto selfie tidak valid.',
      };
    }
    const hasSelfieProof = Boolean(selfieCheck.normalized || input.photoProofName?.trim());
    if (requiresSelfie && !hasSelfieProof) {
      return {
        allowed: false,
        distanceMeters,
        distanceMeasured: hasValidCoords,
        withinRadius,
        gpsAccurateEnough,
        qrMatched: true,
        attendanceStatus: 'Belum Absen',
        warnings: [],
        rejectionReason:
          'Untuk absen Tugas Luar saat offline atau GPS bermasalah, wajib melampirkan foto selfie dan keterangan minimal 5 karakter.',
      };
    }
    const tlWarnings: string[] = [];
    if (!hasValidCoords) {
      tlWarnings.push('Koordinat GPS tidak tersedia; bukti foto selfie dilampirkan untuk verifikasi pembimbing.');
    }
    if (input.isOfflineFallback) {
      tlWarnings.push('Absen dicatat dalam mode offline menggunakan foto selfie dan keterangan.');
    }
    return {
      allowed: true,
      distanceMeters,
      distanceMeasured: hasValidCoords,
      withinRadius,
      gpsAccurateEnough,
      qrMatched: true,
      attendanceStatus: 'Tugas Luar',
      warnings: tlWarnings,
      rejectionReason: null,
    };
  }

  const qrMatched =
    !input.requireDynamicQr ||
    (Boolean(input.providedQrCode) &&
      input.providedQrCode?.trim().toUpperCase() ===
        input.expectedQrCode?.trim().toUpperCase());

  const warnings: string[] = [];

  if (!hasValidCoords) {
    return {
      allowed: false,
      distanceMeters: 0,
      distanceMeasured: false,
      withinRadius: false,
      gpsAccurateEnough: false,
      qrMatched,
      attendanceStatus: 'Belum Absen',
      warnings,
      rejectionReason:
        'Lokasi GPS belum terbaca. Jika GPS error atau sedang offline, gunakan alternatif Absen Tugas Luar dengan melampirkan foto selfie dan keterangan.',
    };
  }

  if (!input.hasActiveSchedule) {
    return {
      allowed: false,
      distanceMeters,
      distanceMeasured: true,
      withinRadius,
      gpsAccurateEnough,
      qrMatched,
      attendanceStatus: 'Belum dijadwalkan',
      warnings,
      rejectionReason: 'Tidak ada jadwal praktik aktif pada tanggal ini.',
    };
  }

  const normalizedStart = normalizeHHmmInput(input.scheduledStartTime);
  const normalizedCheckIn = normalizeHHmmInput(input.checkInTime);
  const startMins = timeToMinutes(normalizedStart);
  let actualMins = timeToMinutes(normalizedCheckIn);
  // Handle early morning check-in before a 00:xx shift or late night check-in before early morning shift
  if (startMins < 180 && actualMins > 1200) {
    actualMins -= 1440;
  }
  const earliestAllowedMins = startMins - 60;
  const latestAllowedMins = startMins + 180;
  if (!dailyWindow.valid) {
    const windowReason =
      actualMins < earliestAllowedMins && actualMins >= 0 && actualMins < DAILY_ATTENDANCE_MIN_MINUTES
        ? `Absen harian dibuka pukul 06:00–24:00 WITA dan mulai 1 jam sebelum jadwal masuk (${formatMinutesToHHmm(earliestAllowedMins)}). (Waktu tercatat sistem: ${normalizedCheckIn} WITA)`
        : dailyWindow.error;
    return {
      allowed: false,
      distanceMeters,
      distanceMeasured: true,
      withinRadius,
      gpsAccurateEnough,
      qrMatched,
      attendanceStatus: 'Belum Absen',
      warnings,
      rejectionReason: windowReason,
    };
  }

  if (actualMins < earliestAllowedMins) {
    return {
      allowed: false,
      distanceMeters,
      distanceMeasured: true,
      withinRadius,
      gpsAccurateEnough,
      qrMatched,
      attendanceStatus: 'Belum Absen',
      warnings,
      rejectionReason: `Absen masuk baru dapat dilakukan maksimal 1 jam sebelum jadwal masuk (${formatMinutesToHHmm(earliestAllowedMins)}).`,
    };
  }

  if (actualMins > latestAllowedMins) {
    return {
      allowed: false,
      distanceMeters,
      distanceMeasured: true,
      withinRadius,
      gpsAccurateEnough,
      qrMatched,
      attendanceStatus: 'Belum Absen',
      warnings,
      rejectionReason: `Batas waktu absen masuk maksimal 3 jam setelah jadwal masuk (${formatMinutesToHHmm(latestAllowedMins)}) telah terlewati.`,
    };
  }

  if (!withinRadius) {
    return {
      allowed: false,
      distanceMeters,
      distanceMeasured: true,
      withinRadius,
      gpsAccurateEnough,
      qrMatched,
      attendanceStatus: 'Belum Absen',
      warnings,
      rejectionReason: `Posisi berada ${distanceMeters}m di luar batas zona radius maksimal (${effectiveRadiusMeters}m). Tidak dapat melakukan absen.`,
    };
  }

  if (!qrMatched) {
    return {
      allowed: false,
      distanceMeters,
      distanceMeasured: true,
      withinRadius,
      gpsAccurateEnough,
      qrMatched,
      attendanceStatus: 'Belum Absen',
      warnings,
      rejectionReason: 'Scan QR / Barcode dari Admin Tempat Praktik wajib valid.',
    };
  }

  const isLate = actualMins > startMins + input.lateGraceMinutes;

  return {
    allowed: true,
    distanceMeters,
    distanceMeasured: true,
    withinRadius,
    gpsAccurateEnough,
    qrMatched,
    attendanceStatus: isLate ? 'Terlambat' : 'Hadir',
    warnings,
    rejectionReason: null,
  };
}

export interface GpsCheckOutEvaluation {
  allowed: boolean;
  requiresOvertimeConfirmation: boolean;
  checkOutStatus: CheckOutTimingStatus | null;
  verdict: CheckOutTimingStatus | 'Belum Boleh Pulang';
  overtimeMinutes: number;
  note: string;
  rejectionReason: string | null;
}

/**
 * Evaluates check-out time against scheduled shift endTime:
 * - Praktek di tempat:
 *   - Earliest allowed: 3 hours (180m) before endTime -> recorded as 'Pulang Mendahului'
 *   - On-time window: [endTime, endTime + 60m] -> 'Tepat Waktu'
 *   - > 1 hour (60m) after endTime until 24:00 -> requires confirmOvertime ('Lembur')
 * - Tugas Luar: allowed anytime -> 'Tugas Luar'
 */
export function evaluateGpsCheckOut(params: {
  checkOutTime: string;
  scheduledStartTime: string;
  scheduledEndTime: string;
  attendanceType?: AttendanceType;
  confirmOvertime?: boolean;
}): GpsCheckOutEvaluation {
  const dailyWindow = evaluateDailyAttendanceTimeWindow(params.checkOutTime);
  if (!dailyWindow.valid) {
    const reason = dailyWindow.error || 'Absen pulang hanya dibuka pukul 06:00–24:00.';
    return {
      allowed: false,
      requiresOvertimeConfirmation: false,
      checkOutStatus: null,
      verdict: 'Belum Boleh Pulang',
      overtimeMinutes: 0,
      note: reason,
      rejectionReason: reason,
    };
  }

  if (params.attendanceType === 'tugas_luar') {
    return {
      allowed: true,
      requiresOvertimeConfirmation: false,
      checkOutStatus: 'Tugas Luar',
      verdict: 'Tugas Luar',
      overtimeMinutes: 0,
      note: `Check-out Tugas Luar tercatat pukul ${params.checkOutTime}.`,
      rejectionReason: null,
    };
  }

  const startM = timeToMinutes(params.scheduledStartTime);
  let endM = timeToMinutes(params.scheduledEndTime);
  let outM = timeToMinutes(params.checkOutTime);

  // Overnight shift (e.g. 22:00 - 06:00)
  if (endM <= startM) {
    endM += 24 * 60;
    if (outM < startM) {
      outM += 24 * 60;
    }
  }

  const earliestOutM = endM - 180;
  const latestRegularOutM = endM + 60;

  if (outM < earliestOutM) {
    const reason = `Absen pulang maksimal dimulai 3 jam sebelum jam pulang shift (${formatMinutesToHHmm(earliestOutM)}).`;
    return {
      allowed: false,
      requiresOvertimeConfirmation: false,
      checkOutStatus: null,
      verdict: 'Belum Boleh Pulang',
      overtimeMinutes: 0,
      note: reason,
      rejectionReason: reason,
    };
  }

  if (outM < endM) {
    return {
      allowed: true,
      requiresOvertimeConfirmation: false,
      checkOutStatus: 'Pulang Mendahului',
      verdict: 'Pulang Mendahului',
      overtimeMinutes: 0,
      note: `Check-out ${params.checkOutTime} tercatat Pulang Mendahului (${endM - outM} menit sebelum ${params.scheduledEndTime}).`,
      rejectionReason: null,
    };
  }

  if (outM <= latestRegularOutM) {
    return {
      allowed: true,
      requiresOvertimeConfirmation: false,
      checkOutStatus: 'Tepat Waktu',
      verdict: 'Tepat Waktu',
      overtimeMinutes: 0,
      note: `Check-out ${params.checkOutTime} tercatat Pulang Tepat Waktu (batas reguler s.d. ${formatMinutesToHHmm(latestRegularOutM)}).`,
      rejectionReason: null,
    };
  }

  const overtimeMinutes = outM - endM;
  if (!params.confirmOvertime) {
    const reason = `Waktu pulang (${params.checkOutTime}) melewati batas maksimal 1 jam setelah jam pulang (${formatMinutesToHHmm(latestRegularOutM)}). Konfirmasikan lembur untuk melanjutkan check-out.`;
    return {
      allowed: false,
      requiresOvertimeConfirmation: true,
      checkOutStatus: 'Lembur',
      verdict: 'Lembur',
      overtimeMinutes,
      note: reason,
      rejectionReason: reason,
    };
  }

  return {
    allowed: true,
    requiresOvertimeConfirmation: false,
    checkOutStatus: 'Lembur',
    verdict: 'Lembur',
    overtimeMinutes,
    note: `Check-out Lembur tercatat pukul ${params.checkOutTime} (+${overtimeMinutes} menit dari jam pulang ${params.scheduledEndTime}).`,
    rejectionReason: null,
  };
}

/**
 * Validates external Drive / social media photo evidence URLs (blocks javascript:, data:, etc.).
 */
export function sanitizeExternalHttpUrl(raw: string | null | undefined): {
  valid: boolean;
  normalized: string | null;
  error?: string;
} {
  const trimmed = (raw ?? '').trim();
  if (!trimmed) {
    return { valid: true, normalized: null };
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return {
        valid: false,
        normalized: null,
        error: 'Link bukti foto harus menggunakan protokol https:// atau http://.',
      };
    }
    return { valid: true, normalized: parsed.toString() };
  } catch {
    return {
      valid: false,
      normalized: null,
      error: 'Format link bukti foto tidak valid. Contoh: https://drive.google.com/...',
    };
  }
}

/**
 * Validates profile photo payloads: accepts null/empty (remove), safe compressed image data URLs (PNG/JPEG/WebP), or https:// URLs.
 */
export function validateAvatarImageUrl(raw: string | null | undefined): {
  valid: boolean;
  normalized: string | null;
  error?: string;
} {
  const trimmed = (raw ?? '').trim();
  if (!trimmed) {
    return { valid: true, normalized: null };
  }
  if (/^data:image\/(png|jpeg|jpg|webp);base64,[A-Za-z0-9+/=]+$/i.test(trimmed)) {
    if (trimmed.length > 480_000) {
      return {
        valid: false,
        normalized: null,
        error: 'Ukuran foto profil terlalu besar. Maksimal sekitar 350 KB.',
      };
    }
    return { valid: true, normalized: trimmed };
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:') {
      return {
        valid: false,
        normalized: null,
        error: 'URL foto profil harus menggunakan protokol https:// atau unggah file gambar langsung.',
      };
    }
    return { valid: true, normalized: parsed.toString() };
  } catch {
    return {
      valid: false,
      normalized: null,
      error: 'Format foto profil tidak valid. Gunakan file JPG/PNG/WebP atau tautan https://.',
    };
  }
}

export function validatePublicAttachmentLink(
  rawUrl: string | null | undefined,
  options?: { required?: boolean; label?: string }
): { valid: boolean; normalized: string | null; error?: string } {
  const label = options?.label ?? 'Link lampiran Google Drive / Media Sosial';
  const trimmed = (rawUrl ?? '').trim();
  if (!trimmed) {
    if (options?.required) {
      return {
        valid: false,
        normalized: null,
        error: `${label} wajib diisi (gunakan link Google Drive akses publik atau media sosial).`,
      };
    }
    return { valid: true, normalized: null };
  }
  const checked = sanitizeExternalHttpUrl(trimmed);
  if (!checked.valid || !checked.normalized) {
    return {
      valid: false,
      normalized: null,
      error:
        checked.error ||
        `${label} harus berupa tautan publik diawali https:// atau http://.`,
    };
  }
  return { valid: true, normalized: checked.normalized };
}

/**
 * Evaluates H-1 rule for Izin and same-day allowance for Sakit.
 */
export function evaluateLeaveOrSickRequest(params: {
  kind: 'izin' | 'sakit';
  targetDate: string;
  submittedDate: string;
  attachmentName: string;
  attachmentUrl?: string | null;
  reason: string;
}): {
  valid: boolean;
  isLateRequest: boolean;
  initialStatus: LeaveOrSickRequest['status'];
  error: string | null;
  normalizedUrl: string | null;
  resolvedAttachmentName: string;
} {
  const urlCheck = validatePublicAttachmentLink(params.attachmentUrl, {
    required: false,
    label: 'Link surat izin/sakit (Google Drive/Sosmed)',
  });
  if (!urlCheck.valid) {
    return {
      valid: false,
      isLateRequest: false,
      initialStatus: 'Revision Required',
      error: urlCheck.error || 'Link lampiran surat tidak valid.',
      normalizedUrl: null,
      resolvedAttachmentName: params.attachmentName.trim(),
    };
  }

  const resolvedAttachmentName =
    params.attachmentName.trim() ||
    (urlCheck.normalized
      ? urlCheck.normalized.includes('drive.google.com')
        ? 'Lampiran Google Drive'
        : 'Tautan Lampiran Publik'
      : '');

  if (!params.targetDate) {
    return {
      valid: false,
      isLateRequest: false,
      initialStatus: 'Draft',
      error: 'Tanggal praktik yang ditinggalkan wajib dipilih.',
      normalizedUrl: urlCheck.normalized,
      resolvedAttachmentName,
    };
  }
  if (!params.reason.trim() || params.reason.trim().length < 5) {
    return {
      valid: false,
      isLateRequest: false,
      initialStatus: 'Draft',
      error: 'Alasan pengajuan wajib diisi minimal 5 karakter.',
      normalizedUrl: urlCheck.normalized,
      resolvedAttachmentName,
    };
  }
  if (!resolvedAttachmentName && !urlCheck.normalized) {
    return {
      valid: false,
      isLateRequest: false,
      initialStatus: 'Revision Required',
      error:
        'Link Google Drive (akses publik) / Media Sosial atau nama lampiran surat wajib diisi.',
      normalizedUrl: null,
      resolvedAttachmentName: '',
    };
  }

  const target = new Date(`${params.targetDate}T00:00:00Z`).getTime();
  const submitted = new Date(`${params.submittedDate}T00:00:00Z`).getTime();
  const diffDays = Math.round((target - submitted) / (1000 * 60 * 60 * 24));

  if (params.kind === 'izin') {
    if (diffDays < 0) {
      return {
        valid: false,
        isLateRequest: true,
        initialStatus: 'Late Submission',
        error: 'Izin terencana tidak dapat diajukan untuk tanggal yang sudah lewat.',
        normalizedUrl: urlCheck.normalized,
        resolvedAttachmentName,
      };
    }
    const isLateRequest = diffDays < 1;
    return {
      valid: true,
      isLateRequest,
      initialStatus: isLateRequest ? 'Late Submission' : 'Waiting Verification',
      error: null,
      normalizedUrl: urlCheck.normalized,
      resolvedAttachmentName,
    };
  }

  // Sakit can be submitted same-day (diffDays >= 0) or within 1 day retroactive if emergency
  if (diffDays < -1) {
    return {
      valid: true,
      isLateRequest: true,
      initialStatus: 'Late Submission',
      error: null,
      normalizedUrl: urlCheck.normalized,
      resolvedAttachmentName,
    };
  }

  return {
    valid: true,
    isLateRequest: false,
    initialStatus: 'Waiting Verification',
    error: null,
    normalizedUrl: urlCheck.normalized,
    resolvedAttachmentName,
  };
}

export interface AttendanceSummaryMetrics {
  hadir: number;
  terlambat: number;
  tugasLuar: number;
  izin: number;
  sakit: number;
  alpa: number;
  totalDays: number;
  effectiveDenominator: number;
  attendancePercentage: number;
  onTimePercentage: number;
}

export function calculateAttendanceSummary(
  records: AttendanceRecord[],
  options: {
    countLateAsPresent: boolean;
    excludeExcusedFromDenominator: boolean;
    referenceDate?: string;
  }
): AttendanceSummaryMetrics {
  let hadir = 0;
  let terlambat = 0;
  let tugasLuar = 0;
  let izin = 0;
  let sakit = 0;
  let alpa = 0;

  for (const rec of records) {
    const status = getEffectiveAttendanceStatus(rec, options.referenceDate);
    if (status === 'Hadir') hadir++;
    else if (status === 'Terlambat') terlambat++;
    else if (status === 'Tugas Luar') tugasLuar++;
    else if (status === 'Izin') izin++;
    else if (status === 'Sakit') sakit++;
    else if (status === 'Alpa') alpa++;
  }

  const totalScheduled = hadir + terlambat + tugasLuar + izin + sakit + alpa;
  const effectiveDenominator = options.excludeExcusedFromDenominator
    ? Math.max(0, totalScheduled - izin - sakit)
    : totalScheduled;

  const presentCount =
    (options.countLateAsPresent ? hadir + terlambat : hadir) + tugasLuar;
  const attendancePercentage =
    effectiveDenominator > 0
      ? Math.round((presentCount / effectiveDenominator) * 1000) / 10
      : 0;

  const attendedDays = hadir + terlambat + tugasLuar;
  const onTimePercentage =
    attendedDays > 0
      ? Math.round(((hadir + tugasLuar) / attendedDays) * 1000) / 10
      : 0;

  return {
    hadir,
    terlambat,
    tugasLuar,
    izin,
    sakit,
    alpa,
    totalDays: totalScheduled,
    effectiveDenominator,
    attendancePercentage,
    onTimePercentage,
  };
}

export interface CompetencyAverageResult {
  sikap: number;
  disiplin: number;
  keterampilan: number;
  inisiatif: number;
  overall: number;
  count: number;
}

export function computeCompetencyAverages(
  validations: AttendanceValidation[]
): CompetencyAverageResult {
  if (validations.length === 0) {
    return {
      sikap: 0,
      disiplin: 0,
      keterampilan: 0,
      inisiatif: 0,
      overall: 0,
      count: 0,
    };
  }

  let sikap = 0;
  let disiplin = 0;
  let keterampilan = 0;
  let inisiatif = 0;

  for (const v of validations) {
    sikap += v.scores.sikap;
    disiplin += v.scores.disiplin;
    keterampilan += v.scores.keterampilan;
    inisiatif += v.scores.inisiatif;
  }

  const n = validations.length;
  const avgSikap = Math.round((sikap / n) * 10) / 10;
  const avgDisiplin = Math.round((disiplin / n) * 10) / 10;
  const avgKeterampilan = Math.round((keterampilan / n) * 10) / 10;
  const avgInisiatif = Math.round((inisiatif / n) * 10) / 10;
  const overall =
    Math.round(((avgSikap + avgDisiplin + avgKeterampilan + avgInisiatif) / 4) * 10) /
    10;

  return {
    sikap: avgSikap,
    disiplin: avgDisiplin,
    keterampilan: avgKeterampilan,
    inisiatif: avgInisiatif,
    overall,
    count: n,
  };
}

const WARNING_TRANSITIONS: Record<WarningStatus, WarningStatus[]> = {
  New: ['Assigned', 'In Progress', 'Resolved', 'Closed'],
  Assigned: ['In Progress', 'Waiting Response', 'Resolved', 'Closed'],
  'In Progress': ['Waiting Response', 'Resolved', 'Closed'],
  'Waiting Response': ['In Progress', 'Resolved', 'Closed'],
  Resolved: ['Closed', 'In Progress'],
  Closed: ['In Progress'],
};

export function canTransitionWarningStatus(
  from: WarningStatus,
  to: WarningStatus
): boolean {
  if (from === to) return true;
  return WARNING_TRANSITIONS[from]?.includes(to) ?? false;
}

export function detectAutomaticWarnings(params: {
  students: Student[];
  placements: StudentPlacement[];
  schedules: PracticeSchedule[];
  attendance: AttendanceRecord[];
  journals: DailyJournal[];
  validations: AttendanceValidation[];
  existingWarnings: WarningItem[];
  settings: SystemSettings;
  referenceDate: string;
}): Omit<WarningItem, 'id' | 'createdAt' | 'updatedAt'>[] {
  const newWarnings: Omit<WarningItem, 'id' | 'createdAt' | 'updatedAt'>[] = [];
  const hasOpenCategory = (studentId: string, category: string) =>
    params.existingWarnings.some(
      (w) =>
        w.studentId === studentId &&
        w.category === category &&
        w.status !== 'Resolved' &&
        w.status !== 'Closed'
    );

  for (const student of params.students) {
    const placement = params.placements.find(
      (p) => p.studentId === student.id && p.status === 'Aktif'
    );
    if (!placement) continue;

    const studentAtt = params.attendance
      .filter((a) => a.studentId === student.id)
      .sort((a, b) => a.date.localeCompare(b.date));

    // 1. Late >= threshold (un-checked-out past dates become Alpa)
    const lateCount = studentAtt.filter(
      (a) => getEffectiveAttendanceStatus(a, params.referenceDate) === 'Terlambat'
    ).length;
    if (
      lateCount >= params.settings.lateRepeatThreshold &&
      !hasOpenCategory(student.id, 'Keterlambatan berulang')
    ) {
      newWarnings.push({
        studentId: student.id,
        locationId: placement.locationId,
        teacherId: student.teacherId,
        priority: 'High',
        category: 'Keterlambatan berulang',
        title: `Terlambat ${lateCount}x pada periode praktik`,
        description: `${student.name} tercatat terlambat sebanyak ${lateCount} kali (batas toleransi: ${params.settings.lateRepeatThreshold}x).`,
        source: 'Otomatis',
        status: 'New',
        followUpNotes: '',
        studentResponse: null,
      });
    }

    // 2. Consecutive Alpa >= threshold (including past dates without check-out)
    let maxConsecutiveAlpa = 0;
    let streak = 0;
    for (const a of studentAtt) {
      if (getEffectiveAttendanceStatus(a, params.referenceDate) === 'Alpa') {
        streak++;
        if (streak > maxConsecutiveAlpa) maxConsecutiveAlpa = streak;
      } else {
        streak = 0;
      }
    }
    if (
      maxConsecutiveAlpa >= params.settings.consecutiveAlpaThreshold &&
      !hasOpenCategory(student.id, 'Risiko kedisiplinan')
    ) {
      newWarnings.push({
        studentId: student.id,
        locationId: placement.locationId,
        teacherId: student.teacherId,
        priority: 'Critical',
        category: 'Risiko kedisiplinan',
        title: `Alpa ${maxConsecutiveAlpa} hari berturut-turut`,
        description: `${student.name} tidak hadir tanpa keterangan / tidak absen pulang (Alpa) ${maxConsecutiveAlpa} hari berturut-turut.`,
        source: 'Otomatis',
        status: 'New',
        followUpNotes: '',
        studentResponse: null,
      });
    }

    // 3. Check-in without check-out on past dates -> converted to Alpa
    const incompletePast = studentAtt.filter(
      (a) => a.date < params.referenceDate && a.checkInTime && !a.checkOutTime
    );
    if (
      incompletePast.length > 0 &&
      !hasOpenCategory(student.id, 'Absensi tidak lengkap')
    ) {
      newWarnings.push({
        studentId: student.id,
        locationId: placement.locationId,
        teacherId: student.teacherId,
        priority: 'Medium',
        category: 'Absensi tidak lengkap',
        title: `${incompletePast.length} absensi belum check-out`,
        description: `${student.name} melakukan check-in pada ${incompletePast[0].date} tanpa catatan check-out.`,
        source: 'Otomatis',
        status: 'New',
        followUpNotes: '',
        studentResponse: null,
      });
    }

    // 4. Low evaluation average (< 2.5)
    const attIds = new Set(studentAtt.map((a) => a.id));
    const studentVals = params.validations.filter((v) => attIds.has(v.attendanceId));
    const avg = computeCompetencyAverages(studentVals);
    if (
      avg.count > 0 &&
      avg.overall < 2.5 &&
      !hasOpenCategory(student.id, 'Kompetensi perlu bimbingan')
    ) {
      newWarnings.push({
        studentId: student.id,
        locationId: placement.locationId,
        teacherId: student.teacherId,
        priority: 'High',
        category: 'Kompetensi perlu bimbingan',
        title: `Skor evaluasi industri rendah (${avg.overall}/5)`,
        description: `Rata-rata penilaian mentor industri untuk ${student.name} berada di bawah standar (${avg.overall}/5).`,
        source: 'Otomatis',
        status: 'New',
        followUpNotes: '',
        studentResponse: null,
      });
    }
  }

  return newWarnings;
}

export {
  APP_CHANGELOG,
  APP_INSTITUTION,
  APP_LAST_UPDATED_ISO,
  APP_LAST_UPDATED_LABEL,
  APP_NAME,
  APP_PROGRAM,
  APP_VERSION,
  DEVELOPER_TEAM,
} from './appInfo.ts';
export const DEFAULT_TEMP_PASSWORD = 'hits2026';

export interface PasswordStrengthReport {
  valid: boolean;
  error: string | null;
  score: 0 | 1 | 2 | 3 | 4;
  label: 'Sangat Lemah' | 'Lemah' | 'Cukup' | 'Kuat' | 'Sangat Kuat';
  checks: {
    minLength: boolean;
    hasLower: boolean;
    hasUpper: boolean;
    hasDigit: boolean;
    hasSymbol: boolean;
  };
}

export function evaluatePasswordStrength(password: string): PasswordStrengthReport {
  const value = String(password ?? '');
  const checks = {
    minLength: value.length >= 8,
    hasLower: /[a-z]/.test(value),
    hasUpper: /[A-Z]/.test(value),
    hasDigit: /[0-9]/.test(value),
    hasSymbol: /[^A-Za-z0-9]/.test(value),
  };

  let error: string | null = null;
  if (!checks.minLength) {
    error = 'Kata sandi minimal 8 karakter.';
  } else if (!checks.hasUpper) {
    error = 'Kata sandi harus mengandung minimal 1 huruf besar (A–Z).';
  } else if (!checks.hasLower) {
    error = 'Kata sandi harus mengandung minimal 1 huruf kecil (a–z).';
  } else if (!checks.hasDigit) {
    error = 'Kata sandi harus mengandung minimal 1 angka (0–9).';
  }

  const coreCount =
    Number(checks.minLength) +
    Number(checks.hasLower) +
    Number(checks.hasUpper) +
    Number(checks.hasDigit);

  let score: 0 | 1 | 2 | 3 | 4 = 0;
  let label: PasswordStrengthReport['label'] = 'Sangat Lemah';
  if (!value) {
    score = 0;
    label = 'Sangat Lemah';
  } else if (coreCount <= 2) {
    score = 1;
    label = 'Lemah';
  } else if (coreCount === 3) {
    score = 2;
    label = 'Cukup';
  } else if (coreCount === 4 && (checks.hasSymbol || value.length >= 12)) {
    score = 4;
    label = 'Sangat Kuat';
  } else {
    score = 3;
    label = 'Kuat';
  }

  return {
    valid: error === null,
    error,
    score,
    label,
    checks,
  };
}

export function validateStrongPassword(
  password: string,
  fieldLabel = 'Kata sandi'
): string | null {
  const report = evaluatePasswordStrength(password);
  if (report.valid) return null;
  if (fieldLabel === 'Kata sandi') return report.error;
  return (report.error || 'Kata sandi tidak memenuhi syarat.').replace(
    /^Kata sandi/,
    fieldLabel
  );
}

export function normalizeStudentNik(raw: string | null | undefined): string {
  return String(raw ?? '').replace(/[^0-9]/g, '');
}

export function normalizeIdentityKey(raw: string | null | undefined): string {
  return String(raw ?? '').trim().replace(/\s+/g, '').toUpperCase();
}

export function validateStudentNik(
  raw: string | null | undefined,
  options?: { required?: boolean }
): { valid: boolean; normalized: string | null; error: string | null } {
  const trimmed = String(raw ?? '').trim();
  if (!trimmed) {
    if (options?.required) {
      return {
        valid: false,
        normalized: null,
        error: 'NIK siswa (16 digit angka) wajib diisi sebagai kunci unik anti-duplikat.',
      };
    }
    return { valid: true, normalized: null, error: null };
  }
  const hasInvalidChars = /[^\d\s.-]/.test(trimmed);
  const digitsOnly = normalizeStudentNik(trimmed);
  if (hasInvalidChars || digitsOnly.length !== 16) {
    return {
      valid: false,
      normalized: null,
      error: 'NIK siswa harus terdiri dari tepat 16 digit angka.',
    };
  }
  return { valid: true, normalized: digitsOnly, error: null };
}

export function matchesStudentSearchQuery(
  student: {
    name: string;
    nis: string;
    nik?: string | null;
    className: string;
    major: string;
  },
  query: string,
  extras?: {
    email?: string | null;
    phone?: string | null;
    locationName?: string | null;
    division?: string | null;
    teacherName?: string | null;
    adminName?: string | null;
  }
): boolean {
  const q = query.trim().toLowerCase();
  if (!q) return true;
  const qDigits = q.replace(/\D/g, '');
  const haystack = [
    student.name,
    student.nis,
    student.nik ?? '',
    student.className,
    student.major,
    extras?.email ?? '',
    extras?.phone ?? '',
    extras?.locationName ?? '',
    extras?.division ?? '',
    extras?.teacherName ?? '',
    extras?.adminName ?? '',
  ]
    .join(' ')
    .toLowerCase();
  if (haystack.includes(q)) return true;
  if (qDigits.length >= 4 && student.nik && student.nik.includes(qDigits)) return true;
  return false;
}

export const STUDENT_CLASS_LEVELS = ['X', 'XI', 'XII'] as const;
export type StudentClassLevel = (typeof STUDENT_CLASS_LEVELS)[number];

export const STUDENT_MAJOR_GROUPS = [
  'P1',
  'P2',
  'P3',
  'P4',
  'P5',
  'P6',
  'P7',
  'P8',
] as const;
export type StudentMajorGroup = (typeof STUDENT_MAJOR_GROUPS)[number];

export function formatStudentClassAndMajor(
  classLevel?: string | null,
  majorGroup?: string | null
): string {
  const cls = String(classLevel ?? '').trim();
  const maj = String(majorGroup ?? '').trim();
  if (cls && maj) return `${cls} ${maj}`;
  return cls || maj || 'XII P1';
}

export function formatAdminKeyCode(seq: number): string {
  const safeSeq = Number.isFinite(seq) && seq >= 1 ? Math.floor(seq) : 1;
  return `adminhits${String(safeSeq).padStart(4, '0')}`;
}

export function isCanonicalAdminKeyCode(raw: string | null | undefined): boolean {
  return /^adminhits\d{4,}$/i.test(String(raw ?? '').trim());
}

export function getNextAdminKeyCode(existingCodes: readonly (string | null | undefined)[]): string {
  let maxSeq = 0;
  for (const code of existingCodes) {
    const match = /^adminhits(\d{4,})$/i.exec(String(code ?? '').trim());
    if (match) {
      const parsed = Number.parseInt(match[1], 10);
      if (Number.isFinite(parsed) && parsed > maxSeq) {
        maxSeq = parsed;
      }
    }
  }
  return formatAdminKeyCode(maxSeq + 1);
}

export interface DefaultPlacementScheduleDraft {
  date: string;
  shiftName: string;
  startTime: string;
  endTime: string;
  isHoliday: boolean;
}

/**
 * Generates default daily schedules from startDate through endDate (inclusive),
 * applying the practice location's shift for Monday–Saturday and marking Sunday
 * (ISO weekday 7) as Libur / Off Duty.
 */
export function generateDefaultPlacementSchedules(input: {
  startDate: string;
  endDate: string;
  shiftName: string;
  startTime: string;
  endTime: string;
  maxDays?: number;
}): DefaultPlacementScheduleDraft[] {
  const maxDays = Math.min(366, Math.max(1, input.maxDays ?? 180));
  if (!/^\d{4}-\d{2}-\d{2}$/.test(input.startDate) || !/^\d{4}-\d{2}-\d{2}$/.test(input.endDate)) {
    return [];
  }
  const [sy, sm, sd] = input.startDate.split('-').map(Number);
  const [ey, em, ed] = input.endDate.split('-').map(Number);
  const cursor = new Date(Date.UTC(sy, sm - 1, sd));
  const end = new Date(Date.UTC(ey, em - 1, ed));
  if (end.getTime() < cursor.getTime()) return [];

  const rows: DefaultPlacementScheduleDraft[] = [];
  for (let i = 0; i < maxDays && cursor.getTime() <= end.getTime(); i++) {
    const yyyy = cursor.getUTCFullYear();
    const mm = String(cursor.getUTCMonth() + 1).padStart(2, '0');
    const dd = String(cursor.getUTCDate()).padStart(2, '0');
    const isoDate = `${yyyy}-${mm}-${dd}`;
    const isSunday = cursor.getUTCDay() === 0;
    rows.push({
      date: isoDate,
      shiftName: isSunday ? 'Libur / Off Duty' : input.shiftName,
      startTime: isSunday ? '00:00' : input.startTime,
      endTime: isSunday ? '00:00' : input.endTime,
      isHoliday: isSunday,
    });
    cursor.setUTCDate(cursor.getUTCDate() + 1);
  }
  return rows;
}

export function validateRegistrationFields(input: {
  name: string;
  email: string;
  phone: string;
  password: string;
  identityNumber?: string;
  nik?: string;
  className?: string;
  major?: string;
  role: RoleCode;
}): string | null {
  if (input.role === 'super_admin') {
    return 'Role Super Admin tidak tersedia melalui pendaftaran umum.';
  }
  if (input.name.trim().length < 3) {
    return 'Nama lengkap minimal 3 karakter.';
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(input.email.trim())) {
    return 'Format alamat email tidak valid.';
  }
  if (input.phone.replace(/\D/g, '').length < 9) {
    return 'Nomor HP minimal 9 digit angka.';
  }
  const cleanId = String(input.identityNumber ?? '').trim();
  if (input.role === 'siswa') {
    if (cleanId.length < 4) {
      return 'NIS siswa (kunci unik) wajib diisi minimal 4 karakter.';
    }
  } else if (input.role === 'guru') {
    if (cleanId.length < 4) {
      return 'NIP guru wajib diisi minimal 4 karakter.';
    }
  }
  // admin_industri gets auto-generated sequential key code (adminhits0001, dst.)
  if (input.role === 'siswa' && input.className !== undefined) {
    const cleanClass = input.className.trim().toUpperCase();
    if (!STUDENT_CLASS_LEVELS.includes(cleanClass as StudentClassLevel)) {
      return 'Pilih kelas siswa: X, XI, atau XII.';
    }
  }
  if (input.role === 'siswa' && input.major !== undefined) {
    const cleanMajor = input.major.trim().toUpperCase();
    if (!STUDENT_MAJOR_GROUPS.includes(cleanMajor as StudentMajorGroup)) {
      return 'Pilih jurusan siswa: P1 s.d. P8.';
    }
  }
  const passwordErr = validateStrongPassword(input.password, 'Kata sandi');
  if (passwordErr) {
    return passwordErr;
  }
  return null;
}

export function formatCsvExport(headers: string[], rows: (string | number)[][]): string {
  const escape = (cell: string | number) => {
    const str = String(cell ?? '');
    if (str.includes(',') || str.includes('"') || str.includes('\n')) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };
  return [headers.map(escape).join(','), ...rows.map((r) => r.map(escape).join(','))].join(
    '\n'
  );
}

export interface ParsedMonthlyScheduleRow {
  studentId: string;
  placementId: string;
  studentName: string;
  date: string;
  shiftName: string;
  startTime: string;
  endTime: string;
  taskRole: string;
  isHoliday: boolean;
}

export interface MonthlyScheduleParseResult {
  validRows: ParsedMonthlyScheduleRow[];
  errors: string[];
}

/**
 * Parses a monthly schedule CSV (delimiter , or ;) with columns:
 * NIS, Nama, Tanggal (YYYY-MM-DD), Shift, Jam Masuk (HH:mm), Jam Pulang (HH:mm), Peran Tugas, Libur (Ya/Tidak)
 */
export function parseMonthlyScheduleCsv(
  rawText: string,
  students: Student[],
  placements: StudentPlacement[],
  allowedStudentIds?: Set<string>
): MonthlyScheduleParseResult {
  const lines = rawText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  if (lines.length === 0) {
    return { validRows: [], errors: ['File jadwal kosong.'] };
  }

  const validRows: ParsedMonthlyScheduleRow[] = [];
  const errors: string[] = [];

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const delim = line.includes(';') && !line.includes(',') ? ';' : ',';
    const cols = line.split(delim).map((c) => c.trim().replace(/^"|"$/g, ''));

    // Skip header row
    if (
      i === 0 &&
      (cols[0]?.toLowerCase().includes('nis') ||
        cols[2]?.toLowerCase().includes('tanggal') ||
        cols[3]?.toLowerCase().includes('tanggal'))
    ) {
      continue;
    }

    if (cols.length < 6) {
      errors.push(`Baris ${i + 1}: kolom kurang (minimal 6 kolom: NIS, Nama, Tanggal, Shift, Jam Masuk, Jam Pulang).`);
      continue;
    }

    const hasLocationCol =
      cols.length >= 7 &&
      !/^\d{4}-\d{2}-\d{2}$/.test(cols[2] ?? '') &&
      /^\d{4}-\d{2}-\d{2}$/.test(cols[3] ?? '');

    const nisCol = cols[0] ?? '';
    const nameCol = cols[1] ?? '';
    const dateCol = hasLocationCol ? (cols[3] ?? '') : (cols[2] ?? '');
    const shiftCol = hasLocationCol ? (cols[4] ?? '') : (cols[3] ?? '');
    const startCol = hasLocationCol ? (cols[5] ?? '') : (cols[4] ?? '');
    const endCol = hasLocationCol ? (cols[6] ?? '') : (cols[5] ?? '');
    const taskCol = hasLocationCol ? (cols[7] ?? '') : (cols[6] ?? '');
    const holidayCol = hasLocationCol ? (cols[8] ?? '') : (cols[7] ?? '');

    const student = students.find(
      (s) =>
        s.nis.toLowerCase() === nisCol.toLowerCase() ||
        s.name.toLowerCase() === nameCol.toLowerCase()
    );

    if (!student) {
      errors.push(`Baris ${i + 1}: siswa "${nameCol || nisCol}" tidak ditemukan.`);
      continue;
    }

    if (allowedStudentIds && !allowedStudentIds.has(student.id)) {
      errors.push(
        `Baris ${i + 1}: siswa "${student.name}" tidak ditempatkan di lokasi Anda.`
      );
      continue;
    }

    const placement = placements.find(
      (p) => p.studentId === student.id && p.status === 'Aktif'
    );
    if (!placement) {
      errors.push(`Baris ${i + 1}: siswa "${student.name}" belum memiliki penempatan aktif.`);
      continue;
    }

    if (!/^\d{4}-\d{2}-\d{2}$/.test(dateCol)) {
      errors.push(`Baris ${i + 1}: format tanggal "${dateCol}" harus YYYY-MM-DD.`);
      continue;
    }

    const isHoliday =
      (holidayCol ?? '').toLowerCase() === 'ya' ||
      shiftCol.toLowerCase() === 'libur' ||
      shiftCol.toLowerCase() === 'off';

    if (!isHoliday && (!/^\d{2}:\d{2}$/.test(startCol) || !/^\d{2}:\d{2}$/.test(endCol))) {
      errors.push(
        `Baris ${i + 1}: format jam masuk/pulang ("${startCol}" - "${endCol}") harus HH:mm.`
      );
      continue;
    }

    validRows.push({
      studentId: student.id,
      placementId: placement.id,
      studentName: student.name,
      date: dateCol,
      shiftName: shiftCol || placement.shiftName,
      startTime: isHoliday ? '00:00' : startCol,
      endTime: isHoliday ? '00:00' : endCol,
      taskRole: taskCol || 'Front Office / Guest Service',
      isHoliday,
    });
  }

  return { validRows, errors };
}

export function generateMonthlyScheduleTemplateCsv(
  students: Student[],
  placements: StudentPlacement[],
  yearMonth: string,
  locations: PracticeLocation[] = []
): string {
  const headers = [
    'NIS',
    'Nama Siswa',
    'Tempat Praktik',
    'Tanggal',
    'Shift',
    'Jam Masuk',
    'Jam Pulang',
    'Peran Tugas',
    'Libur',
  ];
  const rows: (string | number)[][] = [];
  const sampleDays = ['01', '02', '03', '04', '05'];
  for (const stu of students) {
    const plc = placements.find((p) => p.studentId === stu.id && p.status === 'Aktif');
    if (!plc) continue;
    const locName = locations.find((l) => l.id === plc.locationId)?.name ?? plc.locationId;
    for (const day of sampleDays) {
      rows.push([
        stu.nis,
        stu.name,
        locName,
        `${yearMonth}-${day}`,
        plc.shiftName,
        plc.checkInStart,
        plc.checkOutEnd,
        'Front Office / Receptionist',
        'Tidak',
      ]);
    }
  }
  return formatCsvExport(headers, rows);
}

/**
 * Generates a full month of daily schedule rows for a student based on the practice location's shift & off-days.
 */
export function generateMonthlyLocationScheduleRows(params: {
  studentId: string;
  studentName: string;
  placementId: string;
  yearMonth: string; // YYYY-MM
  shiftName: string;
  startTime: string;
  endTime: string;
  taskRole: string;
  holidayWeekdays: number[]; // ISO weekdays 1=Mon..7=Sun
  holidayDates?: string[];
}): ParsedMonthlyScheduleRow[] {
  const [yStr, mStr] = params.yearMonth.split('-');
  const year = Number(yStr);
  const month = Number(mStr);
  if (!year || !month || month < 1 || month > 12) return [];

  const daysInMonth = new Date(Date.UTC(year, month, 0)).getUTCDate();
  const holidayDateSet = new Set(params.holidayDates ?? []);
  const holidayWeekdaySet = new Set(params.holidayWeekdays);
  const rows: ParsedMonthlyScheduleRow[] = [];

  for (let d = 1; d <= daysInMonth; d++) {
    const dateStr = `${yStr}-${mStr.padStart(2, '0')}-${String(d).padStart(2, '0')}`;
    const jsDay = new Date(`${dateStr}T12:00:00Z`).getUTCDay(); // 0=Sun..6=Sat
    const isoWeekday = jsDay === 0 ? 7 : jsDay; // 1=Mon..7=Sun
    const isHoliday = holidayWeekdaySet.has(isoWeekday) || holidayDateSet.has(dateStr);

    rows.push({
      studentId: params.studentId,
      placementId: params.placementId,
      studentName: params.studentName,
      date: dateStr,
      shiftName: isHoliday ? 'Libur' : params.shiftName,
      startTime: isHoliday ? '00:00' : params.startTime,
      endTime: isHoliday ? '00:00' : params.endTime,
      taskRole: isHoliday ? '-' : params.taskRole,
      isHoliday,
    });
  }

  return rows;
}

export function swapScheduleShifts(
  schedules: PracticeSchedule[],
  scheduleIdA: string,
  scheduleIdB: string
): PracticeSchedule[] | null {
  const a = schedules.find((s) => s.id === scheduleIdA);
  const b = schedules.find((s) => s.id === scheduleIdB);
  if (!a || !b || a.id === b.id) return null;

  return schedules.map((item) => {
    if (item.id === a.id) {
      return {
        ...item,
        shiftName: b.shiftName,
        startTime: b.startTime,
        endTime: b.endTime,
        taskRole: b.taskRole,
        isHoliday: b.isHoliday,
      };
    }
    if (item.id === b.id) {
      return {
        ...item,
        shiftName: a.shiftName,
        startTime: a.startTime,
        endTime: a.endTime,
        taskRole: a.taskRole,
        isHoliday: a.isHoliday,
      };
    }
    return item;
  });
}

export interface DatePeriodFilterOptions {
  mode: 'weekly' | 'monthly' | 'custom';
  referenceDate: string; // YYYY-MM-DD
  yearMonth: string; // YYYY-MM
  startDate?: string;
  endDate?: string;
}

export function resolveDatePeriodRange(options: DatePeriodFilterOptions): {
  rangeStart: string;
  rangeEnd: string;
} {
  let rangeStart = '';
  let rangeEnd = '';

  if (options.mode === 'weekly') {
    const ref = new Date(`${options.referenceDate}T12:00:00Z`);
    if (!Number.isNaN(ref.getTime())) {
      const jsDay = ref.getUTCDay(); // 0=Sun..6=Sat
      const diffToMon = jsDay === 0 ? -6 : 1 - jsDay;
      const mon = new Date(ref);
      mon.setUTCDate(ref.getUTCDate() + diffToMon);
      const sun = new Date(mon);
      sun.setUTCDate(mon.getUTCDate() + 6);
      rangeStart = mon.toISOString().slice(0, 10);
      rangeEnd = sun.toISOString().slice(0, 10);
    }
  } else if (options.mode === 'monthly') {
    const [yStr, mStr] = options.yearMonth.split('-');
    const y = Number(yStr);
    const m = Number(mStr);
    if (y && m) {
      const lastDay = new Date(Date.UTC(y, m, 0)).getUTCDate();
      rangeStart = `${yStr}-${mStr.padStart(2, '0')}-01`;
      rangeEnd = `${yStr}-${mStr.padStart(2, '0')}-${String(lastDay).padStart(2, '0')}`;
    }
  } else {
    rangeStart = options.startDate || options.referenceDate;
    rangeEnd = options.endDate || options.referenceDate;
    if (rangeStart && rangeEnd && rangeStart > rangeEnd) {
      const tmp = rangeStart;
      rangeStart = rangeEnd;
      rangeEnd = tmp;
    }
  }

  return { rangeStart, rangeEnd };
}

export function filterRecordsByPeriod<T extends { date: string }>(
  records: T[],
  options: DatePeriodFilterOptions
): { rangeStart: string; rangeEnd: string; items: T[] } {
  const { rangeStart, rangeEnd } = resolveDatePeriodRange(options);
  const items = records
    .filter((rec) => {
      if (rangeStart && rec.date < rangeStart) return false;
      if (rangeEnd && rec.date > rangeEnd) return false;
      return true;
    })
    .sort((a, b) => a.date.localeCompare(b.date));
  return { rangeStart, rangeEnd, items };
}

export function filterJournalsByPeriod(
  journals: DailyJournal[],
  options: DatePeriodFilterOptions
): { rangeStart: string; rangeEnd: string; items: DailyJournal[] } {
  return filterRecordsByPeriod(journals, options);
}

export function matchesRecapStakeholderFilters(params: {
  studentId: string;
  locationId: string;
  placementId?: string | null;
  studentFilter: string;
  teacherFilter: string;
  adminFilter: string;
  locationFilter: string;
  students: Student[];
  placements: StudentPlacement[];
  practiceAdmins: PracticeAdmin[];
}): boolean {
  if (params.studentFilter !== 'all' && params.studentId !== params.studentFilter) return false;
  if (params.locationFilter !== 'all' && params.locationId !== params.locationFilter) return false;

  const matchedPlacement =
    (params.placementId ? params.placements.find((p) => p.id === params.placementId) : undefined) ??
    params.placements.find(
      (p) => p.studentId === params.studentId && p.locationId === params.locationId
    ) ??
    params.placements.find((p) => p.studentId === params.studentId && p.status === 'Aktif');

  if (params.teacherFilter !== 'all') {
    const stu = params.students.find((s) => s.id === params.studentId);
    const resolvedTeacherId = matchedPlacement?.teacherId || stu?.teacherId || '';
    if (resolvedTeacherId !== params.teacherFilter) return false;
  }

  if (params.adminFilter !== 'all') {
    const selectedAdmin = params.practiceAdmins.find((a) => a.id === params.adminFilter);
    const matchesPlacementAdmin = matchedPlacement?.practiceAdminId === params.adminFilter;
    const matchesLocationAdmin = Boolean(
      selectedAdmin && selectedAdmin.locationId && selectedAdmin.locationId === params.locationId
    );
    if (!matchesPlacementAdmin && !matchesLocationAdmin) return false;
  }

  return true;
}

export function filterAttendanceByRecapCriteria(params: {
  records: AttendanceRecord[];
  students: Student[];
  placements: StudentPlacement[];
  practiceAdmins: PracticeAdmin[];
  studentFilter: string;
  teacherFilter: string;
  adminFilter: string;
  locationFilter: string;
  statusFilter: string;
  validationFilter: string;
  period: DatePeriodFilterOptions;
  today: string;
}): { rangeStart: string; rangeEnd: string; items: AttendanceRecord[] } {
  const preFiltered = params.records.filter((rec) => {
    const okStakeholder = matchesRecapStakeholderFilters({
      studentId: rec.studentId,
      locationId: rec.locationId,
      placementId: rec.placementId,
      studentFilter: params.studentFilter,
      teacherFilter: params.teacherFilter,
      adminFilter: params.adminFilter,
      locationFilter: params.locationFilter,
      students: params.students,
      placements: params.placements,
      practiceAdmins: params.practiceAdmins,
    });
    if (!okStakeholder) return false;
    if (params.statusFilter !== 'all') {
      const eff = getEffectiveAttendanceStatus(rec, params.today);
      if (eff !== params.statusFilter) return false;
    }
    if (params.validationFilter !== 'all' && rec.validationStatus !== params.validationFilter) {
      return false;
    }
    return true;
  });

  return filterRecordsByPeriod(preFiltered, params.period);
}

export interface AttendanceRecapSummary {
  total: number;
  hadir: number;
  terlambat: number;
  tugasLuar: number;
  izin: number;
  sakit: number;
  alpa: number;
  belumAbsen: number;
  belumDijadwalkan: number;
  valid: number;
  menungguValidasi: number;
  ditolak: number;
  overtimeMinutes: number;
}

export function summarizeAttendanceRecap(
  records: AttendanceRecord[],
  today: string
): AttendanceRecapSummary {
  const summary: AttendanceRecapSummary = {
    total: records.length,
    hadir: 0,
    terlambat: 0,
    tugasLuar: 0,
    izin: 0,
    sakit: 0,
    alpa: 0,
    belumAbsen: 0,
    belumDijadwalkan: 0,
    valid: 0,
    menungguValidasi: 0,
    ditolak: 0,
    overtimeMinutes: 0,
  };

  for (const rec of records) {
    const eff = getEffectiveAttendanceStatus(rec, today);
    switch (eff) {
      case 'Hadir':
        summary.hadir += 1;
        break;
      case 'Terlambat':
        summary.terlambat += 1;
        break;
      case 'Tugas Luar':
        summary.tugasLuar += 1;
        break;
      case 'Izin':
        summary.izin += 1;
        break;
      case 'Sakit':
        summary.sakit += 1;
        break;
      case 'Alpa':
        summary.alpa += 1;
        break;
      case 'Belum Absen':
        summary.belumAbsen += 1;
        break;
      case 'Belum dijadwalkan':
        summary.belumDijadwalkan += 1;
        break;
    }

    if (rec.validationStatus === 'Valid') summary.valid += 1;
    else if (rec.validationStatus === 'Ditolak') summary.ditolak += 1;
    else summary.menungguValidasi += 1;

    if (typeof rec.overtimeMinutes === 'number' && rec.overtimeMinutes > 0) {
      summary.overtimeMinutes += rec.overtimeMinutes;
    }
  }

  return summary;
}

export interface RecapSignatoryInfo {
  adminName: string;
  adminSubtitle: string;
  teacherName: string;
  teacherSubtitle: string;
}

export function resolveAttendanceSignatories(params: {
  records: AttendanceRecord[];
  students: Student[];
  placements: StudentPlacement[];
  teachers: Teacher[];
  practiceAdmins: PracticeAdmin[];
  locations: PracticeLocation[];
  teacherFilter: string;
  adminFilter: string;
  locationFilter: string;
}): RecapSignatoryInfo {
  // Resolve Admin Praktik signatory
  let matchedAdmins: PracticeAdmin[] = [];
  if (params.adminFilter !== 'all') {
    const found = params.practiceAdmins.find((a) => a.id === params.adminFilter);
    if (found) matchedAdmins = [found];
  } else {
    const adminIds = new Set<string>();
    const locIds = new Set<string>();
    if (params.locationFilter !== 'all') locIds.add(params.locationFilter);
    for (const rec of params.records) {
      locIds.add(rec.locationId);
      const plc =
        params.placements.find((p) => p.id === rec.placementId) ??
        params.placements.find((p) => p.studentId === rec.studentId && p.locationId === rec.locationId);
      if (plc?.practiceAdminId) adminIds.add(plc.practiceAdminId);
    }
    matchedAdmins = params.practiceAdmins.filter(
      (a) => adminIds.has(a.id) || (adminIds.size === 0 && locIds.has(a.locationId))
    );
    if (matchedAdmins.length === 0 && locIds.size > 0) {
      matchedAdmins = params.practiceAdmins.filter((a) => locIds.has(a.locationId));
    }
  }

  const singleLoc =
    params.locationFilter !== 'all'
      ? params.locations.find((l) => l.id === params.locationFilter)
      : (() => {
          const uniqueLocs = Array.from(new Set(params.records.map((r) => r.locationId)));
          return uniqueLocs.length === 1
            ? params.locations.find((l) => l.id === uniqueLocs[0])
            : undefined;
        })();

  let adminName = '....................................';
  let adminSubtitle = singleLoc?.name ?? 'Admin Tempat Praktik / Mitra Industri';
  if (matchedAdmins.length === 1) {
    const adm = matchedAdmins[0];
    const admLoc = params.locations.find((l) => l.id === adm.locationId);
    adminName = adm.name;
    adminSubtitle = [adm.position, admLoc?.name].filter(Boolean).join(' · ') || 'Admin Tempat Praktik';
  } else if (matchedAdmins.length > 1) {
    const names = Array.from(new Set(matchedAdmins.map((a) => a.name)));
    adminName = names.length <= 2 ? names.join(' / ') : `${names[0]} dkk.`;
    adminSubtitle = singleLoc?.name ?? 'Admin Tempat Praktik / Mitra Industri';
  }

  // Resolve Guru Pembimbing signatory
  let matchedTeachers: Teacher[] = [];
  if (params.teacherFilter !== 'all') {
    const found = params.teachers.find((t) => t.id === params.teacherFilter);
    if (found) matchedTeachers = [found];
  } else {
    const teacherIds = new Set<string>();
    for (const rec of params.records) {
      const plc = params.placements.find((p) => p.id === rec.placementId);
      const stu = params.students.find((s) => s.id === rec.studentId);
      const tid = plc?.teacherId || stu?.teacherId;
      if (tid) teacherIds.add(tid);
    }
    matchedTeachers = params.teachers.filter((t) => teacherIds.has(t.id));
  }

  let teacherName = '....................................';
  let teacherSubtitle = 'SMK Negeri 1 Kubutambahan';
  if (matchedTeachers.length === 1) {
    const tch = matchedTeachers[0];
    teacherName = tch.name;
    teacherSubtitle = tch.nip ? `NIP. ${tch.nip}` : tch.department || 'SMK Negeri 1 Kubutambahan';
  } else if (matchedTeachers.length > 1) {
    const names = Array.from(new Set(matchedTeachers.map((t) => t.name)));
    teacherName = names.length <= 2 ? names.join(' / ') : `${names[0]} dkk.`;
    teacherSubtitle = 'Guru Pembimbing · SMKN 1 Kubutambahan';
  }

  return {
    adminName,
    adminSubtitle,
    teacherName,
    teacherSubtitle,
  };
}

export function resolveJournalSignatories(params: {
  journals: DailyJournal[];
  students: Student[];
  placements: StudentPlacement[];
  teachers: Teacher[];
  practiceAdmins: PracticeAdmin[];
  locations: PracticeLocation[];
  teacherFilter: string;
  adminFilter: string;
  locationFilter: string;
}): RecapSignatoryInfo {
  const pseudoRecords = params.journals.map((j) => ({
    id: j.id,
    studentId: j.studentId,
    placementId: j.placementId,
    locationId: j.locationId,
  })) as unknown as AttendanceRecord[];
  return resolveAttendanceSignatories({
    records: pseudoRecords,
    students: params.students,
    placements: params.placements,
    teachers: params.teachers,
    practiceAdmins: params.practiceAdmins,
    locations: params.locations,
    teacherFilter: params.teacherFilter,
    adminFilter: params.adminFilter,
    locationFilter: params.locationFilter,
  });
}


export function computeJournalStarSummary(reviews: JournalReview[]): {
  adminStar: number | null;
  adminNote: string | null;
  teacherStar: number | null;
  teacherNote: string | null;
  avgStar: number | null;
} {
  const adminRevs = reviews
    .filter((r) => r.reviewerRole === 'admin_industri' && typeof r.starRating === 'number')
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  const teacherRevs = reviews
    .filter((r) => r.reviewerRole === 'guru' && typeof r.starRating === 'number')
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

  const adminStar = adminRevs[0]?.starRating ?? null;
  const adminNote = adminRevs[0]?.starNote ?? null;
  const teacherStar = teacherRevs[0]?.starRating ?? null;
  const teacherNote = teacherRevs[0]?.starNote ?? null;

  const rated = [adminStar, teacherStar].filter((v): v is number => v !== null);
  const avgStar =
    rated.length > 0
      ? Math.round((rated.reduce((acc, v) => acc + v, 0) / rated.length) * 10) / 10
      : null;

  return { adminStar, adminNote, teacherStar, teacherNote, avgStar };
}

export const SUPER_ADMIN_VALIDATOR_SUFFIX = '[Super Admin]';

const INTEREST_NOTE_REGEX = /^\s*\[Kepentingan Super Admin:\s*([^\]]+)\]\s*/i;

export function formatSuperAdminValidatorName(name: string): string {
  const clean = name.trim();
  if (!clean) return `Super Admin ${SUPER_ADMIN_VALIDATOR_SUFFIX}`;
  if (clean.includes(SUPER_ADMIN_VALIDATOR_SUFFIX)) return clean;
  return `${clean} ${SUPER_ADMIN_VALIDATOR_SUFFIX}`;
}

export function formatSuperAdminInterestNote(
  baseComment: string,
  interestNote?: string | null
): string {
  const cleanBase = baseComment.trim().replace(INTEREST_NOTE_REGEX, '').trim();
  const cleanInterest = (interestNote ?? '').trim();
  if (!cleanInterest) return cleanBase;
  return `[Kepentingan Super Admin: ${cleanInterest}]${cleanBase ? ` ${cleanBase}` : ''}`;
}

export interface JournalValidatorInfo {
  isSuperAdminOverride: boolean;
  validatorName: string;
  stageLabel: 'Admin Industri' | 'Guru Pembimbing';
  displayLabel: string;
  interestNote: string | null;
  cleanComment: string;
  createdAt: string;
  verdict: JournalReview['verdict'];
  starRating?: number;
}

export function parseJournalValidatorInfo(review: JournalReview): JournalValidatorInfo {
  const stageLabel =
    review.reviewerRole === 'guru' ? 'Guru Pembimbing' : 'Admin Industri';
  const rawName = (review.reviewerName || '').trim();
  const isSuperAdminOverride = rawName.includes(SUPER_ADMIN_VALIDATOR_SUFFIX);
  const validatorName = rawName.replace(SUPER_ADMIN_VALIDATOR_SUFFIX, '').trim() || rawName;
  const rawComment = review.comment ?? '';
  const match = INTEREST_NOTE_REGEX.exec(rawComment);
  const interestNote = match?.[1]?.trim() || null;
  const cleanComment = match ? rawComment.slice(match[0].length).trim() : rawComment.trim();
  const displayLabel = isSuperAdminOverride
    ? `${validatorName} (Super Admin a.n. ${stageLabel})`
    : `${validatorName} (${stageLabel})`;

  return {
    isSuperAdminOverride,
    validatorName,
    stageLabel,
    displayLabel,
    interestNote,
    cleanComment,
    createdAt: review.createdAt,
    verdict: review.verdict,
    starRating: review.starRating,
  };
}

export function summarizeJournalValidators(reviews: JournalReview[]): {
  admin: JournalValidatorInfo | null;
  teacher: JournalValidatorInfo | null;
  hasSuperAdminOverride: boolean;
  summaryText: string;
} {
  const adminRev = reviews
    .filter((r) => r.reviewerRole === 'admin_industri')
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))[0];
  const teacherRev = reviews
    .filter((r) => r.reviewerRole === 'guru')
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))[0];

  const admin = adminRev ? parseJournalValidatorInfo(adminRev) : null;
  const teacher = teacherRev ? parseJournalValidatorInfo(teacherRev) : null;
  const parts: string[] = [];
  if (admin) {
    parts.push(
      `Admin: ${admin.displayLabel}${admin.interestNote ? ` [Kepentingan: ${admin.interestNote}]` : ''}`
    );
  }
  if (teacher) {
    parts.push(
      `Guru: ${teacher.displayLabel}${teacher.interestNote ? ` [Kepentingan: ${teacher.interestNote}]` : ''}`
    );
  }
  return {
    admin,
    teacher,
    hasSuperAdminOverride: Boolean(admin?.isSuperAdminOverride || teacher?.isSuperAdminOverride),
    summaryText: parts.length > 0 ? parts.join(' | ') : 'Belum divalidasi',
  };
}

export function formatAttendanceInterestNote(
  baseNotes: string,
  interestNote?: string | null
): string {
  return formatSuperAdminInterestNote(baseNotes, interestNote);
}

/**
 * Indonesian Academic Year (Tahun Ajaran): Juli (bulan 7) s.d. Juni (bulan 6) tahun berikutnya.
 */
export function getAcademicYearForDate(isoDate: string): string {
  const match = /^(\d{4})-(\d{2})/.exec(isoDate.trim());
  if (!match) return '2026/2027';
  const year = Number(match[1]);
  const month = Number(match[2]);
  if (month >= 7) {
    return `${year}/${year + 1}`;
  }
  return `${year - 1}/${year}`;
}

export function getAcademicYearBounds(academicYear: string): {
  academicYear: string;
  startDate: string;
  endDate: string;
} | null {
  const match = /^(\d{4})\/(\d{4})$/.exec(academicYear.trim());
  if (!match) return null;
  const startYear = Number(match[1]);
  const endYear = Number(match[2]);
  if (endYear !== startYear + 1) return null;
  return {
    academicYear: `${startYear}/${endYear}`,
    startDate: `${startYear}-07-01`,
    endDate: `${endYear}-06-30`,
  };
}

export function getAvailableAcademicYears(
  dates: Array<string | null | undefined>,
  fallbackToday: string
): string[] {
  const set = new Set<string>();
  set.add(getAcademicYearForDate(fallbackToday));
  for (const d of dates) {
    if (d && /^\d{4}-\d{2}/.test(d)) {
      set.add(getAcademicYearForDate(d.slice(0, 10)));
    }
  }
  return Array.from(set).sort((a, b) => b.localeCompare(a));
}

export interface AcademicBackupSourceData {
  users: User[];
  students: Student[];
  teachers: Teacher[];
  practiceLocations: PracticeLocation[];
  locationShifts: LocationShift[];
  practiceAdmins: PracticeAdmin[];
  placements: StudentPlacement[];
  schedules: PracticeSchedule[];
  attendanceRecords: AttendanceRecord[];
  attendanceValidations: AttendanceValidation[];
  attendanceCorrections: AttendanceCorrection[];
  leaveRequests: LeaveOrSickRequest[];
  dailyJournals: DailyJournal[];
  journalReviews: JournalReview[];
  teacherVisits?: TeacherVisit[];
  warnings: WarningItem[];
  activityLogs: ActivityLog[];
  loginLogs: LoginLog[];
  settings: SystemSettings;
}

export function buildAcademicYearBackupPackage(params: {
  data: AcademicBackupSourceData;
  academicYear: string; // e.g. '2026/2027' or 'all'
  exportedBy: { id: string; name: string; email: string; role: RoleCode };
  exportedAt: string;
}): {
  academicYearLabel: string;
  periodStart: string | null;
  periodEnd: string | null;
  controlSummary: {
    totalStudents: number;
    totalPlacements: number;
    totalSchedules: number;
    totalAttendance: number;
    totalJournals: number;
    totalWarnings: number;
    flaggedAuditLogs: number;
    overallAttendanceRate: number;
  };
  payload: Record<string, unknown>;
  controlCsv: string;
} {
  const bounds =
    params.academicYear === 'all' ? null : getAcademicYearBounds(params.academicYear);
  const startDate = bounds?.startDate ?? null;
  const endDate = bounds?.endDate ?? null;

  const inRangeDate = (dateOrTs: string | null | undefined): boolean => {
    if (!startDate || !endDate) return true;
    const d = (dateOrTs ?? '').slice(0, 10);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(d)) return false;
    return d >= startDate && d <= endDate;
  };

  const placements = params.data.placements.filter((p) => {
    if (!startDate || !endDate) return true;
    return p.endDate >= startDate && p.startDate <= endDate;
  });
  const schedules = params.data.schedules.filter((s) => inRangeDate(s.date));
  const attendanceRecords = params.data.attendanceRecords.filter((a) => inRangeDate(a.date));
  const attIds = new Set(attendanceRecords.map((a) => a.id));
  const attendanceValidations = params.data.attendanceValidations.filter(
    (v) => attIds.has(v.attendanceId) || inRangeDate(v.validatedAt)
  );
  const attendanceCorrections = params.data.attendanceCorrections.filter(
    (c) => attIds.has(c.attendanceId) || inRangeDate(c.createdAt)
  );
  const leaveRequests = params.data.leaveRequests.filter((l) => inRangeDate(l.targetDate));
  const dailyJournals = params.data.dailyJournals.filter((j) => inRangeDate(j.date));
  const jrnIds = new Set(dailyJournals.map((j) => j.id));
  const journalReviews = params.data.journalReviews.filter(
    (r) => jrnIds.has(r.journalId) || inRangeDate(r.createdAt)
  );
  const warnings = params.data.warnings.filter((w) => inRangeDate(w.createdAt));
  const activityLogs = params.data.activityLogs.filter((l) => inRangeDate(l.timestamp));
  const loginLogs = params.data.loginLogs.filter((l) => inRangeDate(l.timestamp));

  const activeStudentIds = new Set<string>([
    ...placements.map((p) => p.studentId),
    ...attendanceRecords.map((a) => a.studentId),
    ...dailyJournals.map((j) => j.studentId),
  ]);
  const scopedStudents =
    params.academicYear === 'all'
      ? params.data.students
      : params.data.students.filter((s) => activeStudentIds.has(s.id));

  const overallSummary = calculateAttendanceSummary(attendanceRecords, {
    countLateAsPresent: params.data.settings.countLateAsPresent,
    excludeExcusedFromDenominator: params.data.settings.excludeExcusedFromDenominator,
  });

  const controlSummary = {
    totalStudents: scopedStudents.length,
    totalPlacements: placements.length,
    totalSchedules: schedules.length,
    totalAttendance: attendanceRecords.length,
    totalJournals: dailyJournals.length,
    totalWarnings: warnings.length,
    flaggedAuditLogs: activityLogs.filter((l) => l.isFlagged).length,
    overallAttendanceRate: overallSummary.attendancePercentage,
  };

  const academicYearLabel = bounds ? bounds.academicYear : 'Semua Tahun Ajaran';

  const sanitizedUsers = params.data.users.map(({ passwordHash: _ph, ...rest }) => rest);

  const payload = {
    metadata: {
      system: 'SimaPraktik — Program HITS Jurusan Perhotelan',
      backupVersion: '2.0',
      academicYear: academicYearLabel,
      periodStart: startDate,
      periodEnd: endDate,
      exportedAt: params.exportedAt,
      exportedBy: params.exportedBy,
      controlSummary,
    },
    masterData: {
      settings: params.data.settings,
      practiceLocations: params.data.practiceLocations,
      locationShifts: params.data.locationShifts,
      teachers: params.data.teachers,
      practiceAdmins: params.data.practiceAdmins,
      students: scopedStudents,
      users: sanitizedUsers,
    },
    academicYearRecords: {
      placements,
      schedules,
      attendanceRecords,
      attendanceValidations,
      attendanceCorrections,
      leaveRequests,
      dailyJournals,
      journalReviews,
      teacherVisits: (params.data.teacherVisits ?? []).filter((v) => inRangeDate(v.visitDate)),
      warnings,
      activityLogs,
      loginLogs,
    },
  };

  const headers = [
    'Tahun Ajaran',
    'NIS',
    'Nama Siswa',
    'Kelas',
    'Tempat Praktik',
    'Guru Pembimbing',
    'Hadir',
    'Terlambat',
    'Izin/Sakit',
    'Alpa',
    '% Kehadiran',
    'Jumlah Jurnal',
    'Rata-rata Bintang Jurnal',
    'Warning',
  ];

  const rows = scopedStudents.map((stu) => {
    const plc = placements.find((p) => p.studentId === stu.id);
    const loc = params.data.practiceLocations.find((l) => l.id === plc?.locationId);
    const tch = params.data.teachers.find((t) => t.id === (plc?.teacherId || stu.teacherId));
    const stuAtt = attendanceRecords.filter((a) => a.studentId === stu.id);
    const attSum = calculateAttendanceSummary(stuAtt, {
      countLateAsPresent: params.data.settings.countLateAsPresent,
      excludeExcusedFromDenominator: params.data.settings.excludeExcusedFromDenominator,
    });
    const stuJournals = dailyJournals.filter((j) => j.studentId === stu.id);
    const stuJrnIds = new Set(stuJournals.map((j) => j.id));
    const stuStars = journalReviews
      .filter((r) => stuJrnIds.has(r.journalId) && typeof r.starRating === 'number')
      .map((r) => r.starRating as number);
    const avgStar =
      stuStars.length > 0
        ? (Math.round((stuStars.reduce((a, b) => a + b, 0) / stuStars.length) * 10) / 10).toString()
        : '-';
    const stuWarnCount = warnings.filter((w) => w.studentId === stu.id).length;

    return [
      academicYearLabel,
      stu.nis,
      stu.name,
      stu.className,
      loc?.name ?? '-',
      tch?.name ?? '-',
      attSum.hadir,
      attSum.terlambat,
      attSum.izin + attSum.sakit,
      attSum.alpa,
      `${attSum.attendancePercentage}%`,
      stuJournals.length,
      avgStar,
      stuWarnCount,
    ];
  });

  return {
    academicYearLabel,
    periodStart: startDate,
    periodEnd: endDate,
    controlSummary,
    payload,
    controlCsv: formatCsvExport(headers, rows),
  };
}

export type StudentHighlightStatus =
  | 'unassigned'
  | 'no_schedule'
  | 'missing_journal'
  | 'pending_validation';

export interface HighlightedStudentItem {
  studentId: string;
  name: string;
  className?: string;
  status: StudentHighlightStatus;
  detail?: string;
}

export type StudentReadinessStatus =
  | 'unassigned'
  | 'no_schedule'
  | 'missing_journal'
  | 'ok';

export interface StudentReadinessResult {
  status: StudentReadinessStatus;
  label: string;
  detail: string;
}

export interface RatioCounter {
  /** Total entries created (jurnal dibuat / absen tercatat) */
  created: number;
  /** Total entries validated by Admin Tempat Praktik */
  adminValidated: number;
  /** Total entries validated by Guru Pembimbing */
  teacherValidated: number;
  /** Total expected entries (seharusnya) */
  expected: number;
}

export interface ProgressBreakdownRow {
  key: string;
  label: string;
  subLabel?: string;
  studentCount: number;
  journal: RatioCounter;
  attendance: RatioCounter;
}

export interface ProgressCountingSummary {
  totals: {
    journal: RatioCounter;
    attendance: RatioCounter;
  };
  byStudent: ProgressBreakdownRow[];
  byTeacher: ProgressBreakdownRow[];
  byAdmin: ProgressBreakdownRow[];
  byLocation: ProgressBreakdownRow[];
}

export interface NotificationRatioSummary {
  label: string;
  /** Compact ratio notation: dibuat/val.admin/val.guru/seharusnya, e.g. "4/3/2/6" */
  value: string;
  caption: string;
  counter: RatioCounter;
}

export interface RoleNotificationItem {
  id: string;
  severity: 'high' | 'medium' | 'info';
  title: string;
  detail: string;
  targetTab: string;
  dueBadge?: string;
  highlightedStudents?: HighlightedStudentItem[];
  ratioSummary?: NotificationRatioSummary;
}

export function formatRatioCounter(counter: RatioCounter): string {
  return `${counter.created}/${counter.adminValidated}/${counter.teacherValidated}/${counter.expected}`;
}

export function getRatioGapBreakdown(counter: RatioCounter): {
  missingCreate: number;
  pendingAdmin: number;
  pendingTeacher: number;
  hasGap: boolean;
} {
  const missingCreate = Math.max(0, counter.expected - counter.created);
  const pendingAdmin = Math.max(0, counter.created - counter.adminValidated);
  const pendingTeacher = Math.max(0, counter.adminValidated - counter.teacherValidated);
  return {
    missingCreate,
    pendingAdmin,
    pendingTeacher,
    hasGap: missingCreate > 0 || pendingAdmin > 0 || pendingTeacher > 0,
  };
}

function createEmptyRatioCounter(): RatioCounter {
  return { created: 0, adminValidated: 0, teacherValidated: 0, expected: 0 };
}

function addRatioCounter(target: RatioCounter, source: RatioCounter): void {
  target.created += source.created;
  target.adminValidated += source.adminValidated;
  target.teacherValidated += source.teacherValidated;
  target.expected += source.expected;
}

function compareBreakdownRows(a: ProgressBreakdownRow, b: ProgressBreakdownRow): number {
  const gapA = getRatioGapBreakdown(a.journal);
  const gapB = getRatioGapBreakdown(b.journal);
  const attGapA = getRatioGapBreakdown(a.attendance);
  const attGapB = getRatioGapBreakdown(b.attendance);
  const scoreA =
    (gapA.missingCreate + attGapA.missingCreate) * 10 +
    (gapA.pendingAdmin + gapA.pendingTeacher + attGapA.pendingAdmin + attGapA.pendingTeacher);
  const scoreB =
    (gapB.missingCreate + attGapB.missingCreate) * 10 +
    (gapB.pendingAdmin + gapB.pendingTeacher + attGapB.pendingAdmin + attGapB.pendingTeacher);
  if (scoreB !== scoreA) return scoreB - scoreA;
  return a.label.localeCompare(b.label, 'id');
}

/**
 * Computes informative journal & attendance counting ratios in the format:
 *   created / adminValidated / teacherValidated / expected (e.g. "4/3/2/6")
 * grouped per student, per teacher, per practice admin, and per practice location.
 */
export function computeProgressCountingSummary(params: {
  role: RoleCode;
  userId: string;
  today: string;
  data: AcademicBackupSourceData;
}): ProgressCountingSummary {
  const { role, userId, today, data } = params;

  const teacherById = new Map(data.teachers.map((t) => [t.id, t]));
  const adminById = new Map(data.practiceAdmins.map((a) => [a.id, a]));
  const locationById = new Map(data.practiceLocations.map((l) => [l.id, l]));
  const validationByAttId = new Map(
    data.attendanceValidations.map((v) => [v.attendanceId, v])
  );

  // Scope students by active role
  let scopedStudents: Student[] = [];
  if (role === 'siswa') {
    const own = data.students.find((s) => s.userId === userId);
    scopedStudents = own ? [own] : [];
  } else if (role === 'admin_industri') {
    const padm = data.practiceAdmins.find((a) => a.userId === userId);
    const locId = padm?.locationId;
    const locPlcStuIds = new Set(
      data.placements
        .filter((p) => p.locationId === locId && p.status === 'Aktif')
        .map((p) => p.studentId)
    );
    scopedStudents = data.students.filter((s) => locPlcStuIds.has(s.id));
  } else if (role === 'guru') {
    const teacher = data.teachers.find((t) => t.userId === userId);
    scopedStudents = data.students.filter((s) => !teacher || s.teacherId === teacher.id);
  } else {
    scopedStudents = [...data.students];
  }

  const totals = {
    journal: createEmptyRatioCounter(),
    attendance: createEmptyRatioCounter(),
  };

  const byStudent: ProgressBreakdownRow[] = [];
  const teacherMap = new Map<string, ProgressBreakdownRow>();
  const adminMap = new Map<string, ProgressBreakdownRow>();
  const locationMap = new Map<string, ProgressBreakdownRow>();

  const ensureGroup = (
    map: Map<string, ProgressBreakdownRow>,
    key: string,
    label: string,
    subLabel?: string
  ): ProgressBreakdownRow => {
    let row = map.get(key);
    if (!row) {
      row = {
        key,
        label,
        subLabel,
        studentCount: 0,
        journal: createEmptyRatioCounter(),
        attendance: createEmptyRatioCounter(),
      };
      map.set(key, row);
    }
    return row;
  };

  for (const stu of scopedStudents) {
    const activePlc = data.placements.find(
      (p) => p.studentId === stu.id && p.status === 'Aktif'
    );
    const fallbackPlc =
      activePlc ?? data.placements.find((p) => p.studentId === stu.id);
    const activeLocId = activePlc?.locationId ?? null;

    const lockState = evaluateStudentJournalAndLockoutState({
      studentId: stu.id,
      today,
      attendanceRecords: data.attendanceRecords,
      dailyJournals: data.dailyJournals,
      journalReviews: data.journalReviews,
      leaveRequests: data.leaveRequests,
      practiceSchedules: data.schedules,
      placements: data.placements,
      student: stu,
      currentLocationId: activeLocId,
      practiceLocations: data.practiceLocations,
    });

    const nonDraftJournals = data.dailyJournals.filter(
      (j) => j.studentId === stu.id && j.status !== 'Draft'
    );
    const jCreated = nonDraftJournals.length;
    const jAdminVal = nonDraftJournals.filter((j) =>
      hasAdminValidatedJournal(j, data.journalReviews)
    ).length;
    const jTeacherVal = nonDraftJournals.filter((j) =>
      hasTeacherValidatedJournal(j, data.journalReviews)
    ).length;

    const unlockedCycles = Math.floor(lockState.practiceDaysCount / 5);
    const activeCreated = activeLocId
      ? nonDraftJournals.filter((j) => j.locationId === activeLocId).length
      : jCreated;
    const prevCreated = activeLocId ? jCreated - activeCreated : 0;
    const expectedFromCycles =
      prevCreated +
      Math.max(activeCreated, unlockedCycles) +
      (lockState.previousLocationJournalPending ? 1 : 0);
    const jExpected = Math.max(jCreated, expectedFromCycles);

    const studentJournal: RatioCounter = {
      created: jCreated,
      adminValidated: jAdminVal,
      teacherValidated: jTeacherVal,
      expected: jExpected,
    };

    const studentAtts = data.attendanceRecords.filter(
      (a) => a.studentId === stu.id && a.date <= today
    );
    const aCreated = studentAtts.length;
    const aAdminVal = studentAtts.filter(
      (a) => a.validationStatus === 'Valid' || validationByAttId.has(a.id)
    ).length;
    const aTeacherVal = studentAtts.filter((a) =>
      Boolean(validationByAttId.get(a.id)?.teacherValidatedAt)
    ).length;
    const scheduledWorkDays = data.schedules.filter(
      (sc) => sc.studentId === stu.id && !sc.isHoliday && sc.date <= today
    ).length;
    const aExpected = Math.max(aCreated, scheduledWorkDays);

    const studentAttendance: RatioCounter = {
      created: aCreated,
      adminValidated: aAdminVal,
      teacherValidated: aTeacherVal,
      expected: aExpected,
    };

    addRatioCounter(totals.journal, studentJournal);
    addRatioCounter(totals.attendance, studentAttendance);

    const locId = fallbackPlc?.locationId ?? studentAtts[0]?.locationId ?? '';
    const locObj = locId ? locationById.get(locId) : undefined;
    const locLabel = locObj?.name ?? (locId || 'Belum Ditempatkan');

    byStudent.push({
      key: stu.id,
      label: stu.name,
      subLabel: `${stu.className} · ${locLabel}`,
      studentCount: 1,
      journal: studentJournal,
      attendance: studentAttendance,
    });

    // Group by Teacher
    const tchId = stu.teacherId || '__unassigned__';
    const tchObj = teacherById.get(tchId);
    const tchRow = ensureGroup(
      teacherMap,
      tchId,
      tchObj?.name ?? 'Belum Ada Guru Pembimbing',
      tchObj?.department ?? (tchId === '__unassigned__' ? 'Perlu penetapan guru' : undefined)
    );
    tchRow.studentCount += 1;
    addRatioCounter(tchRow.journal, studentJournal);
    addRatioCounter(tchRow.attendance, studentAttendance);

    // Group by Practice Admin
    const admId =
      fallbackPlc?.practiceAdminId ||
      data.practiceAdmins.find((a) => a.locationId === locId)?.id ||
      '__unassigned__';
    const admObj = adminById.get(admId);
    const admLocName = admObj?.locationId
      ? locationById.get(admObj.locationId)?.name
      : undefined;
    const admRow = ensureGroup(
      adminMap,
      admId,
      admObj?.name ?? 'Belum Ada Admin Lokasi',
      admObj ? [admObj.position, admLocName].filter(Boolean).join(' · ') : 'Perlu penetapan admin'
    );
    admRow.studentCount += 1;
    addRatioCounter(admRow.journal, studentJournal);
    addRatioCounter(admRow.attendance, studentAttendance);

    // Group by Practice Location
    const locKey = locId || '__unassigned__';
    const locRow = ensureGroup(
      locationMap,
      locKey,
      locObj?.name ?? 'Belum Ditempatkan',
      locObj?.industrySector ?? 'Siswa belum memiliki lokasi aktif'
    );
    locRow.studentCount += 1;
    addRatioCounter(locRow.journal, studentJournal);
    addRatioCounter(locRow.attendance, studentAttendance);
  }

  return {
    totals,
    byStudent: byStudent.sort(compareBreakdownRows),
    byTeacher: Array.from(teacherMap.values()).sort(compareBreakdownRows),
    byAdmin: Array.from(adminMap.values()).sort(compareBreakdownRows),
    byLocation: Array.from(locationMap.values()).sort(compareBreakdownRows),
  };
}

export function evaluateStudentReadinessStatus(params: {
  student: Student;
  placements: StudentPlacement[];
  schedules: PracticeSchedule[];
  today: string;
  lockState?: {
    previousLocationJournalPending?: boolean;
    previousLocationName?: string | null;
    overdueMissingJournal?: boolean;
    canCreateNewJournal?: boolean;
    practiceDaysCount?: number;
  } | null;
}): StudentReadinessResult {
  const { student, placements, schedules, today, lockState } = params;
  const activePlacement = placements.find(
    (p) => p.studentId === student.id && p.status === 'Aktif'
  );
  if (!activePlacement) {
    return {
      status: 'unassigned',
      label: 'Belum Bertugas',
      detail: 'Siswa belum memiliki penempatan tempat praktik aktif.',
    };
  }
  const hasUpcomingSchedule = schedules.some(
    (s) => s.studentId === student.id && s.date >= today
  );
  if (!hasUpcomingSchedule) {
    return {
      status: 'no_schedule',
      label: 'Belum Dapat Jadwal',
      detail: 'Penempatan aktif tetapi belum memiliki jadwal shift mulai hari ini.',
    };
  }
  if (lockState?.previousLocationJournalPending) {
    return {
      status: 'missing_journal',
      label: 'Jurnal Pindah Tertunda',
      detail: `Wajib mengisi jurnal di ${lockState.previousLocationName ?? 'tempat praktik sebelumnya'}.`,
    };
  }
  if (lockState?.overdueMissingJournal) {
    return {
      status: 'missing_journal',
      label: 'Belum Buat Jurnal',
      detail: 'Jurnal siklus 5 hari praktik sudah melewati tenggat pengisian.',
    };
  }
  if (lockState?.canCreateNewJournal) {
    return {
      status: 'missing_journal',
      label: 'Belum Buat Jurnal',
      detail: `Siklus 5 hari praktik telah tercapai (${lockState.practiceDaysCount ?? 5} hari), jurnal siap diisi.`,
    };
  }
  return { status: 'ok', label: 'Siap', detail: '' };
}

function severitySortRank(severity: RoleNotificationItem['severity']): number {
  if (severity === 'high') return 0;
  if (severity === 'medium') return 1;
  return 2;
}

function uniqueHighlightedStudents(
  list: HighlightedStudentItem[]
): HighlightedStudentItem[] {
  const seen = new Set<string>();
  const out: HighlightedStudentItem[] = [];
  for (const item of list) {
    if (seen.has(item.studentId)) continue;
    seen.add(item.studentId);
    out.push(item);
  }
  return out;
}

function isAttendanceScoreIncomplete(validation?: AttendanceValidation): boolean {
  if (!validation) return true;
  const s = validation.scores;
  return !s || s.sikap <= 0 || s.disiplin <= 0 || s.keterampilan <= 0 || s.inisiatif <= 0;
}

function daysBetweenIsoDates(fromIso: string, toIso: string): number {
  const fromMs = Date.parse(`${fromIso.slice(0, 10)}T00:00:00Z`);
  const toMs = Date.parse(`${toIso.slice(0, 10)}T00:00:00Z`);
  if (!Number.isFinite(fromMs) || !Number.isFinite(toMs)) return 0;
  return Math.round((toMs - fromMs) / 86400000);
}

export function buildRoleNotificationItems(params: {
  role: RoleCode;
  userId: string;
  today: string;
  data: AcademicBackupSourceData;
}): RoleNotificationItem[] {
  const { role, userId, today, data } = params;
  const items: RoleNotificationItem[] = [];
  const finalize = (list: RoleNotificationItem[]) =>
    [...list].sort((a, b) => severitySortRank(a.severity) - severitySortRank(b.severity));

  const studentById = new Map(data.students.map((s) => [s.id, s]));
  const validationByAttId = new Map(data.attendanceValidations.map((v) => [v.attendanceId, v]));
  const progressSummary = computeProgressCountingSummary({ role, userId, today, data });
  const journalRatio: NotificationRatioSummary = {
    label: 'Jurnal',
    value: formatRatioCounter(progressSummary.totals.journal),
    caption: 'dibuat/val.admin/val.guru/seharusnya',
    counter: progressSummary.totals.journal,
  };
  const attRatio: NotificationRatioSummary = {
    label: 'Absen',
    value: formatRatioCounter(progressSummary.totals.attendance),
    caption: 'tercatat/val.admin/val.guru/seharusnya',
    counter: progressSummary.totals.attendance,
  };
  const jrnRatioText = `Rasio jurnal (dibuat/val.admin/val.guru/seharusnya): ${journalRatio.value}.`;
  const attRatioText = `Rasio absen (tercatat/val.admin/val.guru/seharusnya): ${attRatio.value}.`;

  const collectMissingJournalStudents = (students: Student[]) => {
    const urgent: HighlightedStudentItem[] = [];
    const reminder: HighlightedStudentItem[] = [];
    const locked: HighlightedStudentItem[] = [];
    const supervisorDelayed: HighlightedStudentItem[] = [];
    for (const s of students) {
      const activePlc = data.placements.find((p) => p.studentId === s.id && p.status === 'Aktif');
      const lockState = evaluateStudentJournalAndLockoutState({
        studentId: s.id,
        today,
        attendanceRecords: data.attendanceRecords,
        dailyJournals: data.dailyJournals,
        journalReviews: data.journalReviews,
        leaveRequests: data.leaveRequests,
        practiceSchedules: data.schedules,
        placements: data.placements,
        student: s,
        currentLocationId: activePlc?.locationId ?? null,
        practiceLocations: data.practiceLocations,
      });
      if (lockState.attendanceLocked) {
        locked.push({
          studentId: s.id,
          name: s.name,
          className: s.className,
          status: 'missing_journal',
          detail: lockState.previousLocationJournalPending
            ? `Absen terblokir: jurnal pindah (${lockState.previousLocationName ?? 'lokasi lama'}) belum diisi`
            : `Absen terblokir: jurnal 5 hari lewat batas 3 hari (${lockState.overdueMissingJournalDays} hari)`,
        });
      }
      if (lockState.overdueUnvalidatedByAdmin || lockState.exceededTeacherValidationDelay) {
        const delayParts: string[] = [];
        if (lockState.overdueUnvalidatedByAdmin) {
          delayParts.push(`Admin > 3 hari (${lockState.overdueUnvalidatedJournalDays} hari)`);
        }
        if (lockState.exceededTeacherValidationDelay) {
          delayParts.push(`Guru tertunda ${lockState.pendingTeacherJournalCount} jurnal (> 3×)`);
        }
        supervisorDelayed.push({
          studentId: s.id,
          name: s.name,
          className: s.className,
          status: 'pending_validation',
          detail: delayParts.join(' · '),
        });
      }
      if (lockState.previousLocationJournalPending) {
        urgent.push({
          studentId: s.id,
          name: s.name,
          className: s.className,
          status: 'missing_journal',
          detail: `Jurnal pindah lokasi (${lockState.previousLocationName ?? 'lama'}) belum diisi`,
        });
      } else if (lockState.overdueMissingJournal) {
        urgent.push({
          studentId: s.id,
          name: s.name,
          className: s.className,
          status: 'missing_journal',
          detail: 'Melewati tenggat pengisian jurnal 5 hari',
        });
      } else if (lockState.canCreateNewJournal) {
        reminder.push({
          studentId: s.id,
          name: s.name,
          className: s.className,
          status: 'missing_journal',
          detail: `${lockState.practiceDaysCount} hari praktik siap dijurnalkan`,
        });
      }
    }
    return { urgent, reminder, locked, supervisorDelayed, all: [...urgent, ...reminder] };
  };

  if (role === 'siswa') {
    const stu = data.students.find((s) => s.userId === userId);
    if (!stu) return items;
    const stuUser = data.users.find((u) => u.id === userId);
    if (stuUser) {
      const cvStatus = evaluateStudentCvCompleteness(stu, stuUser);
      if (!cvStatus.complete) {
        const missingList = cvStatus.missingFields.map((f) => f.label).join(', ');
        items.push({
          id: 'notif-stu-profile-incomplete',
          severity: 'high',
          title: `Identitas & Foto Profil Belum Lengkap (${cvStatus.filledCount}/${cvStatus.totalRequired})`,
          detail: `Lengkapi: ${missingList}. Akses Lihat Jurnal serta Pratinjau/Unduh CV diblokir hingga seluruh identitas wajib dan foto profil terisi.`,
          targetTab: 'cv',
          dueBadge: 'Wajib Lengkapi',
        });
      }
      if (!hasAnySocialLink(stuUser)) {
        items.push({
          id: 'notif-stu-social-links',
          severity: 'info',
          title: 'Disarankan Mengisi Link Media Sosial',
          detail: 'Tambahkan tautan Instagram, TikTok, LinkedIn, atau portofolio lainnya pada menu Identitas & CV atau Profil & Kata Sandi untuk memperkuat profil profesional Anda.',
          targetTab: 'cv',
          dueBadge: 'Saran Profil',
        });
      }
    }
    const todayAtt = data.attendanceRecords.find(
      (a) => a.studentId === stu.id && a.date === today
    );
    const todaySchedule = data.schedules.find(
      (s) => s.studentId === stu.id && s.date === today
    );
    const openWarnings = data.warnings.filter(
      (w) => w.studentId === stu.id && w.status !== 'Resolved' && w.status !== 'Closed'
    );
    const revJournals = data.dailyJournals.filter(
      (j) => j.studentId === stu.id && j.status === 'Revision Required'
    );
    const activePlacement = data.placements.find(
      (p) => p.studentId === stu.id && p.status === 'Aktif'
    );
    const lockState = evaluateStudentJournalAndLockoutState({
      studentId: stu.id,
      today,
      attendanceRecords: data.attendanceRecords,
      dailyJournals: data.dailyJournals,
      journalReviews: data.journalReviews,
      leaveRequests: data.leaveRequests,
      student: stu,
      currentLocationId: activePlacement?.locationId ?? null,
      practiceLocations: data.practiceLocations,
    });

    if (lockState.attendanceLocked) {
      items.push({
        id: 'notif-stu-att-locked',
        severity: 'high',
        title: 'Akun Absensi Terkunci — Hanya Jurnal Dibuka',
        detail: lockState.lockReasons.join(' '),
        targetTab: 'jurnal',
        dueBadge: 'Wajib Selesaikan Jurnal',
      });
    } else if (lockState.rawAttendanceLocked && lockState.isUnlockedToday) {
      items.push({
        id: 'notif-stu-att-bypass',
        severity: 'info',
        title: `Pembatasan Absen Dibuka Sementara (${lockState.journalUnlockCount}/${MAX_JOURNAL_UNLOCK_COUNT}x)`,
        detail: `Admin/Guru Pembimbing membuka akses absensi hari ini (${lockState.lastJournalUnlockBy || 'Pembimbing'}). Sisa kuota buka kunci: ${lockState.remainingUnlockChances}x. Segera lengkapi jurnal 5 hari Anda.`,
        targetTab: 'jurnal',
        dueBadge: `Sisa ${lockState.remainingUnlockChances}/3`,
      });
    }
    if (!lockState.attendanceLocked && todaySchedule && !todaySchedule.isHoliday && !todayAtt) {
      items.push({
        id: 'notif-stu-checkin',
        severity: 'high',
        title: 'Belum Check-In Hari Ini',
        detail: `Shift ${todaySchedule.shiftName} (${todaySchedule.startTime}–${todaySchedule.endTime}) belum tercatat absen masuk. Jam absen harian 06:00–24:00.`,
        targetTab: 'dashboard',
        dueBadge: `Shift ${todaySchedule.startTime}`,
      });
    }
    if (todayAtt?.checkInTime && !todayAtt.checkOutTime) {
      items.push({
        id: 'notif-stu-checkout',
        severity: 'medium',
        title: 'Jangan Lupa Check-Out Sebelum 24:00',
        detail: `Anda sudah check-in pukul ${todayAtt.checkInTime}. Jika tidak absen pulang hingga pergantian hari, status otomatis dianggap Alpa.`,
        targetTab: 'dashboard',
        dueBadge: 'Tenggat 24:00',
      });
    }
    if (lockState.previousLocationJournalPending) {
      items.push({
        id: 'notif-stu-journal-transfer',
        severity: 'high',
        title: `Wajib Isi Jurnal Tempat Praktik Sebelumnya (${lockState.previousLocationName ?? 'Lokasi Lama'})`,
        detail: `Terdapat ${lockState.previousLocationUnloggedDays} hari praktik di ${lockState.previousLocationName ?? 'tempat praktik sebelumnya'} yang belum dijurnalkan. Selesaikan terlebih dahulu agar bisa absen di tempat praktik baru. ${jrnRatioText}`,
        targetTab: 'jurnal',
        dueBadge: 'Syarat Pindah',
        ratioSummary: journalRatio,
      });
    } else if (lockState.canCreateNewJournal) {
      items.push({
        id: 'notif-stu-journal-cycle',
        severity: lockState.overdueMissingJournal ? 'high' : 'medium',
        title: `Jurnal Siklus ke-${lockState.submittedJournalCount + 1} (5 Hari Praktik) Siap Diisi`,
        detail: `Anda telah mencapai ${lockState.practiceDaysCount} hari kegiatan praktik. Segera isi dan ajukan jurnal periode 5 hari dalam batas 3 hari agar absensi tidak terkunci. ${jrnRatioText}`,
        targetTab: 'jurnal',
        dueBadge: 'Periode 5 Hari',
        ratioSummary: journalRatio,
      });
    } else if (lockState.daysUntilNextCycle > 0) {
      items.push({
        id: 'notif-stu-journal-next',
        severity: 'info',
        title: `Siklus Jurnal Berikutnya dalam ${lockState.daysUntilNextCycle} Hari Praktik`,
        detail: `Jurnal dapat diisi setelah melakukan 5x praktik / pada hari ke-${lockState.nextCycleTargetDays} (${lockState.practiceDaysCount}/${lockState.nextCycleTargetDays} hari terpenuhi). ${jrnRatioText}`,
        targetTab: 'jurnal',
        dueBadge: `${lockState.practiceDaysCount}/${lockState.nextCycleTargetDays} Hari`,
        ratioSummary: journalRatio,
      });
    }
    if (revJournals.length > 0) {
      items.push({
        id: 'notif-stu-rev',
        severity: 'high',
        title: `${revJournals.length} Jurnal Memerlukan Revisi`,
        detail: 'Perbaiki isi jurnal sesuai catatan mentor industri atau guru pembimbing.',
        targetTab: 'jurnal',
        dueBadge: 'Revisi Segera',
      });
    }
    if (openWarnings.length > 0) {
      items.push({
        id: 'notif-stu-warn',
        severity: 'high',
        title: `${openWarnings.length} Warning Pembinaan Aktif`,
        detail: 'Berikan klarifikasi pada tab Progres & Warning.',
        targetTab: 'perkembangan',
        dueBadge: 'Prioritas Pembinaan',
      });
    }
    if (activePlacement) {
      const daysLeft = daysBetweenIsoDates(today, activePlacement.endDate);
      if (daysLeft >= 0 && daysLeft <= 7) {
        items.push({
          id: 'notif-stu-ending',
          severity: 'info',
          title: `Masa Praktik Berakhir dalam ${daysLeft} Hari`,
          detail: `Periode penempatan berakhir pada ${activePlacement.endDate}. Lengkapi seluruh jurnal dan unduh portofolio akhir PKL.`,
          targetTab: 'jurnal',
          dueBadge: daysLeft === 0 ? 'Hari Terakhir' : `H-${daysLeft} Selesai`,
        });
      }
    }
    return finalize(items);
  }

  if (role === 'admin_industri') {
    const padm = data.practiceAdmins.find((a) => a.userId === userId);
    const locId = padm?.locationId;
    const locPlc = data.placements.filter((p) => p.locationId === locId && p.status === 'Aktif');
    const stuIds = new Set(locPlc.map((p) => p.studentId));
    const locStudents = data.students.filter((s) => stuIds.has(s.id));
    const pendingVal = data.attendanceRecords.filter(
      (a) => a.locationId === locId && a.validationStatus === 'Menunggu validasi'
    );
    const overdueValCount = pendingVal.filter(
      (a) => daysBetweenIsoDates(a.date, today) >= 2
    ).length;
    const unscoredAtt = data.attendanceRecords.filter(
      (a) =>
        a.locationId === locId &&
        a.validationStatus === 'Valid' &&
        isAttendanceScoreIncomplete(validationByAttId.get(a.id))
    );
    const pendingCorr = data.attendanceCorrections.filter(
      (c) => stuIds.has(c.studentId) && c.status === 'Waiting Verification'
    );
    const pendingJrn = data.dailyJournals.filter(
      (j) => j.locationId === locId && j.status === 'Submitted'
    );
    const overdueJrnCount = pendingJrn.filter(
      (j) => daysBetweenIsoDates(j.date, today) >= 3
    ).length;
    const missingJournals = collectMissingJournalStudents(locStudents);
    const noScheduleStudents: HighlightedStudentItem[] = locStudents
      .filter((s) => !data.schedules.some((sc) => sc.studentId === s.id && sc.date >= today))
      .map((s) => ({
        studentId: s.id,
        name: s.name,
        className: s.className,
        status: 'no_schedule',
        detail: 'Belum memiliki jadwal shift mulai hari ini',
      }));
    const pendingLeave = data.leaveRequests.filter(
      (r) =>
        stuIds.has(r.studentId) &&
        (r.status === 'Waiting Verification' || r.status === 'Late Submission')
    );
    const pendingPlacements = data.placements.filter(
      (p) => p.locationId === locId && p.status === 'Menunggu Validasi Admin'
    );

    if (missingJournals.locked.length > 0) {
      items.push({
        id: 'notif-ind-att-locked',
        severity: 'high',
        title: `${missingJournals.locked.length} Siswa Absensi Terblokir (Jurnal Belum Dibuat > 3 Hari)`,
        detail: 'Siswa tidak dapat check-in karena jurnal melewati tenggat 3 hari atau pindah lokasi belum dijurnalkan. Buka menu Absen Terblokir untuk tindak lanjut atau buka kunci darurat (maks. 3×).',
        targetTab: 'terblokir',
        dueBadge: 'Absen Terblokir',
        highlightedStudents: missingJournals.locked,
      });
    }
    if (missingJournals.supervisorDelayed.length > 0) {
      items.push({
        id: 'notif-ind-jrn-delay3',
        severity: 'high',
        title: `${missingJournals.supervisorDelayed.length} Siswa Jurnal Belum Divalidasi > 3 Hari / > 3×`,
        detail: 'Segera validasi jurnal yang tertunda agar antrean tidak menumpuk di pembimbing dan tidak menghambat rekap praktik siswa.',
        targetTab: 'terblokir',
        dueBadge: 'Validasi > 3× / 3 Hari',
        highlightedStudents: missingJournals.supervisorDelayed,
      });
    }
    if (pendingCorr.length > 0) {
      items.push({
        id: 'notif-ind-corr',
        severity: 'high',
        title: `${pendingCorr.length} Permintaan Koreksi Menunggu Persetujuan`,
        detail: 'Segera verifikasi alasan lupa check-out atau kendala GPS/absensi yang diajukan siswa.',
        targetTab: 'validasi',
        dueBadge: 'Perlu Persetujuan',
        highlightedStudents: uniqueHighlightedStudents(
          pendingCorr
            .map((c) => studentById.get(c.studentId))
            .filter((s): s is Student => Boolean(s))
            .map((s) => ({
              studentId: s.id,
              name: s.name,
              className: s.className,
              status: 'pending_validation' as const,
            }))
        ),
      });
    }
    if (pendingLeave.length > 0) {
      items.push({
        id: 'notif-ind-leave',
        severity: 'high',
        title: `${pendingLeave.length} Pengajuan Izin / Sakit Menunggu Verifikasi`,
        detail: 'Segera tinjau lampiran surat keterangan dan setujui atau tolak pengajuan izin/sakit siswa.',
        targetTab: 'izin',
        dueBadge: 'Perlu Verifikasi',
        highlightedStudents: uniqueHighlightedStudents(
          pendingLeave
            .map((r) => studentById.get(r.studentId))
            .filter((s): s is Student => Boolean(s))
            .map((s) => ({
              studentId: s.id,
              name: s.name,
              className: s.className,
              status: 'pending_validation' as const,
            }))
        ),
      });
    }
    if (pendingPlacements.length > 0) {
      items.push({
        id: 'notif-ind-plc',
        severity: 'high',
        title: `${pendingPlacements.length} Penempatan Siswa Menunggu Validasi`,
        detail: 'Validasi penempatan siswa yang didaftarkan oleh Guru Pembimbing.',
        targetTab: 'dashboard',
        dueBadge: 'Perlu Persetujuan',
        highlightedStudents: uniqueHighlightedStudents(
          pendingPlacements
            .map((p) => studentById.get(p.studentId))
            .filter((s): s is Student => Boolean(s))
            .map((s) => ({
              studentId: s.id,
              name: s.name,
              className: s.className,
              status: 'unassigned' as const,
            }))
        ),
      });
    }
    if (pendingVal.length > 0) {
      items.push({
        id: 'notif-ind-val',
        severity: 'high',
        title: `${pendingVal.length} Absensi Menunggu Validasi & Penilaian`,
        detail:
          (overdueValCount > 0
            ? `${overdueValCount} absensi telah tertunda ≥ 2 hari. Periksa GPS/QR dan beri nilai kompetensi 1–5.`
            : 'Periksa bukti GPS/QR dan beri nilai kompetensi siswa skala 1–5.') + ` ${attRatioText}`,
        targetTab: 'validasi',
        dueBadge: overdueValCount > 0 ? `Terlewat ${overdueValCount} Entri` : 'Validasi Harian',
        ratioSummary: attRatio,
        highlightedStudents: uniqueHighlightedStudents(
          pendingVal
            .map((a) => studentById.get(a.studentId))
            .filter((s): s is Student => Boolean(s))
            .map((s) => ({
              studentId: s.id,
              name: s.name,
              className: s.className,
              status: 'pending_validation' as const,
            }))
        ),
      });
    }
    if (unscoredAtt.length > 0) {
      items.push({
        id: 'notif-ind-unscored',
        severity: 'medium',
        title: `${unscoredAtt.length} Absensi Valid Belum Diberi Nilai Kompetensi`,
        detail: 'Lengkapi penilaian sikap, disiplin, keterampilan, dan inisiatif (skala 1–5).',
        targetTab: 'validasi',
        dueBadge: 'Belum Dinilai',
        highlightedStudents: uniqueHighlightedStudents(
          unscoredAtt
            .map((a) => studentById.get(a.studentId))
            .filter((s): s is Student => Boolean(s))
            .map((s) => ({
              studentId: s.id,
              name: s.name,
              className: s.className,
              status: 'pending_validation' as const,
            }))
        ),
      });
    }
    if (missingJournals.all.length > 0) {
      const hasUrgent = missingJournals.urgent.length > 0;
      items.push({
        id: 'notif-ind-missing-jrn',
        severity: hasUrgent ? 'high' : 'medium',
        title: `${missingJournals.all.length} Siswa Belum Membuat Jurnal Praktik`,
        detail:
          (hasUrgent
            ? `${missingJournals.urgent.length} siswa melewati tenggat/jurnal pindah lokasi dan ${missingJournals.reminder.length} siswa sudah mencapai siklus 5 hari praktik.`
            : 'Ingatkan siswa yang telah mencapai 5 hari praktik agar segera mengisi dan mengajukan jurnal.') + ` ${jrnRatioText}`,
        targetTab: 'jurnal',
        dueBadge: hasUrgent ? 'Mendesak!' : 'Belum Buat Jurnal',
        ratioSummary: journalRatio,
        highlightedStudents: missingJournals.all,
      });
    }
    if (pendingJrn.length > 0) {
      items.push({
        id: 'notif-ind-jrn',
        severity: overdueJrnCount > 0 ? 'high' : 'medium',
        title: `${pendingJrn.length} Jurnal Siswa Menunggu Validasi Industri`,
        detail:
          (overdueJrnCount > 0
            ? `${overdueJrnCount} jurnal menunggu ≥ 3 hari (berisiko mengunci absensi siswa). Segera validasi.`
            : 'Validasi wajib dilakukan maksimal 3 hari setelah pengisian jurnal siswa.') + ` ${jrnRatioText}`,
        targetTab: 'jurnal',
        dueBadge: overdueJrnCount > 0 ? 'Tenggat > 3 Hari!' : 'Antrean Validasi',
        ratioSummary: journalRatio,
        highlightedStudents: uniqueHighlightedStudents(
          pendingJrn
            .map((j) => studentById.get(j.studentId))
            .filter((s): s is Student => Boolean(s))
            .map((s) => ({
              studentId: s.id,
              name: s.name,
              className: s.className,
              status: 'pending_validation' as const,
            }))
        ),
      });
    }
    if (noScheduleStudents.length > 0) {
      items.push({
        id: 'notif-ind-no-schedule',
        severity: 'medium',
        title: `${noScheduleStudents.length} Siswa Belum Mendapat Jadwal Shift`,
        detail: 'Siswa sudah aktif ditempatkan namun belum memiliki jadwal shift mulai hari ini.',
        targetTab: 'jadwal',
        dueBadge: 'Belum Ada Jadwal',
        highlightedStudents: noScheduleStudents,
      });
    }
    const indUser = data.users.find((u) => u.id === userId);
    if (indUser) {
      if (!indUser.avatarUrl?.trim()) {
        items.push({
          id: 'notif-ind-avatar-missing',
          severity: 'medium',
          title: 'Foto Profil Admin Belum Diisi',
          detail: 'Segera unggah foto profil melalui menu Profil & Kata Sandi agar identitas pembimbing industri tampil profesional.',
          targetTab: 'dashboard',
          dueBadge: 'Foto Profil',
        });
      }
      if (!hasAnySocialLink(indUser)) {
        items.push({
          id: 'notif-ind-social-links',
          severity: 'info',
          title: 'Disarankan Mengisi Link Media Sosial',
          detail: 'Lengkapi tautan Instagram, TikTok, LinkedIn, atau profil lainnya di menu Profil & Kata Sandi untuk memudahkan kolaborasi industri.',
          targetTab: 'dashboard',
          dueBadge: 'Saran Profil',
        });
      }
    }
    return finalize(items);
  }

  if (role === 'guru') {
    const teacher = data.teachers.find((t) => t.userId === userId);
    const myStudents = data.students.filter((s) => !teacher || s.teacherId === teacher.id);
    const myIds = new Set(myStudents.map((s) => s.id));
    const unassignedStudents: HighlightedStudentItem[] = myStudents
      .filter((s) => !data.placements.some((p) => p.studentId === s.id && p.status === 'Aktif'))
      .map((s) => ({
        studentId: s.id,
        name: s.name,
        className: s.className,
        status: 'unassigned',
        detail: 'Belum memiliki penempatan praktik aktif',
      }));
    const noScheduleStudents: HighlightedStudentItem[] = myStudents
      .filter(
        (s) =>
          data.placements.some((p) => p.studentId === s.id && p.status === 'Aktif') &&
          !data.schedules.some((sc) => sc.studentId === s.id && sc.date >= today)
      )
      .map((s) => ({
        studentId: s.id,
        name: s.name,
        className: s.className,
        status: 'no_schedule',
        detail: 'Belum memiliki jadwal shift mulai hari ini',
      }));
    const missingJournals = collectMissingJournalStudents(myStudents);
    const notCheckedIn = myStudents.filter(
      (s) => !data.attendanceRecords.some((a) => a.studentId === s.id && a.date === today)
    );
    const myAttIds = new Set(
      data.attendanceRecords.filter((a) => myIds.has(a.studentId)).map((a) => a.id)
    );
    const pendingGuruAtt = data.attendanceValidations.filter(
      (v) => myAttIds.has(v.attendanceId) && !v.teacherValidatedAt
    );
    const unscoredMyAtt = data.attendanceRecords.filter(
      (a) =>
        myIds.has(a.studentId) &&
        (a.validationStatus === 'Menunggu validasi' ||
          (a.validationStatus === 'Valid' &&
            isAttendanceScoreIncomplete(validationByAttId.get(a.id))))
    );
    const pendingJrn = data.dailyJournals.filter(
      (j) =>
        myIds.has(j.studentId) &&
        hasAdminValidatedJournal(j, data.journalReviews) &&
        !hasTeacherValidatedJournal(j, data.journalReviews) &&
        j.status !== 'Revision Required'
    );
    const delayedStudentsCount = myStudents.filter((s) => {
      const activePlc = data.placements.find((p) => p.studentId === s.id && p.status === 'Aktif');
      const st = evaluateStudentJournalAndLockoutState({
        studentId: s.id,
        today,
        attendanceRecords: data.attendanceRecords,
        dailyJournals: data.dailyJournals,
        journalReviews: data.journalReviews,
        leaveRequests: data.leaveRequests,
        practiceSchedules: data.schedules,
        placements: data.placements,
        student: s,
        currentLocationId: activePlc?.locationId ?? null,
        practiceLocations: data.practiceLocations,
      });
      return st.pendingTeacherJournalCount >= 3 || st.exceededTeacherValidationDelay;
    }).length;
    const myVisits = (data.teacherVisits ?? []).filter(
      (v) => !teacher || v.teacherId === teacher.id || v.teacherUserId === userId
    );
    const endingPlacements = data.placements.filter((p) => {
      if (!myIds.has(p.studentId) || p.status !== 'Aktif') return false;
      const daysLeft = daysBetweenIsoDates(today, p.endDate);
      return daysLeft >= 0 && daysLeft <= 7;
    });
    const activeWarn = data.warnings.filter(
      (w) => myIds.has(w.studentId) && w.status !== 'Resolved' && w.status !== 'Closed'
    );
    const flaggedCount = data.activityLogs.filter(
      (l) => l.isFlagged && l.timestamp.startsWith(today)
    ).length;

    const pendingCorrGuru = data.attendanceCorrections.filter(
      (c) => myIds.has(c.studentId) && c.status === 'Waiting Verification'
    );
    const pendingLeaveGuru = data.leaveRequests.filter(
      (r) =>
        myIds.has(r.studentId) &&
        (r.status === 'Waiting Verification' || r.status === 'Late Submission')
    );

    if (missingJournals.locked.length > 0) {
      items.push({
        id: 'notif-guru-att-locked',
        severity: 'high',
        title: `${missingJournals.locked.length} Siswa Absensi Terblokir (Jurnal Belum Dibuat > 3 Hari)`,
        detail: 'Siswa bimbingan tidak dapat absen karena belum membuat jurnal > 3 hari atau pindah lokasi. Buka menu Absen Terblokir untuk membimbing atau buka kunci darurat (maks. 3×).',
        targetTab: 'terblokir',
        dueBadge: 'Absen Terblokir',
        highlightedStudents: missingJournals.locked,
      });
    }
    if (missingJournals.supervisorDelayed.length > 0) {
      items.push({
        id: 'notif-guru-jrn-delay3',
        severity: 'high',
        title: `${missingJournals.supervisorDelayed.length} Siswa Jurnal Belum Divalidasi > 3 Hari / > 3×`,
        detail: 'Validasi admin melewati 3 hari atau antrean guru melebihi 3× jurnal. Segera tindak lanjuti pada menu Absen Terblokir & Tunda Jurnal.',
        targetTab: 'terblokir',
        dueBadge: 'Validasi > 3× / 3 Hari',
        highlightedStudents: missingJournals.supervisorDelayed,
      });
    }
    if (pendingCorrGuru.length > 0) {
      items.push({
        id: 'notif-guru-corr',
        severity: 'high',
        title: `${pendingCorrGuru.length} Permintaan Koreksi Menunggu Persetujuan`,
        detail: 'Segera tinjau dan setujui/tolak permintaan koreksi absensi siswa bimbingan Anda.',
        targetTab: 'rekap',
        dueBadge: 'Perlu Persetujuan',
        highlightedStudents: uniqueHighlightedStudents(
          pendingCorrGuru
            .map((c) => studentById.get(c.studentId))
            .filter((s): s is Student => Boolean(s))
            .map((s) => ({
              studentId: s.id,
              name: s.name,
              className: s.className,
              status: 'pending_validation' as const,
            }))
        ),
      });
    }
    if (pendingLeaveGuru.length > 0) {
      items.push({
        id: 'notif-guru-leave',
        severity: 'high',
        title: `${pendingLeaveGuru.length} Pengajuan Izin / Sakit Menunggu Verifikasi`,
        detail: 'Segera periksa lampiran surat izin/sakit dan selesaikan verifikasi pengajuan siswa bimbingan.',
        targetTab: 'rekap',
        dueBadge: 'Perlu Verifikasi',
        highlightedStudents: uniqueHighlightedStudents(
          pendingLeaveGuru
            .map((r) => studentById.get(r.studentId))
            .filter((s): s is Student => Boolean(s))
            .map((s) => ({
              studentId: s.id,
              name: s.name,
              className: s.className,
              status: 'pending_validation' as const,
            }))
        ),
      });
    }
    if (unassignedStudents.length > 0) {
      items.push({
        id: 'notif-guru-unassigned',
        severity: 'high',
        title: `${unassignedStudents.length} Siswa Belum Bertugas / Ditempatkan`,
        detail: 'Segera tetapkan tempat praktik dan jadwal shift agar siswa dapat mulai absensi PKL.',
        targetTab: 'jadwal',
        dueBadge: 'Belum Bertugas!',
        highlightedStudents: unassignedStudents,
      });
    }
    if (myVisits.length === 0) {
      items.push({
        id: 'notif-guru-visit',
        severity: 'high',
        title: 'Wajib Melakukan Kunjungan & Mengisi Jurnal Kunjungan Industri',
        detail:
          'Guru pembimbing wajib mengunjungi minimal 1 tempat praktik serta mengisi foto/dokumen, wawancara admin, dan tabel observasi seluruh siswa.',
        targetTab: 'kunjungan',
        dueBadge: 'Wajib Kunjungan',
      });
    }
    if (activeWarn.length > 0) {
      items.push({
        id: 'notif-guru-warn',
        severity: 'high',
        title: `${activeWarn.length} Warning Siswa Bimbingan Aktif`,
        detail: 'Tindak lanjuti kasus kedisiplinan atau absensi tidak lengkap siswa.',
        targetTab: 'warning',
        dueBadge: 'Perlu Pembinaan',
      });
    }
    if (missingJournals.all.length > 0) {
      const hasUrgent = missingJournals.urgent.length > 0;
      items.push({
        id: 'notif-guru-missing-jrn',
        severity: hasUrgent ? 'high' : 'medium',
        title: `${missingJournals.all.length} Siswa Belum Membuat Jurnal Praktik`,
        detail:
          (hasUrgent
            ? `${missingJournals.urgent.length} siswa melewati tenggat/wajib jurnal pindah lokasi, ${missingJournals.reminder.length} siswa siap mengisi siklus 5 hari.`
            : 'Pantau dan ingatkan siswa bimbingan yang sudah mencapai 5 hari praktik agar segera mengisi jurnal.') + ` ${jrnRatioText}`,
        targetTab: 'jurnal',
        dueBadge: hasUrgent ? 'Mendesak!' : 'Belum Buat Jurnal',
        ratioSummary: journalRatio,
        highlightedStudents: missingJournals.all,
      });
    }
    if (noScheduleStudents.length > 0) {
      items.push({
        id: 'notif-guru-no-schedule',
        severity: 'medium',
        title: `${noScheduleStudents.length} Siswa Belum Mendapat Jadwal Shift`,
        detail: 'Siswa sudah memiliki penempatan aktif tetapi belum terjadwal mulai hari ini.',
        targetTab: 'jadwal',
        dueBadge: 'Belum Ada Jadwal',
        highlightedStudents: noScheduleStudents,
      });
    }
    if (pendingJrn.length > 0) {
      items.push({
        id: 'notif-guru-jrn',
        severity: delayedStudentsCount > 0 ? 'high' : 'medium',
        title: `${pendingJrn.length} Jurnal Tervalidasi Industri Menunggu Validasi Guru`,
        detail:
          (delayedStudentsCount > 0
            ? `${delayedStudentsCount} siswa sudah menumpuk ≥ 3 jurnal belum divalidasi guru (melebihi 3x membuat siswa tidak bisa absen).`
            : 'Validasi guru maksimal tertunda 3 kali jurnal agar siswa tetap bisa absen.') + ` ${jrnRatioText}`,
        targetTab: 'jurnal',
        dueBadge: delayedStudentsCount > 0 ? 'Batas Tertunda ≥ 3!' : 'Tahap Guru',
        ratioSummary: journalRatio,
        highlightedStudents: uniqueHighlightedStudents(
          pendingJrn
            .map((j) => studentById.get(j.studentId))
            .filter((s): s is Student => Boolean(s))
            .map((s) => ({
              studentId: s.id,
              name: s.name,
              className: s.className,
              status: 'pending_validation' as const,
            }))
        ),
      });
    }
    if (pendingGuruAtt.length > 0) {
      items.push({
        id: 'notif-guru-att-val',
        severity: 'medium',
        title: `${pendingGuruAtt.length} Validasi & Penilaian Absen Siap Ditinjau Guru`,
        detail: `Absensi telah divalidasi industri dan menunggu pengesahan Guru Pembimbing. ${attRatioText}`,
        targetTab: 'rekap',
        dueBadge: 'Tahap Guru',
        ratioSummary: attRatio,
      });
    }
    if (unscoredMyAtt.length > 0 && pendingGuruAtt.length === 0) {
      items.push({
        id: 'notif-guru-unscored',
        severity: 'medium',
        title: `${unscoredMyAtt.length} Absensi Siswa Belum Selesai Divalidasi / Dinilai`,
        detail: `Koordinasikan dengan admin tempat praktik agar validasi dan nilai kompetensi segera diselesaikan. ${attRatioText}`,
        targetTab: 'rekap',
        dueBadge: 'Belum Dinilai',
        ratioSummary: attRatio,
        highlightedStudents: uniqueHighlightedStudents(
          unscoredMyAtt
            .map((a) => studentById.get(a.studentId))
            .filter((s): s is Student => Boolean(s))
            .map((s) => ({
              studentId: s.id,
              name: s.name,
              className: s.className,
              status: 'pending_validation' as const,
            }))
        ),
      });
    }
    if (notCheckedIn.length > 0) {
      items.push({
        id: 'notif-guru-att',
        severity: 'medium',
        title: `${notCheckedIn.length} Siswa Belum Check-In (${today})`,
        detail: 'Pantau status kehadiran hari ini atau hubungi pembimbing lapangan.',
        targetTab: 'dashboard',
        dueBadge: 'Pantau Hari Ini',
      });
    }
    if (endingPlacements.length > 0) {
      items.push({
        id: 'notif-guru-ending',
        severity: 'info',
        title: `${endingPlacements.length} Siswa Mendekati Akhir Masa Praktik`,
        detail: 'Jadwalkan kunjungan/evaluasi akhir dan verifikasi kelengkapan portofolio siswa.',
        targetTab: 'rekap',
        dueBadge: 'Tenggat ≤ 7 Hari',
      });
    }
    if (flaggedCount > 0) {
      items.push({
        id: 'notif-guru-flag',
        severity: 'info',
        title: `${flaggedCount} Perubahan Jadwal/Penempatan Ditandai Hari Ini`,
        detail: 'Cek histori perubahan bertanda pada menu Jadwal & Data Praktik.',
        targetTab: 'jadwal',
      });
    }
    const guruUser = data.users.find((u) => u.id === userId);
    if (guruUser) {
      if (!guruUser.avatarUrl?.trim()) {
        items.push({
          id: 'notif-guru-avatar-missing',
          severity: 'medium',
          title: 'Foto Profil Guru Belum Diisi',
          detail: 'Segera unggah foto profil melalui menu Profil & Kata Sandi agar mudah dikenali siswa dan mitra industri.',
          targetTab: 'dashboard',
          dueBadge: 'Foto Profil',
        });
      }
      if (!hasAnySocialLink(guruUser)) {
        items.push({
          id: 'notif-guru-social-links',
          severity: 'info',
          title: 'Disarankan Mengisi Link Media Sosial',
          detail: 'Tambahkan tautan Instagram, TikTok, LinkedIn, atau media lainnya melalui menu Profil & Kata Sandi untuk jejaring profesional.',
          targetTab: 'dashboard',
          dueBadge: 'Saran Profil',
        });
      }
    }
    return finalize(items);
  }

  // super_admin
  const pendingUsers = data.users.filter((u) => u.status === 'pending_approval');
  const overdueUsers = pendingUsers.filter(
    (u) => daysBetweenIsoDates(u.createdAt, today) >= 2
  ).length;
  const unassignedAll: HighlightedStudentItem[] = data.students
    .filter((s) => !data.placements.some((p) => p.studentId === s.id && p.status === 'Aktif'))
    .map((s) => ({
      studentId: s.id,
      name: s.name,
      className: s.className,
      status: 'unassigned',
      detail: 'Belum memiliki penempatan praktik aktif',
    }));
  const noScheduleAll: HighlightedStudentItem[] = data.students
    .filter(
      (s) =>
        data.placements.some((p) => p.studentId === s.id && p.status === 'Aktif') &&
        !data.schedules.some((sc) => sc.studentId === s.id && sc.date >= today)
    )
    .map((s) => ({
      studentId: s.id,
      name: s.name,
      className: s.className,
      status: 'no_schedule',
      detail: 'Belum memiliki jadwal shift mulai hari ini',
    }));
  const missingJournalsAll = collectMissingJournalStudents(data.students);
  const flaggedToday = data.activityLogs.filter(
    (l) => l.isFlagged && l.timestamp.startsWith(today)
  ).length;
  const pendingJrnAllList = data.dailyJournals.filter(
    (j) => j.status === 'Submitted' || j.status === 'Reviewed by Admin'
  );
  const overdueJrnAllCount = pendingJrnAllList.filter(
    (j) => daysBetweenIsoDates(j.date, today) >= 3
  ).length;
  const pendingAttAllList = data.attendanceRecords.filter(
    (a) =>
      a.validationStatus === 'Menunggu validasi' ||
      (a.validationStatus === 'Valid' &&
        isAttendanceScoreIncomplete(validationByAttId.get(a.id)))
  );
  const overdueAttAllCount = pendingAttAllList.filter(
    (a) => daysBetweenIsoDates(a.date, today) >= 2
  ).length;

  if (missingJournalsAll.locked.length > 0) {
    items.push({
      id: 'notif-sa-att-locked',
      severity: 'high',
      title: `${missingJournalsAll.locked.length} Siswa Absensi Terblokir (Jurnal Belum Dibuat > 3 Hari)`,
      detail: 'Siswa lintas sekolah terkunci absensinya karena jurnal belum dibuat > 3 hari atau pindah lokasi belum dijurnalkan. Kelola dari menu Absen Terblokir (buka kunci maks. 3×).',
      targetTab: 'terblokir',
      dueBadge: 'Absen Terblokir',
      highlightedStudents: missingJournalsAll.locked,
    });
  }
  if (missingJournalsAll.supervisorDelayed.length > 0) {
    items.push({
      id: 'notif-sa-jrn-delay3',
      severity: 'high',
      title: `${missingJournalsAll.supervisorDelayed.length} Siswa Jurnal Belum Divalidasi > 3 Hari / > 3×`,
      detail: 'Validasi jurnal oleh Admin/Guru melewati batas 3 hari atau > 3× jurnal. Awasi dan percepat penyelesaian melalui menu Absen Terblokir & Tunda Jurnal.',
      targetTab: 'terblokir',
      dueBadge: 'Validasi > 3× / 3 Hari',
      highlightedStudents: missingJournalsAll.supervisorDelayed,
    });
  }
  if (pendingUsers.length > 0) {
    items.push({
      id: 'notif-sa-users',
      severity: 'high',
      title: `${pendingUsers.length} Akun Menunggu Approval`,
      detail:
        overdueUsers > 0
          ? `${overdueUsers} pendaftar menunggu aktivasi ≥ 2 hari di menu User & Approval Akun.`
          : 'Verifikasi pendaftar baru pada menu User & Approval Akun.',
      targetTab: 'users',
      dueBadge: overdueUsers > 0 ? `${overdueUsers} Menunggu ≥ 2 Hari` : 'Antrean Approval',
    });
  }
  if (unassignedAll.length > 0) {
    items.push({
      id: 'notif-sa-unassigned',
      severity: 'high',
      title: `${unassignedAll.length} Siswa Belum Bertugas / Ditempatkan`,
      detail: 'Tentukan tempat praktik dan admin industri agar siswa bisa memulai absensi PKL.',
      targetTab: 'penempatan',
      dueBadge: 'Belum Bertugas!',
      highlightedStudents: unassignedAll,
    });
  }
  if (missingJournalsAll.all.length > 0) {
    const hasUrgent = missingJournalsAll.urgent.length > 0;
    items.push({
      id: 'notif-sa-missing-jrn',
      severity: hasUrgent ? 'high' : 'medium',
      title: `${missingJournalsAll.all.length} Siswa Belum Membuat Jurnal Praktik`,
      detail:
        (hasUrgent
          ? `${missingJournalsAll.urgent.length} siswa melewati tenggat/wajib jurnal pindah lokasi, ${missingJournalsAll.reminder.length} siswa siap mengisi siklus 5 hari.`
          : 'Pantau siswa yang telah mencapai siklus 5 hari praktik namun belum mengisi jurnal.') + ` ${jrnRatioText}`,
      targetTab: 'jurnal',
      dueBadge: hasUrgent ? 'Mendesak!' : 'Belum Buat Jurnal',
      ratioSummary: journalRatio,
      highlightedStudents: missingJournalsAll.all,
    });
  }
  if (noScheduleAll.length > 0) {
    items.push({
      id: 'notif-sa-no-schedule',
      severity: 'medium',
      title: `${noScheduleAll.length} Siswa Belum Mendapat Jadwal Shift`,
      detail: 'Penempatan sudah aktif namun jadwal shift mulai hari ini belum disusun.',
      targetTab: 'penempatan',
      dueBadge: 'Belum Ada Jadwal',
      highlightedStudents: noScheduleAll,
    });
  }
  if (pendingJrnAllList.length > 0) {
    items.push({
      id: 'notif-sa-jrn',
      severity: overdueJrnAllCount > 0 ? 'high' : 'medium',
      title: `${pendingJrnAllList.length} Jurnal Menunggu Validasi Admin/Guru`,
      detail:
        (overdueJrnAllCount > 0
          ? `${overdueJrnAllCount} jurnal tertunda ≥ 3 hari (berisiko mengunci absensi siswa).`
          : 'Pantau rekap dan dorong percepatan validasi jurnal pada menu Jurnal, Absensi & Nilai.') + ` ${jrnRatioText}`,
      targetTab: 'jurnal',
      dueBadge: overdueJrnAllCount > 0 ? `Tertunda ≥ 3 Hari` : 'Antrean Validasi',
      ratioSummary: journalRatio,
      highlightedStudents: uniqueHighlightedStudents(
        pendingJrnAllList
          .map((j) => studentById.get(j.studentId))
          .filter((s): s is Student => Boolean(s))
          .map((s) => ({
            studentId: s.id,
            name: s.name,
            className: s.className,
            status: 'pending_validation' as const,
          }))
      ),
    });
  }
  if (pendingAttAllList.length > 0) {
    items.push({
      id: 'notif-sa-att-val',
      severity: overdueAttAllCount > 0 ? 'high' : 'medium',
      title: `${pendingAttAllList.length} Absensi Belum Divalidasi / Belum Dinilai`,
      detail:
        (overdueAttAllCount > 0
          ? `${overdueAttAllCount} absensi tertunda ≥ 2 hari. Segera tindak lanjuti penilaian kompetensi.`
          : 'Cek antrean validasi dan nilai kompetensi siswa pada menu Jurnal, Absensi & Nilai.') + ` ${attRatioText}`,
      targetTab: 'jurnal',
      dueBadge: overdueAttAllCount > 0 ? `Tertunda ≥ 2 Hari` : 'Belum Dinilai',
      ratioSummary: attRatio,
      highlightedStudents: uniqueHighlightedStudents(
        pendingAttAllList
          .map((a) => studentById.get(a.studentId))
          .filter((s): s is Student => Boolean(s))
          .map((s) => ({
            studentId: s.id,
            name: s.name,
            className: s.className,
            status: 'pending_validation' as const,
          }))
      ),
    });
  }
  if (flaggedToday > 0) {
    items.push({
      id: 'notif-sa-flagged',
      severity: 'medium',
      title: `${flaggedToday} Aktivitas Perubahan Data Ditandai Hari Ini`,
      detail: 'Periksa log audit bertanda untuk pengawasan perubahan penempatan/shift.',
      targetTab: 'audit',
      dueBadge: 'Audit Hari Ini',
    });
  }

  const saUser = data.users.find((u) => u.id === userId);
  if (saUser) {
    if (!saUser.avatarUrl?.trim()) {
      items.push({
        id: 'notif-sa-avatar-missing',
        severity: 'info',
        title: 'Foto Profil Akun Belum Diisi',
        detail: 'Lengkapi foto profil Anda melalui tombol Profil & Kata Sandi.',
        targetTab: 'dashboard',
        dueBadge: 'Foto Profil',
      });
    }
    if (!hasAnySocialLink(saUser)) {
      items.push({
        id: 'notif-sa-social-links',
        severity: 'info',
        title: 'Disarankan Mengisi Link Media Sosial',
        detail: 'Tambahkan tautan Instagram, TikTok, LinkedIn, atau lainnya pada menu Profil & Kata Sandi.',
        targetTab: 'dashboard',
        dueBadge: 'Saran Profil',
      });
    }
  }

  return finalize(items);
}

/**
 * Generates a stable signature from urgent (severity === 'high') notification items
 * so dashboard alert pop-ups re-open automatically whenever a new urgent item arrives.
 */
export function buildUrgentNotificationSignature(
  items: Pick<RoleNotificationItem, 'id' | 'severity' | 'title'>[]
): string {
  const urgent = items
    .filter((i) => i.severity === 'high')
    .map((i) => `${i.id}:${i.title}`)
    .sort();
  return urgent.join('|');
}

export interface PublicMonthlyTopStudent {
  studentId: string;
  studentName: string;
  className: string;
  locationName: string;
  totalStars: number;
  reviewCount: number;
  avgScore: number;
}

export interface PublicMonthlySummary {
  monthKey: string;
  monthLabel: string;
  topStudents: PublicMonthlyTopStudent[];
}

export interface PublicLocationAdminHighlight {
  id: string;
  name: string;
  position: string;
}

export interface PublicLocationHighlight {
  id: string;
  name: string;
  industrySector: string;
  address: string;
  latitude: number;
  longitude: number;
  radiusMeters: number;
  googleViewUrl: string | null;
  googlePhotoUrl: string | null;
  googleRating: number | null;
  googleReviewCount: number | null;
  googleReviewSummary: string | null;
  googlePlaceId: string | null;
  googlePhotos: Array<{
    url: string;
    authorName?: string | null;
    authorUri?: string | null;
  }> | null;
  googleReviews: Array<{
    authorName: string;
    authorUri?: string | null;
    rating: number;
    relativeTime?: string | null;
    text: string;
  }> | null;
  googleSyncedAt: string | null;
  admins: PublicLocationAdminHighlight[];
  activeStudentsCount: number;
}

export interface PublicHighlightsData {
  totalStudents: number;
  totalLocations: number;
  totalActivePlacements: number;
  monthlyTop: PublicMonthlySummary[];
  locations: PublicLocationHighlight[];
}

const INDONESIAN_MONTHS = [
  'Januari',
  'Februari',
  'Maret',
  'April',
  'Mei',
  'Juni',
  'Juli',
  'Agustus',
  'September',
  'Oktober',
  'November',
  'Desember',
];

function formatMonthLabelId(monthKey: string): string {
  const [yStr, mStr] = monthKey.split('-');
  const mIdx = Number(mStr) - 1;
  const monthName = INDONESIAN_MONTHS[mIdx] ?? monthKey;
  return yStr ? `${monthName} ${yStr}` : monthKey;
}

/**
 * Computes privacy-safe aggregate counts and monthly top students ranked by
 * journal stars and mentor evaluation scores, plus practice location highlights.
 */
export function computePublicMonthlyHighlights(input: {
  students: Student[];
  locations: PracticeLocation[];
  practiceAdmins?: PracticeAdmin[];
  placements: StudentPlacement[];
  journals: DailyJournal[];
  journalReviews: JournalReview[];
  attendance: AttendanceRecord[];
  validations: AttendanceValidation[];
  maxMonths?: number;
}): PublicHighlightsData {
  const studentMap = new Map(input.students.map((s) => [s.id, s]));
  const locationMap = new Map(input.locations.map((l) => [l.id, l]));
  const activePlacementByStudent = new Map<string, StudentPlacement>();
  for (const plc of input.placements) {
    if (plc.status === 'Aktif' || !activePlacementByStudent.has(plc.studentId)) {
      activePlacementByStudent.set(plc.studentId, plc);
    }
  }

  const journalMap = new Map(input.journals.map((j) => [j.id, j]));
  const attendanceMap = new Map(input.attendance.map((a) => [a.id, a]));

  interface StudentMonthBucket {
    studentId: string;
    totalStars: number;
    reviewCount: number;
    scoreSum: number;
    scoreCount: number;
  }

  const monthBuckets = new Map<string, Map<string, StudentMonthBucket>>();

  const ensureBucket = (monthKey: string, studentId: string): StudentMonthBucket => {
    let byStu = monthBuckets.get(monthKey);
    if (!byStu) {
      byStu = new Map();
      monthBuckets.set(monthKey, byStu);
    }
    let b = byStu.get(studentId);
    if (!b) {
      b = {
        studentId,
        totalStars: 0,
        reviewCount: 0,
        scoreSum: 0,
        scoreCount: 0,
      };
      byStu.set(studentId, b);
    }
    return b;
  };

  for (const rev of input.journalReviews) {
    const jrn = journalMap.get(rev.journalId);
    if (!jrn || !jrn.date || jrn.date.length < 7) continue;
    if (!studentMap.has(jrn.studentId)) continue;
    const monthKey = jrn.date.slice(0, 7);
    const bucket = ensureBucket(monthKey, jrn.studentId);
    const stars = Math.max(0, Math.min(5, Number(rev.starRating) || 0));
    bucket.totalStars += stars;
    bucket.reviewCount += 1;
  }

  for (const val of input.validations) {
    const att = attendanceMap.get(val.attendanceId);
    if (!att || !att.date || att.date.length < 7) continue;
    if (!studentMap.has(att.studentId)) continue;
    const monthKey = att.date.slice(0, 7);
    const bucket = ensureBucket(monthKey, att.studentId);
    const avg =
      (Number(val.scores.sikap || 0) +
        Number(val.scores.disiplin || 0) +
        Number(val.scores.keterampilan || 0) +
        Number(val.scores.inisiatif || 0)) /
      4;
    if (avg > 0) {
      bucket.scoreSum += avg;
      bucket.scoreCount += 1;
    }
  }

  const maxMonths = input.maxMonths ?? 6;
  const sortedMonths = Array.from(monthBuckets.keys())
    .sort((a, b) => b.localeCompare(a))
    .slice(0, maxMonths);

  const monthlyTop: PublicMonthlySummary[] = sortedMonths.map((monthKey) => {
    const byStu = monthBuckets.get(monthKey)!;
    const ranked: PublicMonthlyTopStudent[] = Array.from(byStu.values())
      .map((b) => {
        const stu = studentMap.get(b.studentId)!;
        const plc = activePlacementByStudent.get(b.studentId);
        const loc = plc ? locationMap.get(plc.locationId) : undefined;
        return {
          studentId: b.studentId,
          studentName: stu.name,
          className: stu.className,
          locationName: loc?.name ?? 'Mitra Industri HITS',
          totalStars: b.totalStars,
          reviewCount: b.reviewCount,
          avgScore:
            b.scoreCount > 0 ? Math.round((b.scoreSum / b.scoreCount) * 10) / 10 : 0,
        };
      })
      .sort((a, b) => {
        if (b.totalStars !== a.totalStars) return b.totalStars - a.totalStars;
        if (b.avgScore !== a.avgScore) return b.avgScore - a.avgScore;
        if (b.reviewCount !== a.reviewCount) return b.reviewCount - a.reviewCount;
        return a.studentName.localeCompare(b.studentName);
      })
      .slice(0, 3);

    return {
      monthKey,
      monthLabel: formatMonthLabelId(monthKey),
      topStudents: ranked,
    };
  });

  const adminsByLocation = new Map<string, PublicLocationAdminHighlight[]>();
  for (const adm of input.practiceAdmins ?? []) {
    const arr = adminsByLocation.get(adm.locationId) ?? [];
    arr.push({ id: adm.id, name: adm.name, position: adm.position });
    adminsByLocation.set(adm.locationId, arr);
  }

  const activeCountByLocation = new Map<string, number>();
  for (const plc of input.placements) {
    if (plc.status === 'Aktif') {
      activeCountByLocation.set(
        plc.locationId,
        (activeCountByLocation.get(plc.locationId) ?? 0) + 1
      );
    }
  }

  const locations: PublicLocationHighlight[] = input.locations.map((loc) => ({
    id: loc.id,
    name: loc.name,
    industrySector: loc.industrySector,
    address: loc.address,
    latitude: loc.latitude,
    longitude: loc.longitude,
    radiusMeters: loc.radiusMeters,
    googleViewUrl: loc.googleViewUrl ?? null,
    googlePhotoUrl: loc.googlePhotoUrl ?? null,
    googleRating: loc.googleRating ?? null,
    googleReviewCount: loc.googleReviewCount ?? null,
    googleReviewSummary: loc.googleReviewSummary ?? null,
    googlePlaceId: loc.googlePlaceId ?? null,
    googlePhotos: Array.isArray(loc.googlePhotos) ? loc.googlePhotos : null,
    googleReviews: Array.isArray(loc.googleReviews) ? loc.googleReviews : null,
    googleSyncedAt: loc.googleSyncedAt ?? null,
    admins: adminsByLocation.get(loc.id) ?? [],
    activeStudentsCount: activeCountByLocation.get(loc.id) ?? 0,
  }));

  return {
    totalStudents: input.students.length,
    totalLocations: input.locations.length,
    totalActivePlacements: input.placements.filter((p) => p.status === 'Aktif').length,
    monthlyTop,
    locations,
  };
}

/**
 * Siswa dapat memperbaiki / mengedit jurnal selama belum divalidasi oleh
 * Admin Tempat Praktik maupun Guru Pembimbing (Draft, Submitted, Revision Required).
 */
export function canStudentEditJournal(status: JournalStatus): boolean {
  return status === 'Draft' || status === 'Submitted' || status === 'Revision Required';
}

export interface ParsedBulkUserRow {
  role: 'siswa' | 'guru' | 'admin_industri';
  name: string;
  email: string;
  identityNumber: string;
  nik?: string | null;
  phone: string;
  extraInfo: string;
  defaultPassword: string;
}

export interface BulkUsersParseResult {
  validRows: ParsedBulkUserRow[];
  errors: string[];
}

/**
 * Parses CSV / semicolon / tab-separated bulk account rows:
 * Role, Nama, Email, NIS/NIP/ID, Telepon, Kelas/Bidang/Jabatan, Password(opsional)
 */
export function parseBulkUsersCsv(
  rawText: string,
  defaultPasswordFallback = DEFAULT_TEMP_PASSWORD
): BulkUsersParseResult {
  const lines = rawText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  if (lines.length === 0) {
    return { validRows: [], errors: ['Daftar pengguna masal masih kosong.'] };
  }

  const validRows: ParsedBulkUserRow[] = [];
  const errors: string[] = [];
  const seenEmails = new Set<string>();
  const seenStudentNis = new Set<string>();
  const seenStudentNik = new Set<string>();

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const delim = line.includes('\t')
      ? '\t'
      : line.includes(';') && !line.includes(',')
      ? ';'
      : ',';
    const cols = line.split(delim).map((c) => c.trim().replace(/^"|"$/g, ''));

    if (
      i === 0 &&
      (cols[0]?.toLowerCase().includes('role') ||
        cols[0]?.toLowerCase().includes('peran') ||
        cols[2]?.toLowerCase().includes('email'))
    ) {
      continue;
    }

    if (cols.length < 4) {
      errors.push(
        `Baris ${i + 1}: minimal 4 kolom (Role, Nama, Email, NIS/NIP/ID).`
      );
      continue;
    }

    const rawRole = (cols[0] ?? '').toLowerCase();
    let role: ParsedBulkUserRow['role'] | null = null;
    if (rawRole === 'siswa' || rawRole === 'student' || rawRole === 'murid') {
      role = 'siswa';
    } else if (rawRole === 'guru' || rawRole === 'teacher' || rawRole === 'pembimbing') {
      role = 'guru';
    } else if (
      rawRole === 'admin_industri' ||
      rawRole === 'admin industri' ||
      rawRole === 'admin praktek' ||
      rawRole === 'admin praktik' ||
      rawRole === 'admin'
    ) {
      role = 'admin_industri';
    }

    if (!role) {
      errors.push(
        `Baris ${i + 1}: role "${cols[0]}" tidak dikenali (gunakan siswa, guru, atau admin_industri).`
      );
      continue;
    }

    const name = (cols[1] ?? '').trim();
    const email = (cols[2] ?? '').trim().toLowerCase();
    const identityNumber = (cols[3] ?? '').trim();
    const phone = (cols[4] ?? '').trim() || '081200000000';
    const extraInfo = (cols[5] ?? '').trim();
    const rowPass =
      (cols[6] ?? '').trim() || defaultPasswordFallback || DEFAULT_TEMP_PASSWORD;
    const rawNik = (cols[7] ?? '').trim();

    if (name.length < 3) {
      errors.push(`Baris ${i + 1}: nama "${name}" minimal 3 karakter.`);
      continue;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      errors.push(`Baris ${i + 1}: email "${email}" tidak valid.`);
      continue;
    }
    if (seenEmails.has(email)) {
      errors.push(`Baris ${i + 1}: email "${email}" duplikat di daftar impor.`);
      continue;
    }
    if (identityNumber.length < 4 && role !== 'admin_industri') {
      errors.push(
        `Baris ${i + 1}: ${role === 'siswa' ? 'NIS' : 'NIP'} "${identityNumber}" minimal 4 karakter.`
      );
      continue;
    }
    let normalizedNik: string | null = null;
    if (role === 'siswa') {
      const nisKey = normalizeIdentityKey(identityNumber);
      if (seenStudentNis.has(nisKey)) {
        errors.push(`Baris ${i + 1}: NIS "${identityNumber}" duplikat di daftar impor.`);
        continue;
      }
      if (rawNik) {
        const nikCheck = validateStudentNik(rawNik, { required: false });
        if (!nikCheck.valid) {
          errors.push(`Baris ${i + 1}: ${nikCheck.error}`);
          continue;
        }
        if (nikCheck.normalized && seenStudentNik.has(nikCheck.normalized)) {
          errors.push(`Baris ${i + 1}: NIK "${nikCheck.normalized}" duplikat di daftar impor.`);
          continue;
        }
        normalizedNik = nikCheck.normalized;
      }
    }
    if (rowPass !== DEFAULT_TEMP_PASSWORD) {
      const passErr = validateStrongPassword(rowPass, 'Password');
      if (passErr) {
        errors.push(`Baris ${i + 1}: ${passErr}`);
        continue;
      }
    }

    seenEmails.add(email);
    if (role === 'siswa') {
      seenStudentNis.add(normalizeIdentityKey(identityNumber));
      if (normalizedNik) seenStudentNik.add(normalizedNik);
    }
    validRows.push({
      role,
      name,
      email,
      identityNumber,
      nik: normalizedNik,
      phone,
      extraInfo,
      defaultPassword: rowPass,
    });
  }

  return { validRows, errors };
}

export interface PlacementConflictResult {
  hasConflict: boolean;
  conflictType: 'none' | 'active_placement' | 'double_shift';
  conflictingPlacement: StudentPlacement | null;
  conflictingSchedule: PracticeSchedule | null;
  message: string | null;
}

function normalizeMinutesRange(startHHmm: string, endHHmm: string): [number, number] {
  const s = timeToMinutes(startHHmm);
  let e = timeToMinutes(endHHmm);
  if (e <= s) e += 24 * 60;
  return [s, e];
}

export function doShiftTimesOverlap(
  aStart: string,
  aEnd: string,
  bStart: string,
  bEnd: string
): boolean {
  const [s1, e1] = normalizeMinutesRange(aStart, aEnd);
  const [s2, e2] = normalizeMinutesRange(bStart, bEnd);
  return s1 < e2 && s2 < e1;
}

export function detectPlacementAndShiftConflict(input: {
  studentId: string;
  targetPlacementId?: string;
  targetLocationId: string;
  targetDate?: string;
  checkInStart: string;
  checkOutEnd: string;
  placements: StudentPlacement[];
  schedules: PracticeSchedule[];
  locations: PracticeLocation[];
}): PlacementConflictResult {
  const activeStatuses = new Set<StudentPlacement['status']>([
    'Aktif',
    'Menunggu Validasi Admin',
  ]);

  const otherActive = input.placements.find(
    (p) =>
      p.studentId === input.studentId &&
      p.id !== (input.targetPlacementId ?? '') &&
      activeStatuses.has(p.status)
  );

  if (otherActive) {
    const locName =
      input.locations.find((l) => l.id === otherActive.locationId)?.name ??
      otherActive.locationId;
    const sameLoc = otherActive.locationId === input.targetLocationId;
    return {
      hasConflict: true,
      conflictType: 'active_placement',
      conflictingPlacement: otherActive,
      conflictingSchedule: null,
      message: sameLoc
        ? `Siswa sudah memiliki penempatan ${otherActive.status} di ${locName} (${otherActive.shiftName} ${otherActive.checkInStart}–${otherActive.checkOutEnd}). Ubah data yang ada atau tarik penempatan sebelumnya.`
        : `Siswa masih terdaftar (${otherActive.status}) di ${locName} (${otherActive.shiftName} ${otherActive.checkInStart}–${otherActive.checkOutEnd}). Untuk mencegah double tempat & double shift, tarik siswa dari tempat sebelumnya terlebih dahulu.`,
    };
  }

  if (input.targetDate) {
    const conflictingSch = input.schedules.find(
      (s) =>
        s.studentId === input.studentId &&
        s.date === input.targetDate &&
        !s.isHoliday &&
        s.placementId !== (input.targetPlacementId ?? '') &&
        doShiftTimesOverlap(s.startTime, s.endTime, input.checkInStart, input.checkOutEnd)
    );
    if (conflictingSch) {
      return {
        hasConflict: true,
        conflictType: 'double_shift',
        conflictingPlacement: null,
        conflictingSchedule: conflictingSch,
        message: `Jadwal bentrok (double shift) pada ${input.targetDate}: siswa sudah terjadwal ${conflictingSch.shiftName} (${conflictingSch.startTime}–${conflictingSch.endTime}).`,
      };
    }
  }

  return {
    hasConflict: false,
    conflictType: 'none',
    conflictingPlacement: null,
    conflictingSchedule: null,
    message: null,
  };
}

export type ShiftVisualCategory = 'pagi' | 'middle' | 'sore' | 'malam' | 'libur' | 'lainnya';

export function classifyShiftCategory(params: {
  shiftName: string;
  startTime?: string;
  isHoliday?: boolean;
}): {
  category: ShiftVisualCategory;
  shortLabel: string;
} {
  const name = (params.shiftName ?? '').trim().toLowerCase();
  if (params.isHoliday || /\b(libur|off|cuti)\b/.test(name)) {
    return { category: 'libur', shortLabel: 'Libur' };
  }
  if (/middle|\bmid\b/.test(name)) {
    return { category: 'middle', shortLabel: 'Middle' };
  }
  if (/pagi|morning|shift\s*1\b/.test(name)) {
    return { category: 'pagi', shortLabel: 'Pagi' };
  }
  if (/siang|sore|afternoon|evening|shift\s*2\b/.test(name)) {
    return { category: 'sore', shortLabel: 'Siang' };
  }
  if (/malam|night|audit|shift\s*3\b/.test(name)) {
    return { category: 'malam', shortLabel: 'Malam' };
  }

  // Fallback by scheduled start time if shift name is custom
  if (params.startTime && /^\d{2}:\d{2}$/.test(params.startTime)) {
    const mins = timeToMinutes(params.startTime);
    if (mins >= 4 * 60 && mins < 9 * 60 + 30) {
      return { category: 'pagi', shortLabel: 'Pagi' };
    }
    if (mins >= 9 * 60 + 30 && mins < 13 * 60) {
      return { category: 'middle', shortLabel: 'Middle' };
    }
    if (mins >= 13 * 60 && mins < 19 * 60) {
      return { category: 'sore', shortLabel: 'Sore' };
    }
    return { category: 'malam', shortLabel: 'Malam' };
  }

  const trimmed = (params.shiftName ?? '').trim();
  return {
    category: 'lainnya',
    shortLabel: trimmed.length > 8 ? `${trimmed.slice(0, 7)}…` : trimmed || 'Shift',
  };
}

export interface MonthDateColumn {
  date: string; // YYYY-MM-DD
  dayNum: string; // 01..31
  weekdayShort: string; // Min..Sab
  isWeekend: boolean;
}

const WEEKDAY_SHORT_ID = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'];

export function getMonthDateColumns(yearMonth: string): MonthDateColumn[] {
  const match = /^(\d{4})-(\d{2})$/.exec((yearMonth ?? '').trim());
  if (!match) return [];
  const year = Number(match[1]);
  const month = Number(match[2]);
  if (!year || month < 1 || month > 12) return [];

  const daysInMonth = new Date(Date.UTC(year, month, 0)).getUTCDate();
  const columns: MonthDateColumn[] = [];
  for (let d = 1; d <= daysInMonth; d++) {
    const dayNum = String(d).padStart(2, '0');
    const date = `${match[1]}-${match[2]}-${dayNum}`;
    const jsDay = new Date(`${date}T12:00:00Z`).getUTCDay();
    columns.push({
      date,
      dayNum,
      weekdayShort: WEEKDAY_SHORT_ID[jsDay] ?? '',
      isWeekend: jsDay === 0 || jsDay === 6,
    });
  }
  return columns;
}

export interface BulkDivisionAssignmentInput {
  placementId: string;
  assignedDivision: string;
}

export function normalizeBulkDivisionAssignments(
  assignments: BulkDivisionAssignmentInput[],
  maxLen = 80
): {
  valid: Array<{ placementId: string; assignedDivision: string | null }>;
  error: string | null;
} {
  if (!Array.isArray(assignments) || assignments.length === 0) {
    return { valid: [], error: 'Pilih minimal 1 siswa untuk menyimpan bagian / divisi.' };
  }
  const deduped = new Map<string, string | null>();
  for (const row of assignments) {
    const id = String(row.placementId ?? '').trim();
    if (!id) continue;
    const clean = String(row.assignedDivision ?? '').trim().slice(0, maxLen);
    deduped.set(id, clean.length > 0 ? clean : null);
  }
  if (deduped.size === 0) {
    return { valid: [], error: 'Tidak ada data penempatan siswa yang valid.' };
  }
  return {
    valid: Array.from(deduped.entries()).map(([placementId, assignedDivision]) => ({
      placementId,
      assignedDivision,
    })),
    error: null,
  };
}

export function normalizeUniqueIdSelection(ids: string[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const raw of ids) {
    const id = String(raw ?? '').trim();
    if (!id || seen.has(id)) continue;
    seen.add(id);
    out.push(id);
  }
  return out;
}

function escapeExcelHtml(raw: unknown): string {
  const str = String(raw ?? '');
  const trimmed = str.trimStart();
  const safe = /^[=+\-@\t\r]/.test(trimmed) ? `'${str}` : str;
  return safe
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/\n/g, '<br/>');
}

export function formatExcelHtmlExport(params: {
  title: string;
  subtitle?: string;
  metaLines?: string[];
  headers: string[];
  rows: (string | number | boolean | null | undefined)[][];
}): string {
  const { title, subtitle, metaLines = [], headers, rows } = params;
  const colSpan = Math.max(1, headers.length);
  const headerCells = headers
    .map(
      (h) =>
        `<th style="background:#112238;color:#FFFFFF;font-weight:bold;border:1px solid #CBD5E1;padding:6px 8px;text-align:left;">${escapeExcelHtml(
          h
        )}</th>`
    )
    .join('');
  const bodyRows = rows
    .map((r, idx) => {
      const bg = idx % 2 === 1 ? '#F8FAFC' : '#FFFFFF';
      const cells = r
        .map(
          (cell) =>
            `<td style="background:${bg};border:1px solid #CBD5E1;padding:5px 8px;vertical-align:top;">${escapeExcelHtml(
              cell ?? '-'
            )}</td>`
        )
        .join('');
      return `<tr>${cells}</tr>`;
    })
    .join('\n');

  const metaHtml = metaLines
    .map(
      (line) =>
        `<tr><td colspan="${colSpan}" style="font-size:11px;color:#475569;padding:2px 4px;">${escapeExcelHtml(
          line
        )}</td></tr>`
    )
    .join('\n');

  return `<!DOCTYPE html>
<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:x="urn:schemas-microsoft-com:office:excel" xmlns="http://www.w3.org/TR/REC-html40">
<head>
<meta charset="UTF-8" />
<title>${escapeExcelHtml(title)}</title>
</head>
<body style="font-family:Calibri,Arial,sans-serif;font-size:12px;">
<table>
  <tr><td colspan="${colSpan}" style="font-size:15px;font-weight:bold;color:#112238;padding:4px;">${escapeExcelHtml(
    title
  )}</td></tr>
  ${
    subtitle
      ? `<tr><td colspan="${colSpan}" style="font-size:12px;color:#334155;padding:2px 4px;">${escapeExcelHtml(
          subtitle
        )}</td></tr>`
      : ''
  }
  ${metaHtml}
  <tr><td colspan="${colSpan}"></td></tr>
  <thead><tr>${headerCells}</tr></thead>
  <tbody>${bodyRows}</tbody>
</table>
</body>
</html>`;
}

export function normalizeEditableTaskRole(
  rawRole: string | null | undefined,
  fallbackRole = '',
  maxLen = 80
): string {
  const cleaned = String(rawRole ?? '').trim().slice(0, maxLen);
  if (!cleaned || cleaned === '-' || cleaned === '—') {
    return fallbackRole;
  }
  return cleaned;
}

export function resolveSuggestedTaskRole(params: {
  scheduleTaskRole?: string | null;
  placementDivision?: string | null;
  lastTaskRole?: string | null;
  fallbackRole?: string;
}): {
  suggestedRole: string;
  source: 'schedule' | 'placement' | 'history' | 'default';
} {
  const sch = normalizeEditableTaskRole(params.scheduleTaskRole);
  if (sch) return { suggestedRole: sch, source: 'schedule' };
  const plc = normalizeEditableTaskRole(params.placementDivision);
  if (plc) return { suggestedRole: plc, source: 'placement' };
  const hist = normalizeEditableTaskRole(params.lastTaskRole);
  if (hist) return { suggestedRole: hist, source: 'history' };
  return {
    suggestedRole: params.fallbackRole ?? 'Front Office / Receptionist',
    source: 'default',
  };
}

export type MonthlyCalendarCategory =
  | 'hadir_tepat_waktu'
  | 'terlambat'
  | 'mendahului'
  | 'lembur'
  | 'izin'
  | 'sakit'
  | 'alpa'
  | 'tugas_luar'
  | 'libur'
  | 'kosong';

export interface MonthlyCalendarDayCell {
  date: string;
  category: MonthlyCalendarCategory;
  label: string;
  secondaryFlags: MonthlyCalendarCategory[];
  checkInTime: string | null;
  checkOutTime: string | null;
  taskRole: string | null;
  note: string | null;
}

export function deriveCheckOutStatusForRecord(
  att: AttendanceRecord,
  schedule?: PracticeSchedule | null
): CheckOutTimingStatus | null {
  if (!att.checkOutTime) return att.checkOutStatus ?? null;
  if (att.checkOutStatus) return att.checkOutStatus;
  if (att.attendanceType === 'tugas_luar' || att.attendanceStatus === 'Tugas Luar') {
    return 'Tugas Luar';
  }
  const start = schedule?.startTime ?? '07:00';
  const end = schedule?.endTime ?? '15:00';
  const res = evaluateGpsCheckOut({
    checkOutTime: att.checkOutTime,
    scheduledStartTime: start,
    scheduledEndTime: end,
    attendanceType: att.attendanceType ?? 'praktek_ditempat',
    confirmOvertime: true,
  });
  return res.checkOutStatus;
}

export function classifyMonthlyAttendanceDay(params: {
  date: string;
  attendance?: AttendanceRecord | null;
  schedule?: PracticeSchedule | null;
  leaveRequest?: LeaveOrSickRequest | null;
  referenceDate?: string;
}): MonthlyCalendarDayCell {
  const { date, attendance, schedule, leaveRequest, referenceDate } = params;

  if (attendance) {
    const effectiveStatus = getEffectiveAttendanceStatus(attendance, referenceDate);
    const outStatus = deriveCheckOutStatusForRecord(attendance, schedule);
    const secondaryFlags: MonthlyCalendarCategory[] = [];

    if (effectiveStatus === 'Alpa') {
      return {
        date,
        category: 'alpa',
        label: 'Alpa',
        secondaryFlags,
        checkInTime: null,
        checkOutTime: null,
        taskRole: attendance.taskRole,
        note:
          attendance.checkInTime && !attendance.checkOutTime
            ? 'Tidak melakukan absen pulang — otomatis dianggap Alpa'
            : null,
      };
    }

    if (
      attendance.attendanceType === 'tugas_luar' ||
      effectiveStatus === 'Tugas Luar'
    ) {
      return {
        date,
        category: 'tugas_luar',
        label: 'Tugas Luar',
        secondaryFlags,
        checkInTime: attendance.checkInTime,
        checkOutTime: attendance.checkOutTime,
        taskRole: attendance.taskRole,
        note: attendance.externalTaskDetail ?? null,
      };
    }

    if (effectiveStatus === 'Izin') {
      return {
        date,
        category: 'izin',
        label: 'Izin',
        secondaryFlags,
        checkInTime: null,
        checkOutTime: null,
        taskRole: attendance.taskRole,
        note: null,
      };
    }

    if (effectiveStatus === 'Sakit') {
      return {
        date,
        category: 'sakit',
        label: 'Sakit',
        secondaryFlags,
        checkInTime: null,
        checkOutTime: null,
        taskRole: attendance.taskRole,
        note: null,
      };
    }

    if (effectiveStatus === 'Terlambat') {
      if (outStatus === 'Pulang Mendahului') secondaryFlags.push('mendahului');
      if (outStatus === 'Lembur') secondaryFlags.push('lembur');
      return {
        date,
        category: 'terlambat',
        label: 'Terlambat',
        secondaryFlags,
        checkInTime: attendance.checkInTime,
        checkOutTime: attendance.checkOutTime,
        taskRole: attendance.taskRole,
        note: attendance.overtimeNote ?? null,
      };
    }

    if (effectiveStatus === 'Hadir') {
      if (outStatus === 'Pulang Mendahului') {
        return {
          date,
          category: 'mendahului',
          label: 'Pulang Mendahului',
          secondaryFlags,
          checkInTime: attendance.checkInTime,
          checkOutTime: attendance.checkOutTime,
          taskRole: attendance.taskRole,
          note: null,
        };
      }
      if (outStatus === 'Lembur') {
        return {
          date,
          category: 'lembur',
          label: 'Lembur',
          secondaryFlags,
          checkInTime: attendance.checkInTime,
          checkOutTime: attendance.checkOutTime,
          taskRole: attendance.taskRole,
          note: attendance.overtimeNote ?? null,
        };
      }
      return {
        date,
        category: 'hadir_tepat_waktu',
        label: 'Hadir & Pulang Tepat Waktu',
        secondaryFlags,
        checkInTime: attendance.checkInTime,
        checkOutTime: attendance.checkOutTime,
        taskRole: attendance.taskRole,
        note: null,
      };
    }
  }

  if (leaveRequest && leaveRequest.status === 'Approved') {
    const isSakit = leaveRequest.kind === 'sakit';
    return {
      date,
      category: isSakit ? 'sakit' : 'izin',
      label: isSakit ? 'Sakit' : 'Izin',
      secondaryFlags: [],
      checkInTime: null,
      checkOutTime: null,
      taskRole: null,
      note: leaveRequest.reason,
    };
  }

  if (schedule?.isHoliday) {
    return {
      date,
      category: 'libur',
      label: 'Libur / Off',
      secondaryFlags: [],
      checkInTime: null,
      checkOutTime: null,
      taskRole: null,
      note: null,
    };
  }

  return {
    date,
    category: 'kosong',
    label: schedule ? 'Belum / Tidak Ada Absen' : 'Tidak Terjadwal',
    secondaryFlags: [],
    checkInTime: null,
    checkOutTime: null,
    taskRole: schedule?.taskRole ?? null,
    note: null,
  };
}

export function hasAdminValidatedJournal(
  journal: DailyJournal,
  reviews: JournalReview[]
): boolean {
  return (
    journal.status === 'Reviewed by Admin' ||
    journal.status === 'Reviewed by Teacher' ||
    journal.status === 'Completed' ||
    reviews.some(
      (r) => r.journalId === journal.id && r.reviewerRole === 'admin_industri'
    )
  );
}

export function hasTeacherValidatedJournal(
  journal: DailyJournal,
  reviews: JournalReview[]
): boolean {
  return (
    journal.status === 'Reviewed by Teacher' ||
    journal.status === 'Completed' ||
    reviews.some((r) => r.journalId === journal.id && r.reviewerRole === 'guru')
  );
}

export interface StudentJournalCycleAndLockoutState {
  practiceDaysCount: number;
  firstAttendanceDate?: string | null;
  countedPracticeDates?: string[];
  unlockedCycles: number;
  submittedJournalCount: number;
  nextCycleTargetDays: number;
  daysUntilNextCycle: number;
  canCreateNewJournal: boolean;
  previousLocationJournalPending: boolean;
  previousLocationId: string | null;
  previousLocationName: string | null;
  previousLocationUnloggedDays: number;
  requiredJournalLocationId: string | null;
  requiredJournalLocationName: string | null;
  overdueMissingJournal: boolean;
  overdueMissingJournalDueDate: string | null;
  overdueMissingJournalDays: number;
  overdueUnvalidatedByAdmin: boolean;
  overdueUnvalidatedJournalDate: string | null;
  overdueUnvalidatedJournalDays: number;
  pendingTeacherJournalCount: number;
  exceededTeacherValidationDelay: boolean;
  rawAttendanceLocked: boolean;
  isUnlockedToday: boolean;
  journalUnlockCount: number;
  remainingUnlockChances: number;
  lastJournalUnlockBy: string | null;
  attendanceLocked: boolean;
  lockReasons: string[];
  supervisorDelayWarnings: string[];
}

export function evaluateStudentJournalAndLockoutState(params: {
  studentId: string;
  today: string;
  attendanceRecords: AttendanceRecord[];
  dailyJournals: DailyJournal[];
  journalReviews: JournalReview[];
  leaveRequests?: LeaveOrSickRequest[];
  practiceSchedules?: Array<Pick<PracticeSchedule, 'studentId' | 'date' | 'isHoliday' | 'placementId'>>;
  placements?: Array<Pick<StudentPlacement, 'id' | 'locationId'>>;
  student?: Pick<
    Student,
    'journalUnlockCount' | 'journalLockBypassDate' | 'lastJournalUnlockBy'
  > | null;
  currentLocationId?: string | null;
  practiceLocations?: Array<Pick<PracticeLocation, 'id' | 'name'>>;
}): StudentJournalCycleAndLockoutState {
  const {
    studentId,
    today,
    attendanceRecords,
    dailyJournals,
    journalReviews,
    leaveRequests = [],
    practiceSchedules = [],
    placements = [],
    student,
    currentLocationId = null,
    practiceLocations = [],
  } = params;

  const locNameMap = new Map<string, string>();
  for (const loc of practiceLocations) {
    locNameMap.set(loc.id, loc.name);
  }

  const placementLocMap = new Map<string, string>();
  for (const plc of placements) {
    placementLocMap.set(plc.id, plc.locationId);
  }

  // Track explicitly scheduled holidays (jadwal libur / Off Duty) so they are EXCLUDED from 5-day count
  const globalHolidayDates = new Set<string>();
  const holidayDatesByLoc = new Map<string, Set<string>>();
  for (const sch of practiceSchedules) {
    if (sch.studentId !== studentId || !sch.isHoliday || !sch.date) continue;
    const locId = placementLocMap.get(sch.placementId) ?? currentLocationId ?? '__unknown__';
    globalHolidayDates.add(sch.date);
    let set = holidayDatesByLoc.get(locId);
    if (!set) {
      set = new Set<string>();
      holidayDatesByLoc.set(locId, set);
    }
    set.add(sch.date);
  }

  const isHolidayDateForLoc = (locId: string | null | undefined, date: string): boolean => {
    if (locId && holidayDatesByLoc.has(locId)) {
      return holidayDatesByLoc.get(locId)!.has(date);
    }
    return globalHolidayDates.has(date);
  };

  // Track recorded dates per location (Hadir, Terlambat, Tugas Luar, Izin, Sakit, Alpa, or unclosed check-in)
  const recordedByLoc = new Map<string, Set<string>>();
  const allRecordedDates = new Set<string>();
  const addRecordedDate = (locId: string | null | undefined, date: string) => {
    if (!date) return;
    allRecordedDates.add(date);
    const key = locId || currentLocationId || '__unknown__';
    let set = recordedByLoc.get(key);
    if (!set) {
      set = new Set<string>();
      recordedByLoc.set(key, set);
    }
    set.add(date);
  };

  for (const a of attendanceRecords) {
    if (a.studentId !== studentId || !a.date) continue;
    // Any attendance record counts to start/continue the 5-day cycle (Hadir, Terlambat, Tugas Luar, Izin, Sakit, Alpa)
    addRecordedDate(a.locationId, a.date);
  }
  for (const req of leaveRequests) {
    if (req.studentId !== studentId) continue;
    if (req.status !== 'Rejected' && req.status !== 'Draft' && req.targetDate) {
      if (!allRecordedDates.has(req.targetDate)) {
        addRecordedDate(currentLocationId, req.targetDate);
      }
    }
  }

  // Helper: expand consecutive calendar days from startDate through endDate inclusive,
  // excluding explicit holiday schedules (jadwal libur / Off Duty).
  const expandNonHolidayPracticeDays = (
    locId: string | null | undefined,
    startDate: string,
    endDate: string
  ): string[] => {
    if (!startDate || !endDate || startDate > endDate) return [];
    const result: string[] = [];
    let cursor = startDate;
    let safety = 0;
    while (cursor <= endDate && safety < 730) {
      if (!isHolidayDateForLoc(locId, cursor)) {
        result.push(cursor);
      }
      cursor = addDaysIso(cursor, 1);
      safety += 1;
    }
    return result;
  };

  // Build counted non-holiday practice dates per location
  const qualifyingByLoc = new Map<string, string[]>();
  for (const [locId, dateSet] of recordedByLoc.entries()) {
    const sorted = Array.from(dateSet).sort((a, b) => a.localeCompare(b));
    if (sorted.length === 0) continue;
    const firstDate = sorted[0];
    const lastRecorded = sorted[sorted.length - 1];
    // For the active/current location, count forward from first attendance through today (excluding holidays).
    // For previous locations, cap at the last recorded date at that location so post-transfer days don't inflate it.
    const isActiveLoc = !currentLocationId || locId === currentLocationId;
    const endDate = isActiveLoc
      ? today >= firstDate
        ? today
        : lastRecorded
      : lastRecorded;
    const effectiveEnd = endDate > lastRecorded && isActiveLoc ? endDate : lastRecorded;
    const counted = expandNonHolidayPracticeDays(
      locId === '__unknown__' ? null : locId,
      firstDate,
      effectiveEnd
    );
    qualifyingByLoc.set(locId, counted);
  }

  const studentJournals = dailyJournals
    .filter((j) => j.studentId === studentId)
    .sort((a, b) => a.date.localeCompare(b.date));
  const nonDraftJournals = studentJournals.filter((j) => j.status !== 'Draft');

  // Check whether any previous location still has practice days without a closing journal
  let previousLocationJournalPending = false;
  let previousLocationId: string | null = null;
  let previousLocationName: string | null = null;
  let previousLocationUnloggedDays = 0;

  if (currentLocationId) {
    const prevEntries = Array.from(qualifyingByLoc.entries())
      .filter(([locId, dates]) => locId !== currentLocationId && locId !== '__unknown__' && dates.length > 0)
      .sort((a, b) => {
        const aMax = a[1][a[1].length - 1] ?? '';
        const bMax = b[1][b[1].length - 1] ?? '';
        return bMax.localeCompare(aMax);
      });

    for (const [prevLocId, countedDates] of prevEntries) {
      const prevJournalCount = nonDraftJournals.filter((j) => j.locationId === prevLocId).length;
      const unloggedDays = countedDates.length - prevJournalCount * 5;
      if (unloggedDays > 0) {
        previousLocationJournalPending = true;
        previousLocationId = prevLocId;
        previousLocationName = locNameMap.get(prevLocId) ?? prevLocId;
        previousLocationUnloggedDays = unloggedDays;
        break;
      }
    }
  }

  const activePracticeDates = currentLocationId
    ? qualifyingByLoc.get(currentLocationId) ?? []
    : (() => {
        const sortedAll = Array.from(allRecordedDates).sort((a, b) => a.localeCompare(b));
        if (sortedAll.length === 0) return [];
        const firstDate = sortedAll[0];
        const lastDate = sortedAll[sortedAll.length - 1];
        const endDate = today >= firstDate ? today : lastDate;
        return expandNonHolidayPracticeDays(null, firstDate, endDate);
      })();

  const activeNonDraftJournals = currentLocationId
    ? nonDraftJournals.filter((j) => j.locationId === currentLocationId)
    : nonDraftJournals;

  const firstAttendanceDate = activePracticeDates[0] ?? null;
  const practiceDaysCount = activePracticeDates.length;
  const submittedJournalCount = activeNonDraftJournals.length;

  // Prosedur jurnal: 5 hari praktik dihitung sejak absensi pertama kali
  // (termasuk hadir, terlambat, tugas luar, izin, sakit, maupun alpa),
  // dikecualikan jadwal libur (Off Duty). Otomatis lanjut siklus berikutnya.
  const unlockedCycles = Math.floor(practiceDaysCount / 5);
  const canCreateNewJournal =
    previousLocationJournalPending || unlockedCycles > submittedJournalCount;
  const nextCycleTargetDays = (submittedJournalCount + 1) * 5;
  const daysUntilNextCycle = previousLocationJournalPending
    ? 0
    : Math.max(0, nextCycleTargetDays - practiceDaysCount);

  const requiredJournalLocationId = previousLocationJournalPending
    ? previousLocationId
    : currentLocationId;
  const requiredJournalLocationName = requiredJournalLocationId
    ? locNameMap.get(requiredJournalLocationId) ?? requiredJournalLocationId
    : null;

  let overdueMissingJournal = false;
  let overdueMissingJournalDueDate: string | null = null;
  let overdueMissingJournalDays = 0;

  for (let cycle = 1; cycle <= unlockedCycles; cycle += 1) {
    if (!activeNonDraftJournals[cycle - 1]) {
      const milestoneIdx = cycle * 5 - 1;
      const milestoneDate = activePracticeDates[milestoneIdx];
      if (!milestoneDate) continue;
      const elapsed = daysBetweenIsoDates(milestoneDate, today);
      if (elapsed > 3) {
        overdueMissingJournal = true;
        overdueMissingJournalDueDate = milestoneDate;
        overdueMissingJournalDays = elapsed;
        break;
      }
    }
  }

  let overdueUnvalidatedByAdmin = false;
  let overdueUnvalidatedJournalDate: string | null = null;
  let overdueUnvalidatedJournalDays = 0;

  for (const jrn of nonDraftJournals) {
    if (!hasAdminValidatedJournal(jrn, journalReviews)) {
      const waitingDays = daysBetweenIsoDates(jrn.date, today);
      if (waitingDays > 3) {
        overdueUnvalidatedByAdmin = true;
        overdueUnvalidatedJournalDate = jrn.date;
        overdueUnvalidatedJournalDays = waitingDays;
        break;
      }
    }
  }

  const pendingTeacherJournalCount = studentJournals.filter(
    (j) =>
      hasAdminValidatedJournal(j, journalReviews) &&
      !hasTeacherValidatedJournal(j, journalReviews) &&
      j.status !== 'Revision Required'
  ).length;

  const exceededTeacherValidationDelay = pendingTeacherJournalCount > 3;

  const lockReasons: string[] = [];
  const supervisorDelayWarnings: string[] = [];
  if (previousLocationJournalPending && previousLocationName) {
    lockReasons.push(
      `Anda telah pindah tempat praktik dari ${previousLocationName}, namun masih terdapat ${previousLocationUnloggedDays} hari praktik yang belum dilaporkan dalam jurnal. Wajib mengisi jurnal di ${previousLocationName} terlebih dahulu sebelum bisa absen di tempat praktik baru.`
    );
  }
  if (overdueMissingJournal && overdueMissingJournalDueDate) {
    lockReasons.push(
      `Jurnal periode 5 hari praktik (jatuh tempo ${overdueMissingJournalDueDate}) belum dibuat dan telah melewati batas 3 hari (${overdueMissingJournalDays} hari).`
    );
  }
  // Keterlambatan validasi pembimbing menjadi peringatan (tidak mengunci absen siswa yang sudah mengirim jurnal).
  if (overdueUnvalidatedByAdmin && overdueUnvalidatedJournalDate) {
    supervisorDelayWarnings.push(
      `Jurnal periode ${overdueUnvalidatedJournalDate} belum divalidasi Admin Tempat Praktik lebih dari 3 hari (${overdueUnvalidatedJournalDays} hari).`
    );
  }
  if (exceededTeacherValidationDelay) {
    supervisorDelayWarnings.push(
      `Validasi Guru Pembimbing tertunda pada ${pendingTeacherJournalCount} jurnal (melebihi batas maksimal 3 kali jurnal).`
    );
  }

  const rawAttendanceLocked = previousLocationJournalPending || overdueMissingJournal;
  const journalUnlockCount = Math.max(
    0,
    Math.round(Number(student?.journalUnlockCount ?? 0))
  );
  const remainingUnlockChances = Math.max(0, MAX_JOURNAL_UNLOCK_COUNT - journalUnlockCount);
  const isUnlockedToday = Boolean(
    student?.journalLockBypassDate &&
      student.journalLockBypassDate >= today &&
      journalUnlockCount > 0
  );
  const attendanceLocked = rawAttendanceLocked && !isUnlockedToday;

  return {
    practiceDaysCount,
    firstAttendanceDate,
    countedPracticeDates: activePracticeDates,
    unlockedCycles,
    submittedJournalCount,
    nextCycleTargetDays,
    daysUntilNextCycle,
    canCreateNewJournal,
    previousLocationJournalPending,
    previousLocationId,
    previousLocationName,
    previousLocationUnloggedDays,
    requiredJournalLocationId,
    requiredJournalLocationName,
    overdueMissingJournal,
    overdueMissingJournalDueDate,
    overdueMissingJournalDays,
    overdueUnvalidatedByAdmin,
    overdueUnvalidatedJournalDate,
    overdueUnvalidatedJournalDays,
    pendingTeacherJournalCount,
    exceededTeacherValidationDelay,
    rawAttendanceLocked,
    isUnlockedToday,
    journalUnlockCount,
    remainingUnlockChances,
    lastJournalUnlockBy: student?.lastJournalUnlockBy ?? null,
    attendanceLocked,
    lockReasons,
    supervisorDelayWarnings,
  };
}

export interface JournalPeriodAttendanceRow {
  date: string;
  isHoliday: boolean;
  shiftName: string | null;
  attendance: AttendanceRecord | null;
  validation: AttendanceValidation | null;
  effectiveStatus: string;
  canAdminValidate: boolean;
  canTeacherValidate: boolean;
  validationLabel: string;
}

export function buildJournalPeriodAttendanceRows(params: {
  journal: Pick<DailyJournal, 'studentId' | 'locationId' | 'date' | 'periodStartDate' | 'periodEndDate'>;
  today: string;
  attendanceRecords: AttendanceRecord[];
  attendanceValidations: AttendanceValidation[];
  practiceSchedules?: PracticeSchedule[];
  leaveRequests?: LeaveOrSickRequest[];
}): JournalPeriodAttendanceRow[] {
  const {
    journal,
    today,
    attendanceRecords,
    attendanceValidations,
    practiceSchedules = [],
    leaveRequests = [],
  } = params;

  const startDate = journal.periodStartDate || journal.date;
  const rawEnd = journal.periodEndDate || addDaysIso(startDate, 4);
  const endDate = rawEnd >= startDate ? rawEnd : startDate;

  const valByAttId = new Map<string, AttendanceValidation>();
  for (const v of attendanceValidations) {
    valByAttId.set(v.attendanceId, v);
  }

  const attByDate = new Map<string, AttendanceRecord>();
  for (const a of attendanceRecords) {
    if (a.studentId !== journal.studentId) continue;
    if (a.date >= startDate && a.date <= endDate) {
      attByDate.set(a.date, a);
    }
  }

  const schByDate = new Map<string, PracticeSchedule>();
  for (const s of practiceSchedules) {
    if (s.studentId !== journal.studentId) continue;
    if (s.date >= startDate && s.date <= endDate) {
      schByDate.set(s.date, s);
    }
  }

  const leaveByDate = new Map<string, LeaveOrSickRequest>();
  for (const l of leaveRequests) {
    if (l.studentId !== journal.studentId) continue;
    if (l.status === 'Rejected' || l.status === 'Draft') continue;
    if (l.targetDate >= startDate && l.targetDate <= endDate) {
      leaveByDate.set(l.targetDate, l);
    }
  }

  const rows: JournalPeriodAttendanceRow[] = [];
  let cursor = startDate;
  let safety = 0;
  while (cursor <= endDate && safety < 14) {
    const sch = schByDate.get(cursor);
    const att = attByDate.get(cursor) ?? null;
    const val = att ? valByAttId.get(att.id) ?? null : null;
    const leave = leaveByDate.get(cursor) ?? null;
    const isHoliday = Boolean(sch?.isHoliday && !att);

    let effectiveStatus = 'Belum Absen';
    if (att) {
      effectiveStatus = getEffectiveAttendanceStatus(att, today);
    } else if (isHoliday) {
      effectiveStatus = 'Libur';
    } else if (leave) {
      effectiveStatus = leave.kind;
    } else if (cursor < today) {
      effectiveStatus = 'Alpa';
    } else if (cursor === today) {
      effectiveStatus = 'Belum Absen';
    } else {
      effectiveStatus = 'Terjadwal';
    }

    const canAdminValidate = Boolean(att && att.validationStatus !== 'Valid');
    const canTeacherValidate = Boolean(val && val.teacherVerdict !== 'Valid');

    let validationLabel = 'Belum ada catatan';
    if (isHoliday) {
      validationLabel = 'Jadwal libur';
    } else if (!att) {
      validationLabel = effectiveStatus === 'Alpa' ? 'Tanpa absen' : effectiveStatus;
    } else if (val && val.teacherVerdict === 'Valid') {
      validationLabel = 'Tervalidasi Ganda';
    } else if (val && val.teacherVerdict === 'Ditolak') {
      validationLabel = 'Ditolak Guru';
    } else if (val && val.teacherVerdict === 'Perlu Pembinaan') {
      validationLabel = 'Perlu Pembinaan';
    } else if (val || att.validationStatus === 'Valid') {
      validationLabel = 'Tervalidasi Admin · Siap Guru';
    } else if (att.validationStatus === 'Ditolak') {
      validationLabel = 'Ditolak Admin';
    } else {
      validationLabel = 'Menunggu Admin';
    }

    rows.push({
      date: cursor,
      isHoliday,
      shiftName: sch?.shiftName ?? att?.shiftName ?? null,
      attendance: att,
      validation: val,
      effectiveStatus,
      canAdminValidate,
      canTeacherValidate,
      validationLabel,
    });

    cursor = addDaysIso(cursor, 1);
    safety += 1;
  }

  return rows;
}

export interface NamedSupervisorReminder {
  actionLabel: string;
  studentName: string;
  adminName: string;
  teacherName: string;
  message: string;
}

export function buildNamedSupervisorReminder(params: {
  actionLabel: string;
  studentName?: string | null;
  adminName?: string | null;
  teacherName?: string | null;
}): NamedSupervisorReminder {
  const adminName = (params.adminName ?? '').trim() || 'Admin Tempat Praktik';
  const teacherName = (params.teacherName ?? '').trim() || 'Guru Pembimbing';
  const studentName = (params.studentName ?? '').trim() || 'Siswa';
  const message = `Peringatan: Setelah ${params.actionLabel}, segera hubungi Admin Tempat Praktik (${adminName}) dan Guru Pembimbing (${teacherName}) untuk konfirmasi dan validasi.`;
  return {
    actionLabel: params.actionLabel,
    studentName,
    adminName,
    teacherName,
    message,
  };
}

export type MatrixShiftCode = '1' | '2' | '3' | '4';

export interface MatrixShiftCodeSpec {
  code: MatrixShiftCode;
  category: 'pagi' | 'middle' | 'sore' | 'libur';
  label: string;
  defaultName: string;
  defaultStart: string;
  defaultEnd: string;
}

export const MATRIX_SHIFT_CODES: readonly MatrixShiftCodeSpec[] = [
  {
    code: '1',
    category: 'pagi',
    label: 'Pagi',
    defaultName: 'Shift 1 (Pagi)',
    defaultStart: '07:00',
    defaultEnd: '15:00',
  },
  {
    code: '2',
    category: 'middle',
    label: 'Middle',
    defaultName: 'Middle Shift',
    defaultStart: '11:00',
    defaultEnd: '19:00',
  },
  {
    code: '3',
    category: 'sore',
    label: 'Siang',
    defaultName: 'Shift 2 (Siang)',
    defaultStart: '14:00',
    defaultEnd: '22:00',
  },
  {
    code: '4',
    category: 'libur',
    label: 'Libur',
    defaultName: 'Libur',
    defaultStart: '00:00',
    defaultEnd: '00:00',
  },
] as const;

export function normalizeMatrixShiftCode(raw: string | number | null | undefined): MatrixShiftCode | null {
  if (raw === null || raw === undefined) return null;
  const cleaned = String(raw).trim().toLowerCase().replace(/^'+/, '');
  if (!cleaned) return null;
  const numericMatch = cleaned.match(/^([1-4])(?:\.0+)?$/);
  if (numericMatch) return numericMatch[1] as MatrixShiftCode;
  if (/^(p|pagi|morning|shift\s*1|sh\s*1)$/.test(cleaned)) return '1';
  if (/^(m|mid|middle|middle\s*shift)$/.test(cleaned)) return '2';
  if (/^(s|siang|sore|afternoon|shift\s*2|sh\s*2)$/.test(cleaned)) return '3';
  if (/^(l|libur|off|off\s*duty|cuti)$/.test(cleaned)) return '4';
  return null;
}

export function resolveShiftCodeFromSchedule(params: {
  shiftName: string;
  startTime?: string;
  isHoliday?: boolean;
}): MatrixShiftCode | '' {
  const cls = classifyShiftCategory(params);
  if (cls.category === 'libur') return '4';
  if (cls.category === 'pagi') return '1';
  if (cls.category === 'middle') return '2';
  if (cls.category === 'sore') return '3';
  return '';
}

export function resolveLocationShiftByCode(
  code: MatrixShiftCode,
  locationShifts: LocationShift[]
): {
  code: MatrixShiftCode;
  label: string;
  shiftName: string;
  startTime: string;
  endTime: string;
  isHoliday: boolean;
  configured: boolean;
} {
  const spec = MATRIX_SHIFT_CODES.find((s) => s.code === code) ?? MATRIX_SHIFT_CODES[0];
  if (code === '4') {
    return {
      code: '4',
      label: spec.label,
      shiftName: 'Libur',
      startTime: '00:00',
      endTime: '00:00',
      isHoliday: true,
      configured: true,
    };
  }
  const matched = locationShifts.find((sh) => {
    const cls = classifyShiftCategory({ shiftName: sh.shiftName, startTime: sh.startTime });
    return cls.category === spec.category;
  });
  if (matched) {
    return {
      code,
      label: spec.label,
      shiftName: matched.shiftName,
      startTime: matched.startTime,
      endTime: matched.endTime,
      isHoliday: false,
      configured: true,
    };
  }
  return {
    code,
    label: spec.label,
    shiftName: spec.defaultName,
    startTime: spec.defaultStart,
    endTime: spec.defaultEnd,
    isHoliday: false,
    configured: false,
  };
}

function extractDayNumberFromHeaderCell(raw: string): number | null {
  const cleaned = String(raw ?? '').trim().replace(/^'+/, '');
  if (!cleaned) return null;
  const direct = cleaned.match(/^(?:tgl\.?\s*|tanggal\s*)?(0?[1-9]|[12]\d|3[01])(?:\.0+)?$/i);
  if (direct) return Number(direct[1]);
  // Date-formatted header like "01/12/2026", "2026-12-01", "1-Dec"
  const isoMatch = cleaned.match(/^\d{4}[-/]\d{1,2}[-/](0?[1-9]|[12]\d|3[01])$/);
  if (isoMatch) return Number(isoMatch[1]);
  const dmyMatch = cleaned.match(/^(0?[1-9]|[12]\d|3[01])[-/](?:[a-z]{3,}|\d{1,2})(?:[-/]\d{2,4})?$/i);
  if (dmyMatch) return Number(dmyMatch[1]);
  return null;
}

export function findMatrixHeaderRowIndex(rows: string[][]): number {
  if (!rows || rows.length === 0) return -1;
  const limit = Math.min(rows.length, 6);
  for (let i = 0; i < limit; i++) {
    const header = (rows[i] ?? []).map((h) => String(h ?? '').trim());
    const lower = header.map((h) => h.toLowerCase());
    const hasStudentCol = lower.some(
      (h) => h.includes('nama') || h === 'nis' || h.startsWith('nis ') || h.includes('no induk')
    );
    const dayCount = header.reduce(
      (acc, cell) => (extractDayNumberFromHeaderCell(cell) !== null ? acc + 1 : acc),
      0
    );
    if (hasStudentCol && dayCount >= 7) return i;
  }
  return -1;
}

export function isMatrixScheduleRows(rows: string[][]): boolean {
  return findMatrixHeaderRowIndex(rows) >= 0;
}

function normalizeIdentifier(raw: string): string {
  return String(raw ?? '')
    .trim()
    .replace(/^'+/, '')
    .replace(/\.0+$/, '')
    .toLowerCase();
}

function normalizePersonName(raw: string): string {
  return String(raw ?? '')
    .trim()
    .replace(/^'+/, '')
    .replace(/\s+/g, ' ')
    .toLowerCase();
}

const INDONESIAN_MONTH_NAMES = [
  'Januari',
  'Februari',
  'Maret',
  'April',
  'Mei',
  'Juni',
  'Juli',
  'Agustus',
  'September',
  'Oktober',
  'November',
  'Desember',
] as const;

const MONTH_NAME_TO_NUM: Record<string, number> = {
  januari: 1,
  jan: 1,
  january: 1,
  februari: 2,
  feb: 2,
  february: 2,
  maret: 3,
  mar: 3,
  march: 3,
  april: 4,
  apr: 4,
  mei: 5,
  may: 5,
  juni: 6,
  jun: 6,
  june: 6,
  juli: 7,
  jul: 7,
  july: 7,
  agustus: 8,
  agt: 8,
  agu: 8,
  aug: 8,
  august: 8,
  september: 9,
  sep: 9,
  sept: 9,
  oktober: 10,
  okt: 10,
  oct: 10,
  october: 10,
  november: 11,
  nov: 11,
  desember: 12,
  des: 12,
  dec: 12,
  december: 12,
};

export function formatYearMonthLabelId(yearMonth: string): string {
  const m = String(yearMonth ?? '').trim().match(/^(\d{4})-(\d{2})$/);
  if (!m) return String(yearMonth ?? '');
  const year = Number(m[1]);
  const monthIdx = Number(m[2]) - 1;
  if (monthIdx < 0 || monthIdx > 11) return yearMonth;
  return `${INDONESIAN_MONTH_NAMES[monthIdx]} ${year}`;
}

export function shiftYearMonth(yearMonth: string, offsetMonths: number): string {
  const m = String(yearMonth ?? '').trim().match(/^(\d{4})-(\d{2})$/);
  if (!m) return yearMonth;
  const year = Number(m[1]);
  const month = Number(m[2]) - 1;
  const d = new Date(Date.UTC(year, month + offsetMonths, 1));
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`;
}

function normalizeYearMonthValue(raw: string): string | null {
  const cleaned = String(raw ?? '').trim().replace(/^'+/, '');
  if (!cleaned) return null;
  const iso = cleaned.match(/(\d{4})[-/](\d{1,2})\b/);
  if (iso) {
    const y = Number(iso[1]);
    const mo = Number(iso[2]);
    if (y >= 2000 && y <= 2100 && mo >= 1 && mo <= 12) {
      return `${y}-${String(mo).padStart(2, '0')}`;
    }
  }
  const named = cleaned
    .toLowerCase()
    .match(
      /\b(januari|january|jan|februari|february|feb|maret|march|mar|april|apr|mei|may|juni|june|jun|juli|july|jul|agustus|august|agt|agu|aug|september|sept|sep|oktober|october|okt|oct|november|nov|desember|december|des|dec)\b[\s\-/]*(20\d{2})\b/
    );
  if (named) {
    const mo = MONTH_NAME_TO_NUM[named[1]];
    const y = Number(named[2]);
    if (mo && y >= 2000 && y <= 2100) {
      return `${y}-${String(mo).padStart(2, '0')}`;
    }
  }
  return null;
}

export function detectYearMonthFromMatrixRows(rows: string[][]): string | null {
  if (!rows || rows.length === 0) return null;
  const headerRowIdx = findMatrixHeaderRowIndex(rows);
  if (headerRowIdx >= 0) {
    const header = (rows[headerRowIdx] ?? []).map((h) => String(h ?? '').trim().toLowerCase());
    const idxMonth = header.findIndex(
      (h) => h.includes('bulan') || h.includes('periode') || h === 'month' || h === 'yyyy-mm'
    );
    if (idxMonth >= 0) {
      for (let r = headerRowIdx + 1; r < rows.length; r++) {
        const val = normalizeYearMonthValue(rows[r]?.[idxMonth] ?? '');
        if (val) return val;
      }
    }
    // Check title/metadata rows above header
    for (let r = 0; r < headerRowIdx; r++) {
      for (const cell of rows[r] ?? []) {
        const val = normalizeYearMonthValue(cell);
        if (val) return val;
      }
    }
  } else {
    for (let r = 0; r < Math.min(rows.length, 4); r++) {
      for (const cell of rows[r] ?? []) {
        const val = normalizeYearMonthValue(cell);
        if (val) return val;
      }
    }
  }
  return null;
}

export function parseMatrixMonthlyScheduleRows(params: {
  rows: string[][];
  yearMonth: string;
  students: Student[];
  placements: StudentPlacement[];
  locationShifts: LocationShift[];
  allowedStudentIds?: Set<string>;
}): MonthlyScheduleParseResult {
  const { rows, yearMonth, students, placements, locationShifts, allowedStudentIds } = params;
  if (!rows || rows.length < 2) {
    return { validRows: [], errors: ['File matriks jadwal kosong atau belum memiliki baris siswa.'] };
  }
  if (!/^\d{4}-\d{2}$/.test(yearMonth)) {
    return { validRows: [], errors: [`Format bulan "${yearMonth}" tidak valid (gunakan YYYY-MM).`] };
  }

  const headerRowIdx = findMatrixHeaderRowIndex(rows);
  if (headerRowIdx < 0) {
    return {
      validRows: [],
      errors: [
        'Header matriks tidak ditemukan. Pastikan terdapat kolom "NIS" / "Nama Siswa" dan kolom tanggal 1 sampai akhir bulan.',
      ],
    };
  }

  const header = rows[headerRowIdx].map((h) => String(h ?? '').trim());
  const headerLower = header.map((h) => h.toLowerCase());
  const idxNis = headerLower.findIndex((h) => h === 'nis' || h.includes('nis') || h.includes('no induk'));
  const idxName = headerLower.findIndex((h) => h.includes('nama'));
  const idxMonth = headerLower.findIndex(
    (h) => h.includes('bulan') || h.includes('periode') || h === 'month' || h === 'yyyy-mm'
  );

  const dayColumnIndices: Array<{ colIdx: number; day: number }> = [];
  for (let c = 0; c < header.length; c++) {
    const day = extractDayNumberFromHeaderCell(header[c]);
    if (day === null) continue;
    if (day >= 1 && day <= 31) {
      dayColumnIndices.push({ colIdx: c, day });
    }
  }

  if (idxNis < 0 && idxName < 0) {
    return {
      validRows: [],
      errors: ['Header matriks wajib memiliki kolom "NIS" atau "Nama Siswa".'],
    };
  }
  if (dayColumnIndices.length === 0) {
    return {
      validRows: [],
      errors: [`Header matriks tidak memiliki kolom tanggal 1 sampai akhir bulan (${yearMonth}).`],
    };
  }

  const dedupedRows = new Map<string, ParsedMonthlyScheduleRow>();
  const errors: string[] = [];

  for (let r = headerRowIdx + 1; r < rows.length; r++) {
    const row = rows[r];
    if (!row || !row.some((c) => String(c ?? '').trim() !== '')) continue;

    const nisVal = idxNis >= 0 ? normalizeIdentifier(row[idxNis] ?? '') : '';
    const nameVal = idxName >= 0 ? normalizePersonName(row[idxName] ?? '') : '';
    if (!nisVal && !nameVal) continue;
    // Skip accidental legend/footer lines
    if (
      nameVal === '---' ||
      nisVal === '---' ||
      /^kode\s+[1-4]$/i.test(nisVal) ||
      /^(keterangan|catatan|note|panduan|petunjuk)\b/i.test(nisVal) ||
      /^(keterangan|catatan|note|panduan|petunjuk)\b/i.test(nameVal)
    ) {
      continue;
    }

    const rawRowMonth = idxMonth >= 0 ? String(row[idxMonth] ?? '').trim() : '';
    const rowYearMonth = rawRowMonth ? normalizeYearMonthValue(rawRowMonth) : yearMonth;
    if (!rowYearMonth) {
      errors.push(
        `Baris ${r + 1}: format bulan "${rawRowMonth}" tidak valid. Gunakan format YYYY-MM (contoh: 2027-01).`
      );
      continue;
    }
    const [rowYearNum, rowMonthNum] = rowYearMonth.split('-').map(Number);
    const rowDaysInMonth = new Date(rowYearNum, rowMonthNum, 0).getDate();

    const student = students.find(
      (s) =>
        (nisVal && normalizeIdentifier(s.nis) === nisVal) ||
        (nameVal && normalizePersonName(s.name) === nameVal)
    );
    if (!student) {
      errors.push(`Baris ${r + 1}: siswa "${row[idxName] || row[idxNis]}" tidak ditemukan.`);
      continue;
    }

    if (allowedStudentIds && !allowedStudentIds.has(student.id)) {
      errors.push(`Baris ${r + 1}: siswa "${student.name}" berada di luar cakupan lokasi/bimbingan Anda.`);
      continue;
    }

    const placement =
      placements.find((p) => p.studentId === student.id && p.status === 'Aktif') ??
      placements.find((p) => p.studentId === student.id && p.status === 'Menunggu Validasi Admin');
    if (!placement) {
      errors.push(`Baris ${r + 1}: siswa "${student.name}" belum memiliki penempatan aktif/terdaftar.`);
      continue;
    }

    const locShifts = locationShifts.filter((ls) => ls.locationId === placement.locationId);
    const taskRole = placement.assignedDivision?.trim() || 'Operasional Hospitality';

    for (const { colIdx, day } of dayColumnIndices) {
      const rawCell = String(row[colIdx] ?? '').trim();
      if (!rawCell) continue;
      if (day > rowDaysInMonth) continue;
      const code = normalizeMatrixShiftCode(rawCell);
      if (!code) {
        errors.push(
          `Baris ${r + 1} (${student.name}, tgl ${day}): kode shift "${rawCell}" tidak valid. Gunakan 1 (Pagi), 2 (Middle), 3 (Siang), atau 4 (Libur).`
        );
        continue;
      }
      const resolved = resolveLocationShiftByCode(code, locShifts);
      const dateStr = `${rowYearMonth}-${String(day).padStart(2, '0')}`;
      dedupedRows.set(`${student.id}::${dateStr}`, {
        studentId: student.id,
        placementId: placement.id,
        studentName: student.name,
        date: dateStr,
        shiftName: resolved.shiftName,
        startTime: resolved.startTime,
        endTime: resolved.endTime,
        taskRole: resolved.isHoliday ? 'Off Duty' : taskRole,
        isHoliday: resolved.isHoliday,
      });
    }
  }

  return { validRows: Array.from(dedupedRows.values()), errors };
}

export function resolveLocationAdminNames(params: {
  locationId?: string | null;
  practiceAdminId?: string | null;
  practiceAdmins: PracticeAdmin[];
}): string {
  if (params.practiceAdminId) {
    const exact = params.practiceAdmins.find((a) => a.id === params.practiceAdminId);
    if (exact?.name?.trim()) return exact.name.trim();
  }
  if (params.locationId) {
    const names = params.practiceAdmins
      .filter((a) => a.locationId === params.locationId && a.name?.trim())
      .map((a) => a.name.trim());
    if (names.length > 0) return Array.from(new Set(names)).join(', ');
  }
  return 'Admin Tempat Praktik';
}

export function formatPendingAdminConfirmationText(params: {
  locationId?: string | null;
  practiceAdminId?: string | null;
  practiceAdmins: PracticeAdmin[];
  prefix?: string;
}): string {
  const adminNames = resolveLocationAdminNames(params);
  const prefix = params.prefix ?? 'Menunggu konfirmasi Admin';
  if (adminNames === 'Admin Tempat Praktik') {
    return `${prefix} Tempat Praktik`;
  }
  return `${prefix}: ${adminNames}`;
}

export function buildTeacherVisitObservationRoster(params: {
  locationId: string;
  students: Student[];
  placements: StudentPlacement[];
  attendanceRecords: AttendanceRecord[];
}): TeacherVisitObservation[] {
  const activePlcs = params.placements.filter(
    (p) => p.locationId === params.locationId && p.status === 'Aktif'
  );
  const stuMap = new Map(params.students.map((s) => [s.id, s]));
  const roster: TeacherVisitObservation[] = [];

  for (const plc of activePlcs) {
    const stu = stuMap.get(plc.studentId);
    if (!stu) continue;
    const latestAtt = params.attendanceRecords
      .filter((a) => a.studentId === stu.id && a.locationId === params.locationId)
      .sort(
        (a, b) =>
          b.date.localeCompare(a.date) ||
          (b.checkInTime ?? '').localeCompare(a.checkInTime ?? '')
      )[0];

    roster.push({
      studentId: stu.id,
      studentName: stu.name,
      nis: stu.nis,
      className: stu.className,
      lastAttendancePosition:
        latestAtt?.taskRole || plc.assignedDivision || 'Belum ada posisi bertugas',
      lastAttendanceDate: latestAtt?.date ?? null,
      lastAttendanceTime: latestAtt?.checkInTime ?? null,
      disciplineScore: 4,
      workAttitudeEthicsScore: 4,
      initiativeLearningScore: 4,
      competencyPerformanceScore: 4,
      note: '',
    });
  }

  return roster.sort((a, b) => a.studentName.localeCompare(b.studentName));
}

export function validateVisitAttachmentDataUrl(rawUrl: string | null | undefined): {
  valid: boolean;
  normalized: string | null;
  error?: string;
} {
  if (rawUrl === null || rawUrl === undefined) {
    return { valid: true, normalized: null };
  }
  const trimmed = String(rawUrl).trim();
  if (!trimmed) return { valid: true, normalized: null };

  if (/^data:/i.test(trimmed)) {
    const allowedPrefix =
      /^data:(image\/(png|jpeg|jpg|webp)|application\/pdf);base64,[A-Za-z0-9+/=]+$/i;
    if (!allowedPrefix.test(trimmed)) {
      return {
        valid: false,
        normalized: null,
        error:
          'Format dokumen/foto kunjungan harus JPG, PNG, WEBP, atau PDF.',
      };
    }
    if (trimmed.length > 3_600_000) {
      return {
        valid: false,
        normalized: null,
        error: 'Ukuran file lampiran kunjungan maksimal sekitar 2,5 MB.',
      };
    }
    return { valid: true, normalized: trimmed };
  }

  return sanitizeExternalHttpUrl(trimmed);
}

export function addDaysIso(baseIso: string, offsetDays: number): string {
  const date = new Date(`${baseIso}T12:00:00Z`);
  if (Number.isNaN(date.getTime())) return baseIso;
  date.setUTCDate(date.getUTCDate() + offsetDays);
  return date.toISOString().slice(0, 10);
}

/**
 * Indexes edit/change audit entries (beforeData -> afterData or flagged edits) by target recordId
 * so Attendance & Journal recaps can display the complete revision trail of original data.
 */
export function buildRecordEditHistoryMap(
  activityLogs: ActivityLog[] | undefined | null,
  modules?: Array<ActivityLog['module']>
): Map<string, ActivityLog[]> {
  const map = new Map<string, ActivityLog[]>();
  if (!activityLogs || activityLogs.length === 0) return map;
  const allowedModules = modules ? new Set(modules) : null;

  for (const log of activityLogs) {
    if (!log.recordId) continue;
    if (allowedModules && !allowedModules.has(log.module)) continue;
    const isEditEntry =
      Boolean(log.isFlagged) ||
      Boolean(log.beforeData && log.beforeData.trim().length > 0);
    if (!isEditEntry) continue;

    let list = map.get(log.recordId);
    if (!list) {
      list = [];
      map.set(log.recordId, list);
    }
    list.push(log);
  }

  for (const [key, list] of map.entries()) {
    list.sort((a, b) => b.timestamp.localeCompare(a.timestamp));
    map.set(key, list);
  }
  return map;
}

export function formatRecordEditHistoryText(
  logs: ActivityLog[] | undefined | null
): string {
  if (!logs || logs.length === 0) return 'Data asli (belum pernah diubah)';
  return logs
    .map((log) => {
      const ts = log.timestamp ? log.timestamp.slice(0, 16).replace('T', ' ') : '-';
      const before = log.beforeData?.trim() || '-';
      const after = log.afterData?.trim() || '-';
      const reason = log.reason?.trim() ? ` | Alasan: ${log.reason.trim()}` : '';
      return `[${ts}] ${log.action} oleh ${log.userName} (${log.userRole}): Asli [${before}] → Baru [${after}]${reason}`;
    })
    .join('\n');
}

export const STUDENT_GENDER_OPTIONS = ['Laki-laki', 'Perempuan'] as const;
export type StudentGender = (typeof STUDENT_GENDER_OPTIONS)[number];

export const STUDENT_RELIGION_OPTIONS = [
  'Hindu',
  'Islam',
  'Kristen',
  'Katolik',
  'Buddha',
  'Konghucu',
  'Lainnya',
] as const;

export function normalizeLoginIdentifier(raw: string): string {
  return raw.trim();
}

export function isLoginIdentifierEmail(raw: string): boolean {
  return raw.trim().includes('@');
}

export interface UserSocialLinksInput {
  instagramUrl?: string | null;
  tiktokUrl?: string | null;
  linkedinUrl?: string | null;
  otherSocialUrl?: string | null;
}

export interface StudentCvProfileInput extends UserSocialLinksInput {
  phone: string;
  birthPlace: string;
  birthDate: string;
  gender: string;
  religion: string;
  address: string;
  parentName: string;
  parentPhone: string;
  personalSummary: string;
  languages: string;
  skills: string;
  certifications?: string | null;
  organizations?: string | null;
  hobbies?: string | null;
  heightCm?: number | string | null;
  weightKg?: number | string | null;
}

export function hasAnySocialLink(
  user: Partial<Pick<User, 'instagramUrl' | 'tiktokUrl' | 'linkedinUrl' | 'otherSocialUrl'>> | null | undefined
): boolean {
  if (!user) return false;
  return Boolean(
    user.instagramUrl?.trim() ||
      user.tiktokUrl?.trim() ||
      user.linkedinUrl?.trim() ||
      user.otherSocialUrl?.trim()
  );
}

export function sanitizeSocialLinksInput(input: UserSocialLinksInput): {
  ok: boolean;
  message?: string;
  data?: {
    instagramUrl: string | null;
    tiktokUrl: string | null;
    linkedinUrl: string | null;
    otherSocialUrl: string | null;
  };
} {
  const fields: Array<{
    key: keyof UserSocialLinksInput;
    label: string;
    value: string | null | undefined;
  }> = [
    { key: 'instagramUrl', label: 'Instagram', value: input.instagramUrl },
    { key: 'tiktokUrl', label: 'TikTok', value: input.tiktokUrl },
    { key: 'linkedinUrl', label: 'LinkedIn', value: input.linkedinUrl },
    { key: 'otherSocialUrl', label: 'Media Sosial / Tautan Lainnya', value: input.otherSocialUrl },
  ];

  const out: {
    instagramUrl: string | null;
    tiktokUrl: string | null;
    linkedinUrl: string | null;
    otherSocialUrl: string | null;
  } = {
    instagramUrl: null,
    tiktokUrl: null,
    linkedinUrl: null,
    otherSocialUrl: null,
  };

  for (const field of fields) {
    const raw = typeof field.value === 'string' ? field.value.trim() : '';
    if (!raw) {
      out[field.key] = null;
      continue;
    }
    if (raw.length > 300) {
      return {
        ok: false,
        message: `Tautan ${field.label} terlalu panjang (maksimal 300 karakter).`,
      };
    }
    const urlCheck = sanitizeExternalHttpUrl(raw);
    if (!urlCheck.valid || !urlCheck.normalized) {
      return {
        ok: false,
        message:
          urlCheck.error ||
          `Tautan ${field.label} tidak valid. Gunakan format URL lengkap yang diawali https:// (contoh: https://instagram.com/namaanda).`,
      };
    }
    out[field.key] = urlCheck.normalized;
  }

  return { ok: true, data: out };
}

export interface StudentCvCompletenessResult {
  complete: boolean;
  percentage: number;
  filledCount: number;
  totalRequired: number;
  missingFields: Array<{ key: string; label: string }>;
}

const cleanOptionalText = (val: unknown, maxLen: number): string | null => {
  if (typeof val !== 'string') return null;
  const trimmed = val.trim();
  if (!trimmed) return null;
  return trimmed.slice(0, maxLen);
};

const countDigits = (raw: string | null | undefined): number =>
  (raw ?? '').replace(/\D/g, '').length;

const isValidIsoBirthDate = (raw: string | null | undefined): boolean => {
  if (!raw || !/^\d{4}-\d{2}-\d{2}$/.test(raw)) return false;
  const year = Number.parseInt(raw.slice(0, 4), 10);
  const month = Number.parseInt(raw.slice(5, 7), 10);
  const day = Number.parseInt(raw.slice(8, 10), 10);
  if (year < 1990 || year > 2020 || month < 1 || month > 12 || day < 1 || day > 31) {
    return false;
  }
  const dt = new Date(`${raw}T00:00:00Z`);
  return (
    !Number.isNaN(dt.getTime()) &&
    dt.getUTCFullYear() === year &&
    dt.getUTCMonth() + 1 === month &&
    dt.getUTCDate() === day
  );
};

export function evaluateStudentCvCompleteness(
  student: Partial<Student> | null | undefined,
  user?: Pick<User, 'phone'> & { avatarUrl?: string | null } | null
): StudentCvCompletenessResult {
  const checks: Array<{ key: string; label: string; ok: boolean }> = [
    { key: 'avatarUrl', label: 'Foto Profil Formal', ok: Boolean(user?.avatarUrl?.trim()) },
    { key: 'phone', label: 'No. HP / WhatsApp Siswa', ok: countDigits(user?.phone) >= 8 },
    { key: 'birthPlace', label: 'Tempat Lahir', ok: Boolean(student?.birthPlace?.trim()) },
    { key: 'birthDate', label: 'Tanggal Lahir', ok: isValidIsoBirthDate(student?.birthDate) },
    {
      key: 'gender',
      label: 'Jenis Kelamin',
      ok: STUDENT_GENDER_OPTIONS.includes((student?.gender ?? '').trim() as StudentGender),
    },
    { key: 'religion', label: 'Agama', ok: Boolean(student?.religion?.trim()) },
    { key: 'address', label: 'Alamat Lengkap Domisili', ok: (student?.address?.trim().length ?? 0) >= 10 },
    { key: 'parentName', label: 'Nama Orang Tua / Wali', ok: (student?.parentName?.trim().length ?? 0) >= 2 },
    { key: 'parentPhone', label: 'No. HP Orang Tua / Wali', ok: countDigits(student?.parentPhone) >= 8 },
    {
      key: 'personalSummary',
      label: 'Tentang Saya / Ringkasan Profil',
      ok: (student?.personalSummary?.trim().length ?? 0) >= 20,
    },
    { key: 'languages', label: 'Penguasaan Bahasa', ok: Boolean(student?.languages?.trim()) },
    { key: 'skills', label: 'Keahlian / Keterampilan', ok: Boolean(student?.skills?.trim()) },
  ];

  const missingFields = checks.filter((c) => !c.ok).map(({ key, label }) => ({ key, label }));
  const filledCount = checks.length - missingFields.length;
  const totalRequired = checks.length;
  const percentage = Math.round((filledCount / totalRequired) * 100);

  return {
    complete: missingFields.length === 0,
    percentage,
    filledCount,
    totalRequired,
    missingFields,
  };
}

export function sanitizeStudentCvProfileInput(input: StudentCvProfileInput): {
  ok: boolean;
  message?: string;
  data?: {
    phone: string;
    birthPlace: string;
    birthDate: string;
    gender: string;
    religion: string;
    address: string;
    parentName: string;
    parentPhone: string;
    personalSummary: string;
    languages: string;
    skills: string;
    certifications: string | null;
    organizations: string | null;
    hobbies: string | null;
    heightCm: number | null;
    weightKg: number | null;
    instagramUrl: string | null;
    tiktokUrl: string | null;
    linkedinUrl: string | null;
    otherSocialUrl: string | null;
  };
} {
  const phone = String(input.phone ?? '').trim().slice(0, 30);
  const birthPlace = String(input.birthPlace ?? '').trim().slice(0, 80);
  const birthDate = String(input.birthDate ?? '').trim();
  const gender = String(input.gender ?? '').trim();
  const religion = String(input.religion ?? '').trim().slice(0, 40);
  const address = String(input.address ?? '').trim().slice(0, 400);
  const parentName = String(input.parentName ?? '').trim().slice(0, 120);
  const parentPhone = String(input.parentPhone ?? '').trim().slice(0, 30);
  const personalSummary = String(input.personalSummary ?? '').trim().slice(0, 1200);
  const languages = String(input.languages ?? '').trim().slice(0, 300);
  const skills = String(input.skills ?? '').trim().slice(0, 500);
  const certifications = cleanOptionalText(input.certifications, 800);
  const organizations = cleanOptionalText(input.organizations, 600);
  const hobbies = cleanOptionalText(input.hobbies, 300);

  if (countDigits(phone) < 8) {
    return { ok: false, message: 'No. HP / WhatsApp siswa wajib valid (minimal 8 digit).' };
  }
  if (!birthPlace) {
    return { ok: false, message: 'Tempat lahir wajib diisi.' };
  }
  if (!isValidIsoBirthDate(birthDate)) {
    return { ok: false, message: 'Tanggal lahir tidak valid (gunakan format YYYY-MM-DD).' };
  }
  if (!STUDENT_GENDER_OPTIONS.includes(gender as StudentGender)) {
    return { ok: false, message: 'Pilih jenis kelamin Laki-laki atau Perempuan.' };
  }
  if (!religion) {
    return { ok: false, message: 'Agama wajib diisi.' };
  }
  if (address.length < 10) {
    return { ok: false, message: 'Alamat lengkap domisili wajib diisi (minimal 10 karakter).' };
  }
  if (parentName.length < 2) {
    return { ok: false, message: 'Nama orang tua / wali wajib diisi.' };
  }
  if (countDigits(parentPhone) < 8) {
    return { ok: false, message: 'No. HP orang tua / wali wajib valid (minimal 8 digit).' };
  }
  if (personalSummary.length < 20) {
    return {
      ok: false,
      message: 'Ringkasan profil ("Tentang Saya") minimal 20 karakter agar siap dipakai pada CV.',
    };
  }
  if (!languages) {
    return { ok: false, message: 'Penguasaan bahasa wajib diisi (contoh: Bahasa Indonesia, Bahasa Inggris).' };
  }
  if (!skills) {
    return { ok: false, message: 'Keahlian / keterampilan wajib diisi.' };
  }

  let heightCm: number | null = null;
  if (input.heightCm !== undefined && input.heightCm !== null && String(input.heightCm).trim() !== '') {
    const parsedH = Number(input.heightCm);
    if (!Number.isFinite(parsedH) || parsedH < 100 || parsedH > 250) {
      return { ok: false, message: 'Tinggi badan harus berupa angka antara 100 hingga 250 cm.' };
    }
    heightCm = Math.round(parsedH);
  }

  let weightKg: number | null = null;
  if (input.weightKg !== undefined && input.weightKg !== null && String(input.weightKg).trim() !== '') {
    const parsedW = Number(input.weightKg);
    if (!Number.isFinite(parsedW) || parsedW < 25 || parsedW > 200) {
      return { ok: false, message: 'Berat badan harus berupa angka antara 25 hingga 200 kg.' };
    }
    weightKg = Math.round(parsedW);
  }

  const socialSanitized = sanitizeSocialLinksInput(input);
  if (!socialSanitized.ok || !socialSanitized.data) {
    return {
      ok: false,
      message: socialSanitized.message || 'Tautan media sosial tidak valid.',
    };
  }

  return {
    ok: true,
    data: {
      phone,
      birthPlace,
      birthDate,
      gender,
      religion,
      address,
      parentName,
      parentPhone,
      personalSummary,
      languages,
      skills,
      certifications,
      organizations,
      hobbies,
      heightCm,
      weightKg,
      ...socialSanitized.data,
    },
  };
}



