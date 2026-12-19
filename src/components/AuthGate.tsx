import React, { useEffect, useState } from 'react';
import {
  Award,
  Building2,
  KeyRound,
  Star,
  UserPlus,
  Users,
} from 'lucide-react';
import { useAppStore } from '../context/AppStore';
import {
  APP_VERSION,
  type PublicHighlightsData,
} from '../domain/rules';
import {
  BalineseBrandLockup,
  BalineseOrnamentDivider,
} from './shared/BalineseBrandLockup';
import { apiUrl } from '../lib/api';
import { PasswordStrengthMeter } from './shared/PasswordStrengthMeter';
import {
  LocationDetailModal,
  LocationSlideshow,
  mapPublicLocationsToShowcase,
} from './shared/LocationShowcaseAndDetail';
import {
  OfflineConnectivityBanner,
  PWAInstallButton,
} from './shared/PwaConnectivityControls';
import { ThemeSwitcher } from './shared/ThemeSwitcher';
import { ToastBanner, type FeedbackBanner } from './shared/ToastBanner';

export const AuthGate: React.FC = () => {
  const {
    loginWithGoogle,
    loginWithCredentials,
    registerAccount,
  } = useAppStore();

  const [highlights, setHighlights] = useState<PublicHighlightsData | null>(null);
  const [highlightsLoading, setHighlightsLoading] = useState(true);
  const [selectedMonthKey, setSelectedMonthKey] = useState<string>('');
  const [detailLocationId, setDetailLocationId] = useState<string | null>(null);
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [feedback, setFeedback] = useState<FeedbackBanner | null>(null);
  const [submitting, setSubmitting] = useState(false);

  // Login form
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  // Register form (Super Admin excluded per security specification)
  const [regName, setRegName] = useState('');
  const [regEmail, setRegEmail] = useState('');
  const [regPhone, setRegPhone] = useState('');
  const [regIdentity, setRegIdentity] = useState('');
  const [regNik, setRegNik] = useState('');
  const [regRole, setRegRole] = useState<'siswa' | 'guru' | 'admin_industri'>('siswa');
  const [regPassword, setRegPassword] = useState('');

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const res = await fetch(apiUrl('/api/public/highlights'));
        if (!res.ok) return;
        const data = await res.json();
        if (active && data?.ok && data.highlights) {
          const payload = data.highlights as PublicHighlightsData;
          setHighlights(payload);
          if (payload.monthlyTop.length > 0) {
            setSelectedMonthKey(payload.monthlyTop[0].monthKey);
          }
        }
      } catch {
        // Ignore transient network errors for public summary
      } finally {
        if (active) setHighlightsLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  const handleGoogleSignIn = async () => {
    setSubmitting(true);
    const res = await loginWithGoogle();
    setSubmitting(false);
    if (!res.ok) setFeedback({ ok: false, message: res.message });
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    const res = await loginWithCredentials(email, password);
    setSubmitting(false);
    if (!res.ok) {
      setFeedback({ ok: false, message: res.message });
    }
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    const res = await registerAccount({
      name: regName,
      email: regEmail,
      phone: regPhone,
      password: regPassword,
      identityNumber: regIdentity,
      nik: regRole === 'siswa' ? regNik : undefined,
      role: regRole,
    });
    setSubmitting(false);
    setFeedback({ ok: res.ok, message: res.message });
    if (res.ok) {
      setRegName('');
      setRegEmail('');
      setRegPhone('');
      setRegIdentity('');
      setRegNik('');
      setRegPassword('');
      setMode('login');
    }
  };

  const activeMonth =
    highlights?.monthlyTop.find((m) => m.monthKey === selectedMonthKey) ??
    highlights?.monthlyTop[0] ??
    null;

  const showcaseLocations = mapPublicLocationsToShowcase(highlights?.locations ?? []);
  const detailLocation =
    showcaseLocations.find((loc) => loc.id === detailLocationId) ?? null;

  return (
    <div className="min-h-screen bg-[#FAF8F4] flex flex-col justify-center py-8 px-4 sm:px-6 lg:px-8">
      <div className="max-w-5xl w-full mx-auto space-y-6">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-stretch">
        {/* Left: Balinese Navy Institutional Showcase & Live Monthly Summary Dashboard */}
        <section className="lg:col-span-6 bg-[#112238] text-slate-100 rounded-2xl p-6 sm:p-8 flex flex-col justify-between border border-[#1E3554] shadow-sm">
          <div className="space-y-5">
            <BalineseBrandLockup variant="auth" />

            <BalineseOrnamentDivider tone="gold" />

            <div>
              <h1 className="text-3xl sm:text-4xl font-bold text-white tracking-tight text-balance">
                SimaPraktik
              </h1>
              <p className="mt-2 text-sm text-slate-200 leading-relaxed">
                Portal monitoring praktik kerja industri Program{' '}
                <span className="font-semibold text-[#F2D58B]">HITS</span> Jurusan
                Perhotelan SMK Negeri 1 Kubutambahan.
              </p>
            </div>

            {/* Live KPI Strip: Total Murid & Total Tempat Praktek */}
            <div className="grid grid-cols-2 gap-3">
              <div className="rounded-xl bg-[#182E4B] border border-[#274368] p-4">
                <div className="flex items-center justify-between gap-2 text-xs text-slate-300">
                  <span>Jumlah Murid</span>
                  <Users className="w-4 h-4 text-[#F2D58B]" aria-hidden="true" />
                </div>
                <div className="mt-1.5 text-2xl sm:text-3xl font-bold font-mono tabular-nums text-white">
                  {highlightsLoading ? '—' : highlights?.totalStudents ?? 0}
                </div>
                <div className="text-[11px] text-slate-300 mt-0.5">
                  Siswa Program HITS ·{' '}
                  {highlightsLoading ? '—' : highlights?.totalActivePlacements ?? 0}{' '}
                  penempatan aktif
                </div>
              </div>

              <div className="rounded-xl bg-[#182E4B] border border-[#274368] p-4">
                <div className="flex items-center justify-between gap-2 text-xs text-slate-300">
                  <span>Jumlah Tempat Praktek</span>
                  <Building2 className="w-4 h-4 text-[#F2D58B]" aria-hidden="true" />
                </div>
                <div className="mt-1.5 text-2xl sm:text-3xl font-bold font-mono tabular-nums text-white">
                  {highlightsLoading ? '—' : highlights?.totalLocations ?? 0}
                </div>
                <div className="text-[11px] text-slate-300 mt-0.5">
                  Hotel &amp; industri mitra resmi
                </div>
              </div>
            </div>

            {/* Monthly Top Students by Stars & Evaluation Score */}
            <div className="rounded-xl bg-[#162B46] border border-[#274368] p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Award className="w-4 h-4 text-[#F2D58B] shrink-0" aria-hidden="true" />
                  <h2 className="text-xs font-bold uppercase tracking-wider text-[#F2D58B]">
                    Murid Nilai &amp; Bintang Terbanyak
                  </h2>
                </div>
                {highlights && highlights.monthlyTop.length > 0 && (
                  <div className="flex flex-wrap items-center gap-1.5">
                    {highlights.monthlyTop.map((m) => {
                      const active = activeMonth?.monthKey === m.monthKey;
                      return (
                        <button
                          key={m.monthKey}
                          type="button"
                          onClick={() => setSelectedMonthKey(m.monthKey)}
                          className={`px-2.5 py-1 rounded-md text-[11px] font-semibold transition-colors ${
                            active
                              ? 'bg-[#F2D58B] text-[#112238]'
                              : 'bg-[#112238] text-slate-300 border border-[#2B486E] hover:text-white'
                          }`}
                        >
                          {m.monthLabel}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              {highlightsLoading ? (
                <p className="text-xs text-slate-300 py-2">
                  Memuat peringkat bulanan siswa...
                </p>
              ) : !activeMonth || activeMonth.topStudents.length === 0 ? (
                <p className="text-xs text-slate-300 py-2">
                  Belum ada penilaian bintang jurnal atau skor evaluasi pada bulan ini.
                </p>
              ) : (
                <div className="space-y-2">
                  {activeMonth.topStudents.map((item, idx) => (
                    <div
                      key={`${activeMonth.monthKey}-${item.studentId}`}
                      className={`rounded-lg px-3.5 py-2.5 flex items-center justify-between gap-3 border ${
                        idx === 0
                          ? 'bg-[#1E3758] border-[#C99A3B]'
                          : 'bg-[#12243B] border-[#243D5E]'
                      }`}
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span
                          className={`w-6 h-6 rounded-md text-xs font-mono font-bold flex items-center justify-center shrink-0 ${
                            idx === 0
                              ? 'bg-[#F2D58B] text-[#112238]'
                              : 'bg-[#1D3554] text-slate-200'
                          }`}
                        >
                          #{idx + 1}
                        </span>
                        <div className="min-w-0">
                          <div className="text-xs font-semibold text-white truncate">
                            {item.studentName}
                          </div>
                          <div className="text-[11px] text-slate-300 truncate">
                            {item.className} · {item.locationName}
                          </div>
                        </div>
                      </div>
                      <div className="text-right shrink-0">
                        <div className="inline-flex items-center gap-1 text-xs font-mono font-bold text-[#F2D58B] tabular-nums">
                          <Star
                            className="w-3.5 h-3.5 fill-[#F2D58B] text-[#F2D58B]"
                            aria-hidden="true"
                          />
                          <span>{item.totalStars}★</span>
                        </div>
                        <div className="text-[11px] font-mono text-slate-300 tabular-nums">
                          {item.avgScore > 0
                            ? `Nilai ${item.avgScore}/5`
                            : `${item.reviewCount} ulasan`}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          <div className="mt-6 pt-4 border-t border-[#243D5E] text-[11px] text-slate-300 leading-relaxed">
            <span className="font-semibold text-white">Keamanan Akun:</span>{' '}
            Pendaftaran baru langsung masuk antrean persetujuan Super Admin
            sekolah untuk verifikasi dan aktivasi akun resmi. Panduan lengkap{' '}
            <span className="text-[#F2D58B] font-medium">
              Tutorial &amp; Mind Map
            </span>{' '}
            tersedia di dalam masing-masing akun setelah masuk.
          </div>
        </section>

        {/* Right: Login / Registration Form */}
        <section className="lg:col-span-6 bg-white border border-[#E7E0D3] rounded-2xl p-6 sm:p-8 shadow-sm flex flex-col justify-center">
          <div className="mb-3 flex flex-wrap items-center justify-end gap-2">
            <PWAInstallButton variant="compact" />
            <ThemeSwitcher variant="compact" />
          </div>
          <OfflineConnectivityBanner />
          <div className="mb-5">
            <h2 className="text-lg font-bold text-[#112238]">
              {mode === 'login' ? 'Masuk ke Portal Praktik' : 'Pendaftaran Akun Baru'}
            </h2>
            <p className="text-xs text-slate-600 mt-0.5">
              Gunakan akun sekolah resmi atau Google Sign-In yang sudah disetujui.
            </p>
          </div>

          <div className="flex items-center gap-1 p-1 bg-[#F4EFE6] rounded-xl mb-6">
            <button
              type="button"
              onClick={() => {
                setMode('login');
                setFeedback(null);
              }}
              className={`flex-1 py-2 px-3 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap ${
                mode === 'login'
                  ? 'bg-white text-[#112238] shadow-xs'
                  : 'text-slate-600 hover:text-[#112238]'
              }`}
            >
              Masuk Akun
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('register');
                setFeedback(null);
              }}
              className={`flex-1 py-2 px-3 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap ${
                mode === 'register'
                  ? 'bg-white text-[#112238] shadow-xs'
                  : 'text-slate-600 hover:text-[#112238]'
              }`}
            >
              Registrasi Baru
            </button>
          </div>

          <ToastBanner
            feedback={feedback}
            onDismiss={() => setFeedback(null)}
            variant="inline"
          />

          {mode === 'login' && (
            <div className="space-y-4">
              <button
                type="button"
                disabled={submitting}
                onClick={() => void handleGoogleSignIn()}
                className="w-full min-h-[44px] inline-flex items-center justify-center gap-2.5 px-4 py-2.5 text-sm font-semibold text-[#142033] bg-white border border-[#D8CEBC] hover:bg-[#FAF8F4] rounded-lg transition-colors disabled:opacity-60"
              >
                <svg className="w-4 h-4" viewBox="0 0 24 24" aria-hidden="true">
                  <path
                    fill="#4285F4"
                    d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
                  />
                  <path
                    fill="#34A853"
                    d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
                  />
                  <path
                    fill="#FBBC05"
                    d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
                  />
                  <path
                    fill="#EA4335"
                    d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
                  />
                </svg>
                Masuk dengan Google
              </button>

              <div className="relative flex py-1 items-center">
                <div className="flex-grow border-t border-[#E7E0D3]" />
                <span className="shrink mx-3 text-[11px] font-medium text-slate-500">
                  atau masuk dengan email terdaftar
                </span>
                <div className="flex-grow border-t border-[#E7E0D3]" />
              </div>

              <form onSubmit={handleLogin} className="space-y-4">
                <div>
                  <label
                    htmlFor="login-email"
                    className="block text-xs font-semibold text-slate-700 mb-1.5"
                  >
                    Email Terdaftar
                  </label>
                  <input
                    id="login-email"
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="nama@smkn1kubutambahan.sch.id"
                    className="w-full px-3.5 py-2.5 text-sm border border-[#D8CEBC] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#B6862C]"
                  />
                </div>
                <div>
                  <label
                    htmlFor="login-password"
                    className="block text-xs font-semibold text-slate-700 mb-1.5"
                  >
                    Kata Sandi
                  </label>
                  <input
                    id="login-password"
                    type="password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Masukkan kata sandi"
                    className="w-full px-3.5 py-2.5 text-sm border border-[#D8CEBC] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#B6862C]"
                  />
                </div>
                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full min-h-[44px] inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold text-white bg-[#112238] hover:bg-[#1B3352] rounded-lg transition-colors disabled:opacity-60"
                >
                  <KeyRound className="w-4 h-4 text-[#E6C77A]" aria-hidden="true" />
                  {submitting ? 'Memverifikasi...' : 'Masuk ke Sistem'}
                </button>
              </form>
            </div>
          )}

          {mode === 'register' && (
            <div className="space-y-4">
              <button
                type="button"
                disabled={submitting}
                onClick={() => void handleGoogleSignIn()}
                className="w-full min-h-[44px] inline-flex items-center justify-center gap-2.5 px-4 py-2.5 text-sm font-semibold text-[#142033] bg-white border border-[#D8CEBC] hover:bg-[#FAF8F4] rounded-lg transition-colors disabled:opacity-60"
              >
                <svg className="w-4 h-4" viewBox="0 0 24 24" aria-hidden="true">
                  <path
                    fill="#4285F4"
                    d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
                  />
                  <path
                    fill="#34A853"
                    d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
                  />
                  <path
                    fill="#FBBC05"
                    d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
                  />
                  <path
                    fill="#EA4335"
                    d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
                  />
                </svg>
                Daftar Cepat dengan Google (Email Otomatis Aktif)
              </button>

              <div className="relative flex py-0.5 items-center">
                <div className="flex-grow border-t border-[#E7E0D3]" />
                <span className="shrink mx-3 text-[11px] font-medium text-slate-500">
                  atau isi formulir pendaftaran langsung di bawah
                </span>
                <div className="flex-grow border-t border-[#E7E0D3]" />
              </div>

              <form onSubmit={handleRegister} className="space-y-4">
              <div>
                <label
                  htmlFor="reg-role"
                  className="block text-xs font-semibold text-slate-700 mb-1.5"
                >
                  Peran yang Diajukan
                </label>
                <select
                  id="reg-role"
                  value={regRole}
                  onChange={(e) =>
                    setRegRole(e.target.value as 'siswa' | 'guru' | 'admin_industri')
                  }
                  className="w-full px-3.5 py-2.5 text-sm border border-[#D8CEBC] rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-[#B6862C]"
                >
                  <option value="siswa">Siswa Praktik</option>
                  <option value="guru">Guru Pembimbing</option>
                  <option value="admin_industri">
                    Admin Tempat Praktik / Mentor Industri
                  </option>
                </select>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label
                    htmlFor="reg-name"
                    className="block text-xs font-semibold text-slate-700 mb-1.5"
                  >
                    Nama Lengkap
                  </label>
                  <input
                    id="reg-name"
                    type="text"
                    required
                    value={regName}
                    onChange={(e) => setRegName(e.target.value)}
                    placeholder="Contoh: Made Putra"
                    className="w-full px-3.5 py-2.5 text-sm border border-[#D8CEBC] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#B6862C]"
                  />
                </div>
                <div>
                  <label
                    htmlFor="reg-id"
                    className="block text-xs font-semibold text-slate-700 mb-1.5"
                  >
                    {regRole === 'siswa'
                      ? 'NIS'
                      : regRole === 'guru'
                      ? 'NIP'
                      : 'ID Mentor Industri'}
                  </label>
                  <input
                    id="reg-id"
                    type="text"
                    required
                    value={regIdentity}
                    onChange={(e) => setRegIdentity(e.target.value)}
                    placeholder="Nomor identitas"
                    className="w-full px-3.5 py-2.5 text-sm border border-[#D8CEBC] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#B6862C]"
                  />
                </div>
              </div>
              {regRole === 'siswa' && (
                <div>
                  <label
                    htmlFor="reg-nik"
                    className="block text-xs font-semibold text-slate-700 mb-1.5"
                  >
                    NIK Siswa (16 Digit — Kunci Unik Anti-Duplikat)
                  </label>
                  <input
                    id="reg-nik"
                    type="text"
                    inputMode="numeric"
                    required
                    maxLength={16}
                    value={regNik}
                    onChange={(e) => setRegNik(e.target.value.replace(/\D/g, '').slice(0, 16))}
                    placeholder="Contoh: 5108010101080001"
                    className="w-full px-3.5 py-2.5 text-sm font-mono border border-[#D8CEBC] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#B6862C]"
                  />
                  <p className="text-[11px] text-slate-500 mt-1">
                    1 NIK hanya dapat digunakan oleh 1 akun siswa agar tidak terjadi data ganda.
                  </p>
                </div>
              )}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label
                    htmlFor="reg-email"
                    className="block text-xs font-semibold text-slate-700 mb-1.5"
                  >
                    Email Aktif
                  </label>
                  <input
                    id="reg-email"
                    type="email"
                    required
                    value={regEmail}
                    onChange={(e) => setRegEmail(e.target.value)}
                    placeholder="email.aktif@gmail.com"
                    className="w-full px-3.5 py-2.5 text-sm border border-[#D8CEBC] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#B6862C]"
                  />
                </div>
                <div>
                  <label
                    htmlFor="reg-phone"
                    className="block text-xs font-semibold text-slate-700 mb-1.5"
                  >
                    Nomor HP / Kontak
                  </label>
                  <input
                    id="reg-phone"
                    type="tel"
                    required
                    value={regPhone}
                    onChange={(e) => setRegPhone(e.target.value)}
                    placeholder="081234567890"
                    className="w-full px-3.5 py-2.5 text-sm border border-[#D8CEBC] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#B6862C]"
                  />
                </div>
              </div>
              <div>
                <label
                  htmlFor="reg-password"
                  className="block text-xs font-semibold text-slate-700 mb-1.5"
                >
                  Kata Sandi (Min. 8 karakter, huruf besar, kecil &amp; angka)
                </label>
                <input
                  id="reg-password"
                  type="password"
                  required
                  minLength={8}
                  value={regPassword}
                  onChange={(e) => setRegPassword(e.target.value)}
                  placeholder="Contoh: Hits2026!"
                  className="w-full px-3.5 py-2.5 text-sm border border-[#D8CEBC] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#B6862C]"
                />
                <PasswordStrengthMeter password={regPassword} />
              </div>
              <button
                type="submit"
                disabled={submitting}
                className="w-full min-h-[44px] inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg transition-colors disabled:opacity-60"
              >
                <UserPlus className="w-4 h-4" aria-hidden="true" />
                {submitting ? 'Mengirim Pendaftaran...' : 'Daftar Akun Baru'}
              </button>
              </form>
            </div>
          )}
          <div className="mt-6 pt-3 border-t border-[#E7E0D3] text-center text-[11px] font-mono text-slate-500">
            SimaPraktik HITS · Versi {APP_VERSION}
          </div>
        </section>
        </div>

        {showcaseLocations.length > 0 && (
          <LocationSlideshow
            locations={showcaseLocations}
            onInspectDetail={(locId) => setDetailLocationId(locId)}
            variant="hero"
            heading="Etalase Mitra Tempat Praktik & Review Google View"
          />
        )}
      </div>

      <LocationDetailModal
        location={detailLocation}
        onClose={() => setDetailLocationId(null)}
        canViewQr={false}
        canEdit={false}
      />
    </div>
  );
};
