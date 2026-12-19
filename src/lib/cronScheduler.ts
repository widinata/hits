import crypto from 'node:crypto';

export function getWitaDateAndTime(now = new Date()): {
  witaDate: string;
  witaTime: string;
  witaMinutes: number;
} {
  // WITA is UTC+8 (Asia/Makassar) without DST
  const witaMs = now.getTime() + 8 * 60 * 60 * 1000;
  const shifted = new Date(witaMs);
  const witaDate = shifted.toISOString().slice(0, 10);
  const hours = shifted.getUTCHours();
  const minutes = shifted.getUTCMinutes();
  const witaTime = `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}`;
  return {
    witaDate,
    witaTime,
    witaMinutes: hours * 60 + minutes,
  };
}

export function shouldRunScheduledDailySweep(params: {
  now?: Date;
  lastSweepWitaDate: string | null;
  targetHour?: number;
  targetMinute?: number;
}): { shouldRun: boolean; witaDate: string; witaTime: string } {
  const targetHour = params.targetHour ?? 0;
  const targetMinute = params.targetMinute ?? 5;
  const targetTotalMinutes = targetHour * 60 + targetMinute;
  const { witaDate, witaTime, witaMinutes } = getWitaDateAndTime(params.now);

  if (params.lastSweepWitaDate === witaDate) {
    return { shouldRun: false, witaDate, witaTime };
  }
  if (witaMinutes < targetTotalMinutes) {
    return { shouldRun: false, witaDate, witaTime };
  }
  return { shouldRun: true, witaDate, witaTime };
}

export function verifyCronRequestAuthorization(params: {
  authorizationHeader?: string | string[];
  cronSecret?: string;
  isAuthenticatedSuperAdmin: boolean;
  isDevMode: boolean;
}): { authorized: boolean; reason?: string } {
  if (params.isAuthenticatedSuperAdmin) {
    return { authorized: true };
  }

  const secret = (params.cronSecret ?? '').trim();
  const rawAuth = Array.isArray(params.authorizationHeader)
    ? params.authorizationHeader[0]
    : params.authorizationHeader;
  const bearerToken =
    typeof rawAuth === 'string' && rawAuth.startsWith('Bearer ')
      ? rawAuth.slice('Bearer '.length).trim()
      : '';

  if (secret) {
    if (!bearerToken) {
      return { authorized: false, reason: 'Token CRON_SECRET diperlukan.' };
    }
    const expectedBuf = Buffer.from(secret, 'utf8');
    const actualBuf = Buffer.from(bearerToken, 'utf8');
    if (
      expectedBuf.length !== actualBuf.length ||
      !crypto.timingSafeEqual(expectedBuf, actualBuf)
    ) {
      return { authorized: false, reason: 'Token CRON_SECRET tidak cocok.' };
    }
    return { authorized: true };
  }

  if (params.isDevMode) {
    return { authorized: true };
  }

  return {
    authorized: false,
    reason: 'CRON_SECRET belum dikonfigurasi dan pemanggil bukan Super Admin terautentikasi.',
  };
}
