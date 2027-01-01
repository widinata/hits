import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Award,
  Camera,
  CheckCircle2,
  ExternalLink,
  Eye,
  FileDown,
  Lock,
  Save,
  Share2,
  UserCheck,
} from 'lucide-react';
import {
  calculateAttendanceSummary,
  computeCompetencyAverages,
  evaluateStudentCvCompleteness,
  STUDENT_GENDER_OPTIONS,
  STUDENT_RELIGION_OPTIONS,
  type StudentCvProfileInput,
} from '../../domain/rules';
import { downloadStudentCvPdf } from '../../lib/excelAndPdf';
import type {
  AttendanceRecord,
  AttendanceValidation,
  DailyJournal,
  JournalReview,
  PracticeLocation,
  Student,
  StudentPlacement,
  SystemSettings,
  Teacher,
  User,
} from '../../domain/types';
import { ProfilePhotoModal, type ProfileModalTab } from './ProfilePhotoModal';
import { UserAvatar } from './UserAvatar';

export interface StudentCvProfilePanelProps {
  student: Student;
  user: User;
  placements: StudentPlacement[];
  locations: PracticeLocation[];
  teachers: Teacher[];
  attendanceRecords: AttendanceRecord[];
  attendanceValidations: AttendanceValidation[];
  dailyJournals: DailyJournal[];
  journalReviews: JournalReview[];
  settings: SystemSettings;
  today: string;
  readOnly?: boolean;
  onSave?: (input: StudentCvProfileInput) => Promise<{ ok: boolean; message: string }>;
  onFeedback?: (fb: { ok: boolean; message: string }) => void;
}

