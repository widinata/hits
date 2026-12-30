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
import { APP_LAST_UPDATED_LABEL, APP_VERSION } from '../domain/appInfo';
import {
  STUDENT_CLASS_LEVELS,
  STUDENT_MAJOR_GROUPS,
  type PublicHighlightsData,
  type StudentClassLevel,
  type StudentMajorGroup,
} from '../domain/rules';
import type { ResolvedDeveloperProfile } from '../domain/appInfo';
import { AboutAppModal } from './shared/AboutAppPanel';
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
import { ToastBanner, type FeedbackBanner } from './shared/ToastBanner';

export const AuthGate: React.FC = () => {
  const {
    loginWithCredentials,
    loginWithGoogle,
    registerAccount,
  } = useAppStore();

  const [highlights, setHighlights] = useState<PublicHighlightsData | null>(null);
  const [highlightsLoading, setHighlightsLoading] = useState(true);
  const [selectedMonthKey, setSelectedMonthKey] = useState<string>('');
  const [detailLocationId, setDetailLocationId] = useState<string | null>(null);
  const [aboutOpen, setAboutOpen] = useState(false);
  const [developerProfiles, setDeveloperProfiles] = useState<ResolvedDeveloperProfile[] | undefined>(undefined);
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [feedback, setFeedback] = useState<FeedbackBanner | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [googleSubmitting, setGoogleSubmitting] = useState(false);

  // Login form
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  // Register form (Super Admin excluded per security specification)
  const [regName, setRegName] = useState('');
  const [regEmail, setRegEmail] = useState('');
  const [regPhone, setRegPhone] = useState('');
  const [regIdentity, setRegIdentity] = useState('');
  const [regClassLevel, setRegClassLevel] = useState<StudentClassLevel>('XII');
  const [regMajorGroup, setRegMajorGroup] = useState<StudentMajorGroup>('P1');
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
    (async () => {
      try {
        const res = await fetch(apiUrl('/api/public/developer-team'));
        if (!res.ok) return;
        const data = await res.json();
        if (active && data?.ok && Array.isArray(data.developers)) {
          setDeveloperProfiles(data.developers as ResolvedDeveloperProfile[]);
        }
      } catch {
        // Ignore transient network errors for public developer profile directory
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    setSubmitting(true);
    const res = await loginWithCredentials(email, password);
    setSubmitting(false);
    if (!res.ok) {
      setFeedback({ ok: false, message: res.message });
    }
  };

  const handleGoogleLogin = async () => {
    setFeedback(null);
    setGoogleSubmitting(true);
    const res = await loginWithGoogle();
    setGoogleSubmitting(false);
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
      identityNumber: regRole === 'admin_industri' ? '' : regIdentity,
      className: regRole === 'siswa' ? regClassLevel : undefined,
      major: regRole === 'siswa' ? regMajorGroup : undefined,
      role: regRole,
    });
    setSubmitting(false);
    setFeedback({ ok: res.ok, message: res.message });
    if (res.ok) {
      setRegName('');
      setRegEmail('');
      setRegPhone('');
      setRegIdentity('');
      setRegClassLevel('XII');
      setRegMajorGroup('P1');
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
    <div className="min-h-screen bg-[#FAF8F4] flex flex-col justify-center py-8 pb-24 lg:pb-8 px-4 sm:px-6 lg:px-8">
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
              Tutorial, Diagram Alir &amp; QnA
            </span>{' '}
            tersedia di dalam masing-masing akun setelah masuk.
          </div>
        </section>

        {/* Right: Login / Registration Form */}
        <section className="lg:col-span-6 bg-white border border-[#E7E0D3] rounded-2xl p-6 sm:p-8 shadow-sm flex flex-col justify-center">
          <div className="mb-3 flex flex-wrap items-center justify-end gap-2 empty:hidden">
            <PWAInstallButton variant="compact" />
          </div>
          <OfflineConnectivityBanner />
          <div className="mb-5">
            <h2 className="text-lg font-bold text-[#112238]">
              {mode === 'login' ? 'Masuk ke Portal Praktik' : 'Pendaftaran Akun Baru'}
            </h2>
            <p className="text-xs text-slate-600 mt-0.5">
              Siswa dapat masuk menggunakan <strong>NIS</strong> atau <strong>email terdaftar</strong>.
              Peran lain gunakan email resmi yang sudah disetujui Super Admin.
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
            <form onSubmit={handleLogin} className="space-y-4">
                <div>
                  <label
                    htmlFor="login-email"
                    className="block text-xs font-semibold text-slate-700 mb-1.5"
                  >
                    Email Terdaftar atau NIS Siswa
                  </label>
                  <input
                    id="login-email"
                    type="text"
                    autoComplete="username"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="Email atau NIS siswa (cth: 20241099)"
                    className="w-full px-3.5 py-2.5 text-sm border border-[#D8CEBC] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#B6862C]"
                  />
                  <p className="text-[11px] text-slate-500 mt-1">
                    Jika siswa masih memakai kata sandi default, sistem akan meminta ganti kata sandi saat masuk.
                  </p>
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
                  <p className="text-[11px] text-slate-500 mt-1">
                    Lupa kata sandi? Hubungi Super Admin sekolah untuk reset ke sandi sementara, lalu ganti saat masuk.
                  </p>
                </div>
                <button
                  type="submit"
                  disabled={submitting || googleSubmitting}
                  className="w-full min-h-[44px] inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold text-white bg-[#112238] hover:bg-[#1B3352] rounded-lg transition-colors disabled:opacity-60"
                >
                  <KeyRound className="w-4 h-4 text-[#E6C77A]" aria-hidden="true" />
                  {submitting ? 'Memverifikasi...' : 'Masuk ke Sistem'}
                </button>

                <div className="flex items-center gap-3 py-1">
                  <div className="h-px flex-1 bg-[#E7E0D3]" />
                  <span className="text-[11px] font-medium uppercase tracking-wider text-slate-500">
                    atau
                  </span>
                  <div className="h-px flex-1 bg-[#E7E0D3]" />
                </div>

                <div className="space-y-2">
                  <button
                    type="button"
                    onClick={handleGoogleLogin}
                    disabled={submitting || googleSubmitting}
                    className="w-full min-h-[44px] inline-flex items-center justify-center gap-2.5 px-4 py-2.5 text-sm font-semibold text-[#112238] bg-white border border-[#D8CEBC] hover:bg-[#FAF8F4] hover:border-[#B6862C] rounded-lg transition-colors disabled:opacity-60"
                  >
                    <svg
                      className="w-4 h-4 shrink-0"
                      viewBox="0 0 24 24"
                      aria-hidden="true"
                    >
                      <path
                        fill="#4285F4"
                        d="M23.49 12.27c0-.79-.07-1.54-.2-2.27H12v4.3h6.45a5.52 5.52 0 0 1-2.39 3.62v3h3.87c2.26-2.09 3.56-5.16 3.56-8.65Z"
                      />
                      <path
                        fill="#34A853"
                        d="M12 24c3.24 0 5.95-1.07 7.93-2.9l-3.87-3c-1.07.72-2.44 1.15-4.06 1.15-3.12 0-5.77-2.11-6.72-4.95H1.28v3.1A12 12 0 0 0 12 24Z"
                      />
                      <path
                        fill="#FBBC05"
                        d="M5.28 14.3a7.2 7.2 0 0 1 0-4.6V6.6H1.28a12 12 0 0 0 0 10.8l4-3.1Z"
                      />
                      <path
                        fill="#EA4335"
                        d="M12 4.75c1.76 0 3.34.6 4.58 1.8l3.44-3.44C17.95 1.18 15.24 0 12 0A12 12 0 0 0 1.28 6.6l4 3.1c.95-2.84 3.6-4.95 6.72-4.95Z"
                      />
                    </svg>
                    {googleSubmitting ? 'Menghubungkan Google...' : 'Masuk dengan Google'}
                  </button>
                  <p className="text-[11px] text-slate-500 text-center leading-relaxed">
                    Akun Google yang sudah terdaftar langsung masuk. Akun baru otomatis tercatat untuk persetujuan Super Admin.
                  </p>
                </div>
              </form>
          )}

          {mode === 'register' && (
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
                {regRole === 'admin_industri' ? (
                  <div>
                    <span className="block text-xs font-semibold text-slate-700 mb-1.5">
                      Kode Unik Admin Praktik
                    </span>
                    <div className="w-full px-3.5 py-2.5 text-xs font-mono text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-lg">
                      Dibuat otomatis (contoh: adminhits0001)
                    </div>
                  </div>
                ) : (
                  <div>
                    <label
                      htmlFor="reg-id"
                      className="block text-xs font-semibold text-slate-700 mb-1.5"
                    >
                      {regRole === 'siswa' ? 'NIS (Kunci Unik Siswa)' : 'NIP Guru'}
                    </label>
                    <input
                      id="reg-id"
                      type="text"
                      required
                      value={regIdentity}
                      onChange={(e) => setRegIdentity(e.target.value)}
                      placeholder={
                        regRole === 'siswa' ? 'Contoh: 20241099' : 'Masukkan NIP resmi'
                      }
                      className="w-full px-3.5 py-2.5 text-sm font-mono border border-[#D8CEBC] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#B6862C]"
                    />
                  </div>
                )}
              </div>
              {regRole === 'siswa' && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label
                      htmlFor="reg-class"
                      className="block text-xs font-semibold text-slate-700 mb-1.5"
                    >
                      Kelas
                    </label>
                    <select
                      id="reg-class"
                      value={regClassLevel}
                      onChange={(e) => setRegClassLevel(e.target.value as StudentClassLevel)}
                      className="w-full px-3.5 py-2.5 text-sm border border-[#D8CEBC] rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-[#B6862C]"
                    >
                      {STUDENT_CLASS_LEVELS.map((cls) => (
                        <option key={cls} value={cls}>
                          Kelas {cls}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label
                      htmlFor="reg-major"
                      className="block text-xs font-semibold text-slate-700 mb-1.5"
                    >
                      Jurusan
                    </label>
                    <select
                      id="reg-major"
                      value={regMajorGroup}
                      onChange={(e) => setRegMajorGroup(e.target.value as StudentMajorGroup)}
                      className="w-full px-3.5 py-2.5 text-sm border border-[#D8CEBC] rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-[#B6862C]"
                    >
                      {STUDENT_MAJOR_GROUPS.map((grp) => (
                        <option key={grp} value={grp}>
                          {grp}
                        </option>
                      ))}
                    </select>
                  </div>
                  <p className="sm:col-span-2 text-[11px] text-slate-500 -mt-2">
                    NIS berfungsi sebagai kunci unik siswa agar tidak terjadi data ganda.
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
          )}
          <div className="mt-6 pt-3 border-t border-[#E7E0D3] text-center">
            <button
              type="button"
              onClick={() => setAboutOpen(true)}
              className="text-[11px] font-mono text-slate-600 hover:text-[#112238] hover:underline transition-colors cursor-pointer"
            >
              SimaPraktik HITS · Versi {APP_VERSION} · Update {APP_LAST_UPDATED_LABEL} · Tentang Aplikasi
            </button>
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
      <AboutAppModal
        open={aboutOpen}
        onClose={() => setAboutOpen(false)}
        showChangelog={false}
        developers={developerProfiles}
      />
    </div>
  );
};
