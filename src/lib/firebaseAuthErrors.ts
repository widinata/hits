export interface FirebaseErrorLike {
  code?: unknown;
  message?: unknown;
}

export function mapFirebaseClientAuthError(
  error: unknown,
  currentHostname?: string
): string {
  const err = (error ?? {}) as FirebaseErrorLike;
  const code = typeof err.code === 'string' ? err.code : '';
  const host = (currentHostname || '').trim();

  switch (code) {
    case 'auth/popup-closed-by-user':
      return 'Jendela login Google ditutup sebelum selesai. Silakan coba lagi.';
    case 'auth/cancelled-popup-request':
      return 'Permintaan login Google sebelumnya dibatalkan. Silakan klik kembali tombol Masuk dengan Google.';
    case 'auth/popup-blocked':
      return 'Popup login Google diblokir oleh browser. Izinkan popup untuk situs ini lalu coba lagi, atau masuk menggunakan email/NIS dan kata sandi.';
    case 'auth/unauthorized-domain':
      return host
        ? `Domain "${host}" belum terdaftar di Authorized domains Firebase Console (Authentication → Settings → Authorized domains). Tambahkan domain tersebut lalu muat ulang halaman.`
        : 'Domain situs ini belum terdaftar di Authorized domains Firebase Console (Authentication → Settings → Authorized domains).';
    case 'auth/operation-not-allowed':
      return 'Metode login Google belum diaktifkan di Firebase Console (Authentication → Sign-in method → Google).';
    case 'auth/network-request-failed':
      return 'Koneksi ke layanan login Google gagal. Periksa koneksi internet Anda lalu coba lagi.';
    case 'auth/too-many-requests':
      return 'Terlalu banyak percobaan login Google dalam waktu singkat. Tunggu beberapa saat lalu coba lagi.';
    case 'auth/user-disabled':
      return 'Akun Google ini dinonaktifkan pada layanan autentikasi.';
    case 'auth/account-exists-with-different-credential':
      return 'Email ini sudah terdaftar dengan metode masuk berbeda. Gunakan email/NIS dan kata sandi.';
    case 'auth/invalid-api-key':
    case 'auth/app-not-authorized':
      return 'Konfigurasi Firebase Auth tidak cocok dengan domain atau API key proyek.';
    case 'auth/internal-error':
      return 'Terjadi kendala sementara pada layanan login Google. Coba muat ulang halaman atau gunakan login email/NIS.';
    default: {
      const msg = typeof err.message === 'string' ? err.message.trim() : '';
      if (msg && /unauthorized-domain/i.test(msg)) {
        return host
          ? `Domain "${host}" belum terdaftar di Authorized domains Firebase Console.`
          : 'Domain situs ini belum terdaftar di Authorized domains Firebase Console.';
      }
      return 'Gagal masuk menggunakan akun Google. Silakan coba lagi atau gunakan email/NIS dan kata sandi.';
    }
  }
}

export function mapFirebaseAdminVerifyError(error: unknown): string {
  const err = (error ?? {}) as FirebaseErrorLike;
  const code = typeof err.code === 'string' ? err.code : '';
  const msg = typeof err.message === 'string' ? err.message : '';

  if (code === 'auth/id-token-expired' || /expired/i.test(msg)) {
    return 'Token login Google sudah kedaluwarsa. Silakan klik Masuk dengan Google kembali.';
  }
  if (code === 'auth/token-time-invalid' || /waktu terbit|auth_time/i.test(msg)) {
    return 'Waktu perangkat atau server tidak sinkron saat memverifikasi token Google. Pastikan tanggal & jam otomatis aktif lalu coba lagi.';
  }
  if (code === 'auth/unknown-kid' || /known public key/i.test(msg)) {
    return 'Sertifikat kunci token login Google tidak cocok atau sudah kedaluwarsa. Silakan klik Masuk dengan Google kembali.';
  }
  if (code === 'auth/invalid-id-token' || /tanda tangan kriptografi/i.test(msg)) {
    return 'Tanda tangan token login Google tidak valid. Silakan ulangi proses Masuk dengan Google.';
  }
  if (
    code === 'auth/argument-error' ||
    /incorrect "aud"/i.test(msg) ||
    /audience/i.test(msg) ||
    /issuer/i.test(msg)
  ) {
    return 'Token login Google tidak cocok dengan konfigurasi proyek Firebase server. Pastikan konfigurasi Firebase client dan server sama.';
  }
  if (
    code === 'auth/network-request-failed' ||
    /ENOTFOUND|ECONNREFUSED|ETIMEDOUT|fetch failed|certificate/i.test(msg)
  ) {
    return 'Server tidak dapat menghubungi layanan verifikasi sertifikat Google saat ini. Silakan coba lagi sebentar lagi.';
  }
  return 'Verifikasi token login Google gagal di server. Silakan coba lagi.';
}