export const StudentCvProfilePanel: React.FC<StudentCvProfilePanelProps> = ({
  student,
  user,
  placements,
  locations,
  teachers,
  attendanceRecords,
  attendanceValidations,
  dailyJournals,
  journalReviews,
  settings,
  today,
  readOnly = false,
  onSave,
  onFeedback,
}) => {
  const [subView, setSubView] = useState<'form' | 'preview'>('form');
  const [saving, setSaving] = useState(false);
  const [photoModalOpen, setPhotoModalOpen] = useState(false);
  const [photoModalTab, setPhotoModalTab] = useState<ProfileModalTab>('avatar');

  const [phone, setPhone] = useState(user.phone && user.phone !== '-' ? user.phone : '');
  const [birthPlace, setBirthPlace] = useState(student.birthPlace ?? '');
  const [birthDate, setBirthDate] = useState(student.birthDate ?? '');
  const [gender, setGender] = useState(student.gender ?? '');
  const [religion, setReligion] = useState(student.religion ?? '');
  const [address, setAddress] = useState(student.address ?? '');
  const [parentName, setParentName] = useState(student.parentName ?? '');
  const [parentPhone, setParentPhone] = useState(student.parentPhone ?? '');
  const [personalSummary, setPersonalSummary] = useState(student.personalSummary ?? '');
  const [languages, setLanguages] = useState(student.languages ?? '');
  const [skills, setSkills] = useState(student.skills ?? '');
  const [certifications, setCertifications] = useState(student.certifications ?? '');
  const [organizations, setOrganizations] = useState(student.organizations ?? '');
  const [hobbies, setHobbies] = useState(student.hobbies ?? '');
  const [heightCm, setHeightCm] = useState(
    student.heightCm !== null && student.heightCm !== undefined ? String(student.heightCm) : ''
  );
  const [weightKg, setWeightKg] = useState(
    student.weightKg !== null && student.weightKg !== undefined ? String(student.weightKg) : ''
  );
  const [instagramUrl, setInstagramUrl] = useState(user.instagramUrl ?? '');
  const [tiktokUrl, setTiktokUrl] = useState(user.tiktokUrl ?? '');
  const [linkedinUrl, setLinkedinUrl] = useState(user.linkedinUrl ?? '');
  const [otherSocialUrl, setOtherSocialUrl] = useState(user.otherSocialUrl ?? '');

  useEffect(() => {
    setPhone(user.phone && user.phone !== '-' ? user.phone : '');
    setBirthPlace(student.birthPlace ?? '');
    setBirthDate(student.birthDate ?? '');
    setGender(student.gender ?? '');
    setReligion(student.religion ?? '');
    setAddress(student.address ?? '');
    setParentName(student.parentName ?? '');
    setParentPhone(student.parentPhone ?? '');
    setPersonalSummary(student.personalSummary ?? '');
    setLanguages(student.languages ?? '');
    setSkills(student.skills ?? '');
    setCertifications(student.certifications ?? '');
    setOrganizations(student.organizations ?? '');
    setHobbies(student.hobbies ?? '');
    setHeightCm(
      student.heightCm !== null && student.heightCm !== undefined ? String(student.heightCm) : ''
    );
    setWeightKg(
      student.weightKg !== null && student.weightKg !== undefined ? String(student.weightKg) : ''
    );
    setInstagramUrl(user.instagramUrl ?? '');
    setTiktokUrl(user.tiktokUrl ?? '');
    setLinkedinUrl(user.linkedinUrl ?? '');
    setOtherSocialUrl(user.otherSocialUrl ?? '');
  }, [
    student.id,
    student.profileCompletedAt,
    user.phone,
    user.instagramUrl,
    user.tiktokUrl,
    user.linkedinUrl,
    user.otherSocialUrl,
  ]);

  const draftStudentPreview = useMemo<Student>(
    () => ({
      ...student,
      birthPlace: birthPlace || null,
      birthDate: birthDate || null,
      gender: gender || null,
      religion: religion || null,
      address: address || null,
      parentName: parentName || null,
      parentPhone: parentPhone || null,
      personalSummary: personalSummary || null,
      languages: languages || null,
      skills: skills || null,
      certifications: certifications || null,
      organizations: organizations || null,
      hobbies: hobbies || null,
      heightCm: heightCm.trim() ? Number(heightCm) || null : null,
      weightKg: weightKg.trim() ? Number(weightKg) || null : null,
    }),
    [
      student,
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
    ]
  );

  const savedStatus = useMemo(
    () => evaluateStudentCvCompleteness(student, user),
    [student, user]
  );

  const draftStatus = useMemo(
    () => evaluateStudentCvCompleteness(draftStudentPreview, { phone, avatarUrl: user.avatarUrl }),
    [draftStudentPreview, phone, user.avatarUrl]
  );

  const isCvPreviewLocked = !readOnly && !savedStatus.complete;

  const attendanceSummary = useMemo(
    () =>
      calculateAttendanceSummary(attendanceRecords, {
        countLateAsPresent: settings.countLateAsPresent,
        excludeExcusedFromDenominator: settings.excludeExcusedFromDenominator,
      }),
    [attendanceRecords, settings.countLateAsPresent, settings.excludeExcusedFromDenominator]
  );

  const competencyAverages = useMemo(() => {
    const attIds = new Set(attendanceRecords.map((a) => a.id));
    return computeCompetencyAverages(
      attendanceValidations.filter((v) => attIds.has(v.attendanceId))
    );
  }, [attendanceRecords, attendanceValidations]);

  const starMetrics = useMemo(() => {
    const jrnIds = new Set(dailyJournals.map((j) => j.id));
    const totalStars = journalReviews
      .filter((r) => jrnIds.has(r.journalId) && typeof r.starRating === 'number')
      .reduce((acc, r) => acc + (r.starRating ?? 0), 0);
    return {
      totalStars,
      completedCount: dailyJournals.filter((j) => j.status === 'Completed').length,
    };
  }, [dailyJournals, journalReviews]);

  const sortedPlacements = useMemo(
    () => [...placements].sort((a, b) => b.startDate.localeCompare(a.startDate)),
    [placements]
  );

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!onSave || readOnly) return;
    setSaving(true);
    const res = await onSave({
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
      certifications: certifications.trim() || null,
      organizations: organizations.trim() || null,
      hobbies: hobbies.trim() || null,
      heightCm: heightCm.trim() || null,
      weightKg: weightKg.trim() || null,
      instagramUrl: instagramUrl.trim() || null,
      tiktokUrl: tiktokUrl.trim() || null,
      linkedinUrl: linkedinUrl.trim() || null,
      otherSocialUrl: otherSocialUrl.trim() || null,
    });
    setSaving(false);
    onFeedback?.(res);
  };

  const handleDownloadCv = () => {
    if (isCvPreviewLocked) {
      onFeedback?.({
        ok: false,
        message: 'CV masih diblokir. Lengkapi Foto Profil dan seluruh identitas wajib terlebih dahulu.',
      });
      return;
    }
    const filename = downloadStudentCvPdf({
      student: readOnly ? student : savedStatus.complete ? student : draftStudentPreview,
      user: readOnly
        ? user
        : {
            ...user,
            phone: phone || user.phone,
            instagramUrl: instagramUrl.trim() || user.instagramUrl || null,
            tiktokUrl: tiktokUrl.trim() || user.tiktokUrl || null,
            linkedinUrl: linkedinUrl.trim() || user.linkedinUrl || null,
            otherSocialUrl: otherSocialUrl.trim() || user.otherSocialUrl || null,
          },
      placements: sortedPlacements,
      locations,
      teachers,
      attendancePercentage: attendanceRecords.length > 0 ? attendanceSummary.attendancePercentage : null,
      competencyAverages,
      totalStars: starMetrics.totalStars,
      completedJournalsCount: starMetrics.completedCount,
      printedDate: today,
    });
    onFeedback?.({ ok: true, message: `Curriculum Vitae PDF berhasil diunduh (${filename}).` });
  };

  const statusToShow = readOnly ? savedStatus : draftStatus;

  return (
    <div className="space-y-5">
      {/* Header & Progress Bar */}
      <div className="bg-white border border-[#E7E0D3] rounded-xl p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-1.5 min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <UserCheck className="w-5 h-5 text-[#9A6B16]" aria-hidden="true" />
            <h2 className="text-base font-bold text-[#112238]">
              Identitas Lengkap &amp; Curriculum Vitae (CV) Siswa
            </h2>
            {savedStatus.complete ? (
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-50 text-emerald-800 border border-emerald-200">
                <CheckCircle2 className="w-3 h-3" aria-hidden="true" />
                Data CV Lengkap
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-amber-50 text-amber-900 border border-amber-200">
                <AlertTriangle className="w-3 h-3" aria-hidden="true" />
                Belum Lengkap ({savedStatus.filledCount}/{savedStatus.totalRequired})
              </span>
            )}
          </div>
          <p className="text-xs text-slate-600">
            Seluruh identitas yang dilengkapi akan langsung terhubung dengan riwayat praktik, nilai
            kompetensi, dan bintang jurnal untuk menghasilkan CV PDF siap lamar.
          </p>
          <div className="pt-1 max-w-md space-y-1">
            <div className="flex items-center justify-between text-[11px] font-semibold">
              <span className="text-slate-700">Kelengkapan Data Wajib CV</span>
              <span className="font-mono text-[#112238] tabular-nums">{statusToShow.percentage}%</span>
            </div>
            <div className="h-2 bg-slate-100 rounded-full overflow-hidden border border-slate-200">
              <div
                className={`h-full rounded-full transition-all ${
                  statusToShow.complete ? 'bg-emerald-600' : 'bg-[#C99A3B]'
                }`}
                style={{ width: `${statusToShow.percentage}%` }}
              />
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <div className="flex items-center gap-1 p-1 bg-[#F4EFE6] rounded-lg">
            <button
              type="button"
              onClick={() => setSubView('form')}
              className={`px-3 py-1.5 text-xs font-semibold rounded-md cursor-pointer ${
                subView === 'form' ? 'bg-white text-[#112238] shadow-xs' : 'text-slate-600'
              }`}
            >
              Edit Identitas
            </button>
            <button
              type="button"
              onClick={() => {
                if (isCvPreviewLocked) {
                  onFeedback?.({
                    ok: false,
                    message: 'Pratinjau CV diblokir. Lengkapi Foto Profil dan seluruh identitas wajib lalu simpan terlebih dahulu.',
                  });
                }
                setSubView('preview');
              }}
              className={`inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold rounded-md cursor-pointer ${
                subView === 'preview' ? 'bg-white text-[#112238] shadow-xs' : 'text-slate-600'
              }`}
            >
              {isCvPreviewLocked ? (
                <Lock className="w-3.5 h-3.5 text-amber-700" aria-hidden="true" />
              ) : (
                <Eye className="w-3.5 h-3.5" aria-hidden="true" />
              )}
              Pratinjau CV
            </button>
          </div>
          <button
            type="button"
            disabled={isCvPreviewLocked}
            title={
              isCvPreviewLocked
                ? 'Lengkapi Foto Profil dan seluruh identitas wajib untuk membuka unduhan CV PDF'
                : undefined
            }
            onClick={handleDownloadCv}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-[#112238] hover:bg-[#1B3352] rounded-lg transition-colors min-h-[38px] disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
          >
            {isCvPreviewLocked ? (
              <Lock className="w-3.5 h-3.5 text-[#F2D58B]" aria-hidden="true" />
            ) : (
              <FileDown className="w-3.5 h-3.5 text-[#F2D58B]" aria-hidden="true" />
            )}
            Unduh CV (PDF)
          </button>
        </div>
      </div>

      {!savedStatus.complete && !readOnly && (
        <div className="rounded-xl border border-amber-300 bg-amber-50 p-4 text-xs text-amber-950 space-y-1.5">
          <div className="font-bold flex items-center gap-1.5">
            <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0" aria-hidden="true" />
            Data Wajib yang Belum Dilengkapi ({savedStatus.missingFields.length} item):
          </div>
          <p className="text-amber-900">
            {savedStatus.missingFields.map((f) => f.label).join(' · ')}
          </p>
        </div>
      )}

      {subView === 'form' ? (
        <form onSubmit={handleSubmit} className="space-y-5">
          {/* Section 1: Data Pribadi */}
          <section className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100">
              <div className="flex items-center gap-3">
                <UserAvatar name={student.name} avatarUrl={user.avatarUrl} size="lg" />
                <div>
                  <h3 className="text-sm font-bold text-[#112238]">1. Data Pribadi, Foto Profil &amp; Kontak</h3>
                  <p className="text-xs text-slate-600">
                    {student.name} · NIS <span className="font-mono font-semibold">{student.nis}</span> ·{' '}
                    Kelas {student.className} ({student.major})
                  </p>
                  {!user.avatarUrl?.trim() && (
                    <p className="text-[11px] font-semibold text-[#8C363C] mt-0.5">
                      Foto Profil Formal wajib diunggah agar Jurnal dan CV dapat dibuka.
                    </p>
                  )}
                </div>
              </div>
              {!readOnly && (
                <button
                  type="button"
                  onClick={() => {
                    setPhotoModalTab('avatar');
                    setPhotoModalOpen(true);
                  }}
                  className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg shrink-0 cursor-pointer ${
                    !user.avatarUrl?.trim()
                      ? 'bg-[#7A2F35] hover:bg-[#622429] text-white'
                      : 'bg-[#FAF8F4] hover:bg-[#F2EDE2] text-[#112238] border border-[#D8CEBC]'
                  }`}
                >
                  <Camera className="w-3.5 h-3.5" aria-hidden="true" />
                  {user.avatarUrl?.trim() ? 'Ganti Foto Profil' : 'Unggah Foto Profil *'}
                </button>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Email Login (Terdaftar)
                </label>
                <input
                  type="text"
                  readOnly
                  value={user.email}
                  className="w-full px-3 py-2 text-xs bg-slate-50 text-slate-600 border border-slate-200 rounded-lg"
                />
              </div>
              <div>
                <label htmlFor="cv-phone" className="block text-xs font-semibold text-slate-700 mb-1">
                  No. HP / WhatsApp Siswa <span className="text-red-600">*</span>
                </label>
                <input
                  id="cv-phone"
                  type="tel"
                  required
                  disabled={readOnly}
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="Contoh: 081234567890"
                  className="w-full px-3 py-2 text-xs border border-[#D8CEBC] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#B6862C] disabled:bg-slate-50"
                />
              </div>
              <div>
                <label htmlFor="cv-gender" className="block text-xs font-semibold text-slate-700 mb-1">
                  Jenis Kelamin <span className="text-red-600">*</span>
                </label>
                <select
                  id="cv-gender"
                  required
                  disabled={readOnly}
                  value={gender}
                  onChange={(e) => setGender(e.target.value)}
                  className="w-full px-3 py-2 text-xs bg-white border border-[#D8CEBC] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#B6862C] disabled:bg-slate-50"
                >
                  <option value="">-- Pilih Jenis Kelamin --</option>
                  {STUDENT_GENDER_OPTIONS.map((opt) => (
                    <option key={opt} value={opt}>
                      {opt}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="cv-birth-place" className="block text-xs font-semibold text-slate-700 mb-1">
                  Tempat Lahir <span className="text-red-600">*</span>
                </label>
                <input
                  id="cv-birth-place"
                  type="text"
                  required
                  disabled={readOnly}
                  value={birthPlace}
                  onChange={(e) => setBirthPlace(e.target.value)}
                  placeholder="Contoh: Buleleng"
                  className="w-full px-3 py-2 text-xs border border-[#D8CEBC] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#B6862C] disabled:bg-slate-50"
                />
              </div>
              <div>
                <label htmlFor="cv-birth-date" className="block text-xs font-semibold text-slate-700 mb-1">
                  Tanggal Lahir <span className="text-red-600">*</span>
                </label>
                <input
                  id="cv-birth-date"
                  type="date"
                  required
                  disabled={readOnly}
                  value={birthDate}
                  onChange={(e) => setBirthDate(e.target.value)}
                  className="w-full px-3 py-2 text-xs font-mono border border-[#D8CEBC] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#B6862C] disabled:bg-slate-50"
                />
              </div>
              <div>
                <label htmlFor="cv-religion" className="block text-xs font-semibold text-slate-700 mb-1">
                  Agama <span className="text-red-600">*</span>
                </label>
                <select
                  id="cv-religion"
                  required
                  disabled={readOnly}
                  value={religion}
                  onChange={(e) => setReligion(e.target.value)}
                  className="w-full px-3 py-2 text-xs bg-white border border-[#D8CEBC] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#B6862C] disabled:bg-slate-50"
                >
                  <option value="">-- Pilih Agama --</option>
                  {STUDENT_RELIGION_OPTIONS.map((opt) => (
                    <option key={opt} value={opt}>
                      {opt}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="cv-height" className="block text-xs font-semibold text-slate-700 mb-1">
                  Tinggi Badan (cm) <span className="text-slate-400 font-normal">opsional</span>
                </label>
                <input
                  id="cv-height"
                  type="number"
                  min={100}
                  max={250}
                  disabled={readOnly}
                  value={heightCm}
                  onChange={(e) => setHeightCm(e.target.value)}
                  placeholder="Contoh: 168"
                  className="w-full px-3 py-2 text-xs font-mono border border-[#D8CEBC] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#B6862C] disabled:bg-slate-50"
                />
              </div>
              <div>
                <label htmlFor="cv-weight" className="block text-xs font-semibold text-slate-700 mb-1">
                  Berat Badan (kg) <span className="text-slate-400 font-normal">opsional</span>
                </label>
                <input
                  id="cv-weight"
                  type="number"
                  min={25}
                  max={200}
                  disabled={readOnly}
                  value={weightKg}
                  onChange={(e) => setWeightKg(e.target.value)}
                  placeholder="Contoh: 58"
                  className="w-full px-3 py-2 text-xs font-mono border border-[#D8CEBC] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#B6862C] disabled:bg-slate-50"
                />
              </div>
              <div className="sm:col-span-2 lg:col-span-3">
                <label htmlFor="cv-address" className="block text-xs font-semibold text-slate-700 mb-1">
                  Alamat Lengkap Domisili <span className="text-red-600">*</span>
                </label>
                <textarea
                  id="cv-address"
                  rows={2}
                  required
                  minLength={10}
                  disabled={readOnly}
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  placeholder="Jalan / Banjar Dinas, Desa, Kecamatan, Kabupaten, Kode Pos"
                  className="w-full px-3 py-2 text-xs border border-[#D8CEBC] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#B6862C] disabled:bg-slate-50"
                />
              </div>
            </div>
          </section>

          {/* Section 2: Orang Tua / Wali */}
          <section className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
            <h3 className="text-sm font-bold text-[#112238] pb-2 border-b border-slate-100">
              2. Data Orang Tua / Wali (Kontak Darurat)
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="cv-parent-name" className="block text-xs font-semibold text-slate-700 mb-1">
                  Nama Orang Tua / Wali <span className="text-red-600">*</span>
                </label>
                <input
                  id="cv-parent-name"
                  type="text"
                  required
                  disabled={readOnly}
                  value={parentName}
                  onChange={(e) => setParentName(e.target.value)}
                  placeholder="Nama lengkap ayah/ibu/wali"
                  className="w-full px-3 py-2 text-xs border border-[#D8CEBC] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#B6862C] disabled:bg-slate-50"
                />
              </div>
              <div>
                <label htmlFor="cv-parent-phone" className="block text-xs font-semibold text-slate-700 mb-1">
                  No. HP / WhatsApp Orang Tua / Wali <span className="text-red-600">*</span>
                </label>
                <input
                  id="cv-parent-phone"
                  type="tel"
                  required
                  disabled={readOnly}
                  value={parentPhone}
                  onChange={(e) => setParentPhone(e.target.value)}
                  placeholder="Contoh: 081234567891"
                  className="w-full px-3 py-2 text-xs border border-[#D8CEBC] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#B6862C] disabled:bg-slate-50"
                />
              </div>
            </div>
          </section>

          {/* Section 3: Data Curriculum Vitae */}
          <section className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
            <h3 className="text-sm font-bold text-[#112238] pb-2 border-b border-slate-100">
              3. Ringkasan Diri, Bahasa &amp; Keahlian (Konten Curriculum Vitae)
            </h3>
            <div className="space-y-4">
              <div>
                <label htmlFor="cv-summary" className="block text-xs font-semibold text-slate-700 mb-1">
                  Tentang Saya / Ringkasan Profil (Min. 20 karakter) <span className="text-red-600">*</span>
                </label>
                <textarea
                  id="cv-summary"
                  rows={3}
                  required
                  minLength={20}
                  disabled={readOnly}
                  value={personalSummary}
                  onChange={(e) => setPersonalSummary(e.target.value)}
                  placeholder="Contoh: Siswa Perhotelan yang teliti, ramah, dan terbiasa melayani tamu pada bagian Housekeeping serta Front Office..."
                  className="w-full px-3 py-2 text-xs border border-[#D8CEBC] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#B6862C] disabled:bg-slate-50"
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="cv-languages" className="block text-xs font-semibold text-slate-700 mb-1">
                    Penguasaan Bahasa <span className="text-red-600">*</span>
                  </label>
                  <input
                    id="cv-languages"
                    type="text"
                    required
                    disabled={readOnly}
                    value={languages}
                    onChange={(e) => setLanguages(e.target.value)}
                    placeholder="Contoh: Bahasa Indonesia (Aktif), Bahasa Inggris (Menengah)"
                    className="w-full px-3 py-2 text-xs border border-[#D8CEBC] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#B6862C] disabled:bg-slate-50"
                  />
                </div>
                <div>
                  <label htmlFor="cv-skills" className="block text-xs font-semibold text-slate-700 mb-1">
                    Keahlian / Keterampilan Utama <span className="text-red-600">*</span>
                  </label>
                  <input
                    id="cv-skills"
                    type="text"
                    required
                    disabled={readOnly}
                    value={skills}
                    onChange={(e) => setSkills(e.target.value)}
                    placeholder="Contoh: Making Bed, Table Setup, Handling Guest, Komunikasi Tamu"
                    className="w-full px-3 py-2 text-xs border border-[#D8CEBC] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#B6862C] disabled:bg-slate-50"
                  />
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label htmlFor="cv-certs" className="block text-xs font-semibold text-slate-700 mb-1">
                    Sertifikat / Prestasi <span className="text-slate-400 font-normal">opsional</span>
                  </label>
                  <textarea
                    id="cv-certs"
                    rows={2}
                    disabled={readOnly}
                    value={certifications}
                    onChange={(e) => setCertifications(e.target.value)}
                    placeholder="Sertifikat kompetensi, lomba, kursus"
                    className="w-full px-3 py-2 text-xs border border-[#D8CEBC] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#B6862C] disabled:bg-slate-50"
                  />
                </div>
                <div>
                  <label htmlFor="cv-orgs" className="block text-xs font-semibold text-slate-700 mb-1">
                    Organisasi / Ekskul <span className="text-slate-400 font-normal">opsional</span>
                  </label>
                  <textarea
                    id="cv-orgs"
                    rows={2}
                    disabled={readOnly}
                    value={organizations}
                    onChange={(e) => setOrganizations(e.target.value)}
                    placeholder="OSIS, Pramuka, Klub Bahasa Inggris"
                    className="w-full px-3 py-2 text-xs border border-[#D8CEBC] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#B6862C] disabled:bg-slate-50"
                  />
                </div>
                <div>
                  <label htmlFor="cv-hobbies" className="block text-xs font-semibold text-slate-700 mb-1">
                    Hobi &amp; Minat Karir <span className="text-slate-400 font-normal">opsional</span>
                  </label>
                  <textarea
                    id="cv-hobbies"
                    rows={2}
                    disabled={readOnly}
                    value={hobbies}
                    onChange={(e) => setHobbies(e.target.value)}
                    placeholder="Contoh: F&B Service, Kuliner, Pariwisata"
                    className="w-full px-3 py-2 text-xs border border-[#D8CEBC] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#B6862C] disabled:bg-slate-50"
                  />
                </div>
              </div>
            </div>
          </section>

          {/* Section 4: Media Sosial & Tautan Profesional */}
          <section className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
            <div className="flex items-start justify-between gap-3 pb-2 border-b border-slate-100">
              <div>
                <h3 className="text-sm font-bold text-[#112238] flex items-center gap-1.5">
                  <Share2 className="w-4 h-4 text-[#9A6B16]" aria-hidden="true" />
                  4. Media Sosial &amp; Tautan Profesional
                  <span className="text-[11px] font-medium text-sky-800 bg-sky-50 border border-sky-200 px-2 py-0.5 rounded-full">
                    Disarankan · Opsional
                  </span>
                </h3>
                <p className="text-xs text-slate-600 mt-0.5">
                  Siswa disarankan mengisi link Instagram, TikTok, LinkedIn, atau portofolio lainnya untuk memperkuat CV dan profil industri.
                </p>
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="cv-ig" className="block text-xs font-semibold text-slate-700 mb-1">
                  Link Instagram
                </label>
                <input
                  id="cv-ig"
                  type="url"
                  disabled={readOnly}
                  value={instagramUrl}
                  onChange={(e) => setInstagramUrl(e.target.value)}
                  placeholder="https://instagram.com/username"
                  className="w-full px-3 py-2 text-xs border border-[#D8CEBC] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#B6862C] disabled:bg-slate-50"
                />
              </div>
              <div>
                <label htmlFor="cv-tiktok" className="block text-xs font-semibold text-slate-700 mb-1">
                  Link TikTok
                </label>
                <input
                  id="cv-tiktok"
                  type="url"
                  disabled={readOnly}
                  value={tiktokUrl}
                  onChange={(e) => setTiktokUrl(e.target.value)}
                  placeholder="https://tiktok.com/@username"
                  className="w-full px-3 py-2 text-xs border border-[#D8CEBC] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#B6862C] disabled:bg-slate-50"
                />
              </div>
              <div>
                <label htmlFor="cv-linkedin" className="block text-xs font-semibold text-slate-700 mb-1">
                  Link LinkedIn
                </label>
                <input
                  id="cv-linkedin"
                  type="url"
                  disabled={readOnly}
                  value={linkedinUrl}
                  onChange={(e) => setLinkedinUrl(e.target.value)}
                  placeholder="https://linkedin.com/in/username"
                  className="w-full px-3 py-2 text-xs border border-[#D8CEBC] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#B6862C] disabled:bg-slate-50"
                />
              </div>
              <div>
                <label htmlFor="cv-other-social" className="block text-xs font-semibold text-slate-700 mb-1">
                  Media Sosial / Portofolio Lainnya
                </label>
                <input
                  id="cv-other-social"
                  type="url"
                  disabled={readOnly}
                  value={otherSocialUrl}
                  onChange={(e) => setOtherSocialUrl(e.target.value)}
                  placeholder="https://contoh.com/portofolio"
                  className="w-full px-3 py-2 text-xs border border-[#D8CEBC] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#B6862C] disabled:bg-slate-50"
                />
              </div>
            </div>
          </section>

          {!readOnly && onSave && (
            <div className="flex flex-wrap items-center justify-end gap-3">
              <button
                type="button"
                onClick={() => setSubView('preview')}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 text-xs font-semibold text-[#112238] border border-[#D8CEBC] bg-white hover:bg-[#FAF8F4] rounded-lg min-h-[42px] cursor-pointer"
              >
                {isCvPreviewLocked ? (
                  <Lock className="w-4 h-4 text-amber-700" aria-hidden="true" />
                ) : (
                  <Eye className="w-4 h-4" aria-hidden="true" />
                )}
                Lihat Pratinjau CV
              </button>
              <button
                type="submit"
                disabled={saving}
                className="inline-flex items-center gap-2 px-5 py-2.5 text-xs font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg min-h-[42px] disabled:opacity-60 cursor-pointer"
              >
                <Save className="w-4 h-4" aria-hidden="true" />
                {saving ? 'Menyimpan Data CV...' : 'Simpan Identitas & Data CV'}
              </button>
            </div>
          )}
        </form>
      ) : isCvPreviewLocked ? (
        <div className="rounded-2xl bg-[#FCF7F6] border border-[#E3C9C5] border-l-4 border-l-[#9B3E44] p-6 sm:p-8 space-y-4">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#7A2F35] text-white flex items-center justify-center shrink-0">
              <Lock className="w-5 h-5" aria-hidden="true" />
            </div>
            <div className="space-y-1">
              <h3 className="text-base font-bold text-[#5B272E]">
                Pratinjau &amp; Unduhan CV Diblokir Sementara
              </h3>
              <p className="text-xs text-[#6B3B40] max-w-2xl">
                Lengkapi <strong>Foto Profil Formal</strong> serta seluruh data identitas wajib, lalu
                tekan <strong>Simpan Identitas &amp; Data CV</strong> untuk membuka Pratinjau CV,
                Unduhan PDF, dan menu Lihat Jurnal.
              </p>
            </div>
          </div>
          <div className="bg-white/90 border border-[#E3C9C5] rounded-xl p-4 space-y-2 text-xs">
            <div className="font-bold text-[#5B272E]">
              Belum lengkap ({savedStatus.filledCount}/{savedStatus.totalRequired} terpenuhi):
            </div>
            <ul className="list-disc pl-5 text-[#6B3B40] space-y-0.5">
              {savedStatus.missingFields.map((f) => (
                <li key={f.key}>{f.label}</li>
              ))}
            </ul>
          </div>
          <div className="flex flex-wrap gap-2">
            {!user.avatarUrl?.trim() && (
              <button
                type="button"
                onClick={() => {
                  setPhotoModalTab('avatar');
                  setPhotoModalOpen(true);
                }}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#7A2F35] hover:bg-[#622429] rounded-lg cursor-pointer"
              >
                <Camera className="w-3.5 h-3.5" aria-hidden="true" />
                Unggah Foto Profil
              </button>
            )}
            <button
              type="button"
              onClick={() => setSubView('form')}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#112238] hover:bg-[#1B3352] rounded-lg cursor-pointer"
            >
              Kembali ke Form Identitas
            </button>
          </div>
        </div>
      ) : (
        /* Live Curriculum Vitae Preview Card */
        <article className="bg-white border border-[#E7E0D3] rounded-2xl overflow-hidden shadow-xs">
          <div className="bg-[#112238] text-white px-6 py-6 border-b-4 border-[#C99A3B] flex flex-col sm:flex-row sm:items-center gap-5">
            <UserAvatar name={student.name} avatarUrl={user.avatarUrl} size="xl" />
            <div className="space-y-1 min-w-0">
              <p className="text-[11px] font-bold uppercase tracking-wider text-[#F2D58B]">
                Curriculum Vitae · Program HITS SMKN 1 Kubutambahan
              </p>
              <h3 className="text-2xl font-bold tracking-tight">{student.name}</h3>
              <p className="text-xs text-slate-200">
                Kelas {student.className} · {student.major} · NIS {student.nis}
              </p>
              <p className="text-xs text-slate-300">
                {phone || user.phone || '-'} · {user.email}
              </p>
            </div>
          </div>

          <div className="p-6 space-y-6 text-xs text-slate-700">
            <section>
              <h4 className="text-xs font-bold uppercase tracking-wider text-[#112238] border-b border-[#C99A3B] pb-1 mb-2">
                Tentang Saya
              </h4>
              <p className="leading-relaxed">
                {draftStudentPreview.personalSummary ||
                  'Belum diisi. Lengkapi ringkasan profil untuk memperkenalkan diri Anda kepada hotel/industri.'}
              </p>
            </section>

            <section>
              <h4 className="text-xs font-bold uppercase tracking-wider text-[#112238] border-b border-[#C99A3B] pb-1 mb-2">
                Data Pribadi
              </h4>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-x-6 gap-y-2">
                <div>
                  <span className="text-slate-500">Tempat, Tgl Lahir:</span>{' '}
                  <span className="font-semibold text-slate-900">
                    {[draftStudentPreview.birthPlace, draftStudentPreview.birthDate]
                      .filter(Boolean)
                      .join(', ') || '-'}
                  </span>
                </div>
                <div>
                  <span className="text-slate-500">Jenis Kelamin:</span>{' '}
                  <span className="font-semibold text-slate-900">{draftStudentPreview.gender || '-'}</span>
                </div>
                <div>
                  <span className="text-slate-500">Agama:</span>{' '}
                  <span className="font-semibold text-slate-900">{draftStudentPreview.religion || '-'}</span>
                </div>
                <div>
                  <span className="text-slate-500">Tinggi / Berat:</span>{' '}
                  <span className="font-semibold text-slate-900">
                    {[
                      draftStudentPreview.heightCm ? `${draftStudentPreview.heightCm} cm` : null,
                      draftStudentPreview.weightKg ? `${draftStudentPreview.weightKg} kg` : null,
                    ]
                      .filter(Boolean)
                      .join(' / ') || '-'}
                  </span>
                </div>
                <div>
                  <span className="text-slate-500">Orang Tua / Wali:</span>{' '}
                  <span className="font-semibold text-slate-900">
                    {draftStudentPreview.parentName || '-'}
                    {draftStudentPreview.parentPhone ? ` (${draftStudentPreview.parentPhone})` : ''}
                  </span>
                </div>
                <div className="sm:col-span-2 lg:col-span-3">
                  <span className="text-slate-500">Alamat Domisili:</span>{' '}
                  <span className="font-semibold text-slate-900">{draftStudentPreview.address || '-'}</span>
                </div>
              </div>
            </section>

            <section>
              <h4 className="text-xs font-bold uppercase tracking-wider text-[#112238] border-b border-[#C99A3B] pb-1 mb-2">
                Pengalaman Praktik Kerja Industri (PKL / HITS)
              </h4>
              {sortedPlacements.length === 0 ? (
                <p className="text-slate-500 italic">Belum ada riwayat penempatan praktik industri.</p>
              ) : (
                <div className="space-y-2">
                  {sortedPlacements.map((p) => {
                    const loc = locations.find((l) => l.id === p.locationId);
                    const tch = teachers.find((t) => t.id === p.teacherId);
                    return (
                      <div
                        key={p.id}
                        className="p-3 rounded-lg bg-[#FAF8F4] border border-[#E7E0D3] flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                      >
                        <div>
                          <div className="font-bold text-[#112238]">{loc?.name ?? p.locationId}</div>
                          <div className="text-slate-600">
                            Divisi: {p.assignedDivision || p.shiftName} · Pembimbing: {tch?.name ?? '-'}
                          </div>
                        </div>
                        <div className="text-right font-mono text-[11px] text-slate-700 shrink-0">
                          <div>{p.startDate} s.d. {p.endDate}</div>
                          <div className="font-semibold text-emerald-700">{p.status}</div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>

            <section className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className="p-3 rounded-lg border border-slate-200 bg-slate-50">
                <div className="text-[11px] text-slate-500">Kehadiran</div>
                <div className="text-lg font-bold font-mono text-[#112238]">
                  {attendanceRecords.length > 0 ? `${attendanceSummary.attendancePercentage}%` : '-'}
                </div>
              </div>
              <div className="p-3 rounded-lg border border-slate-200 bg-slate-50">
                <div className="text-[11px] text-slate-500 flex items-center gap-1">
                  <Award className="w-3 h-3 text-[#9A6B16]" aria-hidden="true" /> Nilai Rata-rata
                </div>
                <div className="text-lg font-bold font-mono text-[#112238]">
                  {competencyAverages.count > 0 ? `${competencyAverages.overall}/5` : '-'}
                </div>
              </div>
              <div className="p-3 rounded-lg border border-slate-200 bg-slate-50">
                <div className="text-[11px] text-slate-500">Bintang Jurnal</div>
                <div className="text-lg font-bold font-mono text-amber-700">
                  {starMetrics.totalStars}★
                </div>
              </div>
              <div className="p-3 rounded-lg border border-slate-200 bg-slate-50">
                <div className="text-[11px] text-slate-500">Jurnal Selesai</div>
                <div className="text-lg font-bold font-mono text-blue-800">
                  {starMetrics.completedCount}
                </div>
              </div>
            </section>

            <section className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <h4 className="text-xs font-bold uppercase tracking-wider text-[#112238] border-b border-[#C99A3B] pb-1 mb-2">
                  Bahasa &amp; Keahlian
                </h4>
                <p><span className="font-semibold">Bahasa:</span> {draftStudentPreview.languages || '-'}</p>
                <p className="mt-1"><span className="font-semibold">Keahlian:</span> {draftStudentPreview.skills || '-'}</p>
              </div>
              <div>
                <h4 className="text-xs font-bold uppercase tracking-wider text-[#112238] border-b border-[#C99A3B] pb-1 mb-2">
                  Pengalaman Pendukung
                </h4>
                <p><span className="font-semibold">Sertifikat/Prestasi:</span> {draftStudentPreview.certifications || '-'}</p>
                <p className="mt-1"><span className="font-semibold">Organisasi/Ekskul:</span> {draftStudentPreview.organizations || '-'}</p>
                <p className="mt-1"><span className="font-semibold">Hobi/Minat:</span> {draftStudentPreview.hobbies || '-'}</p>
                {([
                  { label: 'Instagram', url: instagramUrl.trim() || user.instagramUrl?.trim() },
                  { label: 'TikTok', url: tiktokUrl.trim() || user.tiktokUrl?.trim() },
                  { label: 'LinkedIn', url: linkedinUrl.trim() || user.linkedinUrl?.trim() },
                  { label: 'Lainnya', url: otherSocialUrl.trim() || user.otherSocialUrl?.trim() },
                ].filter((s): s is { label: string; url: string } => Boolean(s.url))).length > 0 && (
                  <div className="mt-2 flex flex-wrap gap-2">
                    {[
                      { label: 'Instagram', url: instagramUrl.trim() || user.instagramUrl?.trim() },
                      { label: 'TikTok', url: tiktokUrl.trim() || user.tiktokUrl?.trim() },
                      { label: 'LinkedIn', url: linkedinUrl.trim() || user.linkedinUrl?.trim() },
                      { label: 'Lainnya', url: otherSocialUrl.trim() || user.otherSocialUrl?.trim() },
                    ]
                      .filter((s): s is { label: string; url: string } => Boolean(s.url))
                      .map((s) => (
                        <a
                          key={s.label}
                          href={s.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-sky-50 border border-sky-200 text-sky-900 font-medium hover:underline"
                        >
                          {s.label}
                          <ExternalLink className="w-3 h-3" aria-hidden="true" />
                        </a>
                      ))}
                  </div>
                )}
              </div>
            </section>
          </div>
        </article>
      )}

      {!readOnly && (
        <ProfilePhotoModal
          open={photoModalOpen}
          initialTab={photoModalTab}
          onClose={() => setPhotoModalOpen(false)}
        />
      )}
    </div>
  );
};
