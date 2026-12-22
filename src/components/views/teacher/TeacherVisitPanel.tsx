import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Building2,
  CheckCircle2,
  Edit3,
  ExternalLink,
  FileText,
  Link2,
  Printer,
  Trash2,
} from 'lucide-react';
import type { ActionResult } from '../../../context/AppStore';
import {
  buildTeacherVisitObservationRoster,
  sanitizeExternalHttpUrl,
  validatePublicAttachmentLink,
} from '../../../domain/rules';
import type {
  AttendanceRecord,
  PracticeLocation,
  RoleCode,
  Student,
  StudentPlacement,
  Teacher,
  TeacherVisit,
} from '../../../domain/types';
import { ConfirmDialog } from '../../shared/ConfirmDialog';
import { EmptyState } from '../../shared/EmptyState';
import {
  compareTableValues,
  SortableTh,
  TableToolbar,
  type SortDirection,
} from '../../shared/TableControls';
import type { FeedbackBanner } from '../../shared/ToastBanner';

const VISIT_SCORE_OPTIONS = [
  { value: 5, label: '5 — Sangat Baik' },
  { value: 4, label: '4 — Baik' },
  { value: 3, label: '3 — Sedang' },
  { value: 2, label: '2 — Cukup' },
  { value: 1, label: '1 — Kurang' },
];

interface DraftObservationScore {
  disciplineScore: number;
  workAttitudeEthicsScore: number;
  initiativeLearningScore: number;
  competencyPerformanceScore: number;
  note: string;
}

export interface TeacherVisitPanelProps {
  teacher: Teacher | null;
  currentUserRole: RoleCode | undefined;
  locations: PracticeLocation[];
  students: Student[];
  placements: StudentPlacement[];
  attendanceRecords: AttendanceRecord[];
  visits: TeacherVisit[];
  today: string;
  isReadOnlyArchive: boolean;
  onSaveVisit: (input: {
    id?: string;
    locationId: string;
    visitDate?: string;
    adminContactName: string;
    activityDescription: string;
    obstacles: string;
    specialNotes: string;
    adminInterviewSummary: string;
    attachmentName?: string | null;
    attachmentDataUrl?: string | null;
    observations: Array<{
      studentId: string;
      disciplineScore: number;
      workAttitudeEthicsScore: number;
      initiativeLearningScore: number;
      competencyPerformanceScore: number;
      note?: string | null;
    }>;
  }) => Promise<ActionResult>;
  onDeleteVisit: (visitId: string, reason?: string) => Promise<ActionResult>;
  onFeedback: (fb: FeedbackBanner) => void;
}

export const TeacherVisitPanel: React.FC<TeacherVisitPanelProps> = ({
  teacher,
  currentUserRole,
  locations,
  students,
  placements,
  attendanceRecords,
  visits,
  today,
  isReadOnlyArchive,
  onSaveVisit,
  onDeleteVisit,
  onFeedback,
}) => {
  const [rosterSearch, setRosterSearch] = useState('');
  const [rosterSortKey, setRosterSortKey] = useState('name');
  const [rosterSortDir, setRosterSortDir] = useState<SortDirection>('asc');
  const [histSearch, setHistSearch] = useState('');
  const [histSortKey, setHistSortKey] = useState('name');
  const [histSortDir, setHistSortDir] = useState<SortDirection>('asc');
  const defaultLocationId = useMemo(() => {
    if (teacher) {
      const guidedStudentIds = new Set(
        students.filter((s) => s.teacherId === teacher.id).map((s) => s.id)
      );
      const plc = placements.find(
        (p) => p.status === 'Aktif' && guidedStudentIds.has(p.studentId)
      );
      if (plc) return plc.locationId;
    }
    return locations[0]?.id ?? '';
  }, [teacher, students, placements, locations]);

  const [editingVisit, setEditingVisit] = useState<TeacherVisit | null>(null);
  const [locationId, setLocationId] = useState<string>(defaultLocationId);
  const [visitDate, setVisitDate] = useState<string>(today);
  const [adminContactName, setAdminContactName] = useState<string>('');
  const [activityDescription, setActivityDescription] = useState<string>('');
  const [obstacles, setObstacles] = useState<string>('');
  const [specialNotes, setSpecialNotes] = useState<string>('');
  const [adminInterviewSummary, setAdminInterviewSummary] = useState<string>('');
  const [attachmentName, setAttachmentName] = useState<string>('');
  const [attachmentDataUrl, setAttachmentDataUrl] = useState<string | null>(null);
  const [scoresByStudent, setScoresByStudent] = useState<
    Record<string, DraftObservationScore>
  >({});
  const [submitting, setSubmitting] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<TeacherVisit | null>(null);

  useEffect(() => {
    if (!locationId && defaultLocationId) {
      setLocationId(defaultLocationId);
    }
  }, [locationId, defaultLocationId]);

  const roster = useMemo(() => {
    if (!locationId) return [];
    return buildTeacherVisitObservationRoster({
      locationId,
      students,
      placements,
      attendanceRecords,
    });
  }, [locationId, students, placements, attendanceRecords]);

  useEffect(() => {
    setScoresByStudent((prev) => {
      const next: Record<string, DraftObservationScore> = {};
      for (const item of roster) {
        next[item.studentId] = prev[item.studentId] ?? {
          disciplineScore: 4,
          workAttitudeEthicsScore: 4,
          initiativeLearningScore: 4,
          competencyPerformanceScore: 4,
          note: '',
        };
      }
      return next;
    });
  }, [roster]);

  const myVisits = useMemo(() => {
    const filtered =
      currentUserRole === 'super_admin'
        ? visits
        : visits.filter(
            (v) =>
              !teacher ||
              v.teacherId === teacher.id ||
              v.teacherUserId === teacher.userId
          );
    return [...filtered].sort((a, b) => b.visitDate.localeCompare(a.visitDate));
  }, [visits, currentUserRole, teacher]);

  const resetForm = () => {
    setEditingVisit(null);
    setLocationId(defaultLocationId);
    setVisitDate(today);
    setAdminContactName('');
    setActivityDescription('');
    setObstacles('');
    setSpecialNotes('');
    setAdminInterviewSummary('');
    setAttachmentName('');
    setAttachmentDataUrl(null);
    setScoresByStudent({});
  };

  const handleStartEdit = (v: TeacherVisit) => {
    setEditingVisit(v);
    setLocationId(v.locationId);
    setVisitDate(v.visitDate);
    setAdminContactName(v.adminContactName);
    setActivityDescription(v.activityDescription);
    setObstacles(v.obstacles);
    setSpecialNotes(v.specialNotes);
    setAdminInterviewSummary(v.adminInterviewSummary);
    setAttachmentName(v.attachmentName ?? '');
    setAttachmentDataUrl(v.attachmentDataUrl ?? null);
    const map: Record<string, DraftObservationScore> = {};
    for (const obs of v.observations) {
      map[obs.studentId] = {
        disciplineScore: obs.disciplineScore,
        workAttitudeEthicsScore: obs.workAttitudeEthicsScore,
        initiativeLearningScore: obs.initiativeLearningScore,
        competencyPerformanceScore: obs.competencyPerformanceScore,
        note: obs.note ?? '',
      };
    }
    setScoresByStudent(map);
  };

  const updateStudentScore = (
    studentId: string,
    patch: Partial<DraftObservationScore>
  ) => {
    setScoresByStudent((prev) => ({
      ...prev,
      [studentId]: {
        disciplineScore: prev[studentId]?.disciplineScore ?? 4,
        workAttitudeEthicsScore: prev[studentId]?.workAttitudeEthicsScore ?? 4,
        initiativeLearningScore: prev[studentId]?.initiativeLearningScore ?? 4,
        competencyPerformanceScore: prev[studentId]?.competencyPerformanceScore ?? 4,
        note: prev[studentId]?.note ?? '',
        ...patch,
      },
    }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!locationId) {
      onFeedback({ ok: false, message: 'Pilih tempat praktik tujuan kunjungan terlebih dahulu.' });
      return;
    }

    const trimmedUrl = (attachmentDataUrl ?? '').trim();
    const isLegacyDataUrl = trimmedUrl.startsWith('data:');
    if (!isLegacyDataUrl) {
      const linkCheck = validatePublicAttachmentLink(trimmedUrl, {
        required: true,
        label: 'Link bukti foto/dokumen kunjungan (Google Drive / Media Sosial)',
      });
      if (!linkCheck.valid) {
        onFeedback({
          ok: false,
          message:
            linkCheck.error ||
            'Masukkan link Google Drive (akses publik) atau link media sosial bukti kunjungan.',
        });
        return;
      }
    }

    setSubmitting(true);
    const observations = roster.map((item) => {
      const sc = scoresByStudent[item.studentId];
      return {
        studentId: item.studentId,
        disciplineScore: sc?.disciplineScore ?? 4,
        workAttitudeEthicsScore: sc?.workAttitudeEthicsScore ?? 4,
        initiativeLearningScore: sc?.initiativeLearningScore ?? 4,
        competencyPerformanceScore: sc?.competencyPerformanceScore ?? 4,
        note: sc?.note ?? '',
      };
    });

    const safeAttachmentLink =
      attachmentDataUrl && !attachmentDataUrl.startsWith('data:')
        ? sanitizeExternalHttpUrl(attachmentDataUrl).normalized
        : attachmentDataUrl;
    const derivedName =
      attachmentName.trim() ||
      (safeAttachmentLink?.includes('drive.google.com')
        ? 'Bukti Kunjungan (Google Drive)'
        : safeAttachmentLink
        ? 'Bukti Kunjungan (Tautan Publik)'
        : null);

    const res = await onSaveVisit({
      id: editingVisit?.id,
      locationId,
      visitDate,
      adminContactName: adminContactName.trim() || 'Pihak Admin / HRD Industri',
      activityDescription,
      obstacles,
      specialNotes,
      adminInterviewSummary,
      attachmentName: derivedName,
      attachmentDataUrl: safeAttachmentLink,
      observations,
    });
    setSubmitting(false);
    onFeedback({ ok: res.ok, message: res.message });
    if (res.ok) {
      resetForm();
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 print:hidden">
        <div>
          <h1 className="text-xl font-bold text-slate-900">
            Jurnal Kunjungan Industri &amp; Observasi Kualitas Siswa
          </h1>
          <p className="text-sm text-slate-600 mt-0.5">
            Guru pembimbing wajib mengunjungi minimal 1 tempat praktik, mengunggah bukti foto/dokumen, mewawancarai admin industri, dan menilai seluruh siswa praktik saat kunjungan.
          </p>
        </div>
        <button
          type="button"
          onClick={() => window.print()}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-slate-700 border border-slate-300 bg-white hover:bg-slate-50 rounded-lg self-start"
        >
          <Printer className="w-3.5 h-3.5" aria-hidden="true" />
          Cetak Laporan Kunjungan
        </button>
      </div>

      {/* Mandatory Visit Status Banner */}
      {myVisits.length === 0 ? (
        <div className="bg-amber-50 border border-amber-300 rounded-xl p-4 flex items-start gap-3">
          <AlertTriangle className="w-5 h-5 text-amber-700 shrink-0 mt-0.5" aria-hidden="true" />
          <div className="text-xs text-amber-950 space-y-0.5">
            <p className="font-bold text-sm">
              Kewajiban Kunjungan Tempat Praktik Belum Terpenuhi
            </p>
            <p>
              Anda belum mencatat jurnal kunjungan ke tempat praktik. Silakan lakukan kunjungan dan lengkapi formulir di bawah ini beserta unggahan foto/dokumen dan tabel observasi siswa (skala 1–5).
            </p>
          </div>
        </div>
      ) : (
        <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-3.5 flex items-center gap-2.5 text-xs text-emerald-950">
          <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" aria-hidden="true" />
          <span>
            <strong>Kewajiban Kunjungan Terpenuhi:</strong> Anda telah menyimpan{' '}
            <strong>{myVisits.length}</strong> jurnal kunjungan industri.
          </span>
        </div>
      )}

      {/* Visit Journal Form */}
      <section className="bg-white border border-slate-200 rounded-xl p-5 sm:p-6 space-y-4 print:hidden">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Building2 className="w-4 h-4 text-emerald-700" aria-hidden="true" />
            <h2 className="text-base font-bold text-slate-900">
              {editingVisit
                ? `Edit Jurnal Kunjungan (${editingVisit.locationName})`
                : 'Formulir Jurnal Kunjungan & Wawancara Admin'}
            </h2>
          </div>
          {editingVisit && (
            <button
              type="button"
              onClick={resetForm}
              className="text-xs font-semibold text-slate-600 hover:text-slate-900"
            >
              Batal Edit
            </button>
          )}
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label htmlFor="vis-loc" className="block text-xs font-semibold text-slate-700 mb-1">
                Tempat Praktik Dikunjungi
              </label>
              <select
                id="vis-loc"
                value={locationId}
                onChange={(e) => setLocationId(e.target.value)}
                className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white"
              >
                {locations.map((loc) => (
                  <option key={loc.id} value={loc.id}>
                    {loc.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="vis-date" className="block text-xs font-semibold text-slate-700 mb-1">
                Tanggal Kunjungan
              </label>
              <input
                id="vis-date"
                type="date"
                required
                value={visitDate}
                onChange={(e) => setVisitDate(e.target.value)}
                className="w-full px-3 py-2 text-xs font-mono border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label htmlFor="vis-admin" className="block text-xs font-semibold text-slate-700 mb-1">
                Pihak Admin / Mentor Ditemui
              </label>
              <input
                id="vis-admin"
                type="text"
                required
                value={adminContactName}
                onChange={(e) => setAdminContactName(e.target.value)}
                placeholder="Mis. Bapak Made Surya (HRD / Duty Manager)"
                className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
              />
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 space-y-3">
            <div className="flex items-center gap-2">
              <Link2 className="w-4 h-4 text-blue-700 shrink-0" aria-hidden="true" />
              <div>
                <label htmlFor="vis-link" className="block text-xs font-bold text-slate-900">
                  Link Google Drive (Akses Publik) / Link Media Sosial Bukti Kunjungan (Wajib)
                </label>
                <p className="text-[11px] text-slate-600">
                  Simpan foto atau berita acara kunjungan di Google Drive (<em>Siapa saja yang memiliki link</em>) atau media sosial publik, lalu tempel tautannya di bawah agar database tetap ringan.
                </p>
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
              <div className="sm:col-span-8">
                <input
                  id="vis-link"
                  type="url"
                  required={!attachmentDataUrl?.startsWith('data:')}
                  value={attachmentDataUrl?.startsWith('data:') ? '' : attachmentDataUrl ?? ''}
                  onChange={(e) => setAttachmentDataUrl(e.target.value)}
                  placeholder="https://drive.google.com/file/d/.../view?usp=sharing atau link Sosmed"
                  className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white"
                />
              </div>
              <div className="sm:col-span-4">
                <input
                  id="vis-link-name"
                  type="text"
                  aria-label="Label nama bukti kunjungan"
                  value={attachmentName}
                  onChange={(e) => setAttachmentName(e.target.value)}
                  placeholder="Label singkat (mis. Foto Kunjungan Maya Sanur)"
                  className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white"
                />
              </div>
            </div>
            {attachmentDataUrl &&
              !attachmentDataUrl.startsWith('data:') &&
              sanitizeExternalHttpUrl(attachmentDataUrl).normalized && (
                <a
                  href={sanitizeExternalHttpUrl(attachmentDataUrl).normalized!}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-700 hover:underline"
                >
                  <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                  Uji Buka Tautan Bukti Kunjungan
                </a>
              )}
            {attachmentDataUrl && attachmentDataUrl.startsWith('data:image/') && (
              <img
                src={attachmentDataUrl}
                alt="Pratinjau foto kunjungan"
                className="max-h-40 rounded-lg border border-slate-200 object-contain"
              />
            )}
            {attachmentDataUrl && attachmentDataUrl.startsWith('data:application/pdf') && (
              <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-800 bg-blue-50 border border-blue-200 px-3 py-1.5 rounded-lg">
                <FileText className="w-4 h-4" aria-hidden="true" />
                Dokumen PDF lama tersimpan ({attachmentName})
              </div>
            )}
          </div>

          <div>
            <label htmlFor="vis-act" className="block text-xs font-semibold text-slate-700 mb-1">
              Deskripsi Kegiatan Kunjungan (Wajib)
            </label>
            <textarea
              id="vis-act"
              rows={2}
              required
              value={activityDescription}
              onChange={(e) => setActivityDescription(e.target.value)}
              placeholder="Jelaskan agenda supervisi, pengecekan area bertugas siswa, dan koordinasi dengan mentor industri..."
              className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="vis-obs" className="block text-xs font-semibold text-slate-700 mb-1">
                Kendala Selama Kunjungan / Di Tempat Praktik
              </label>
              <textarea
                id="vis-obs"
                rows={2}
                value={obstacles}
                onChange={(e) => setObstacles(e.target.value)}
                placeholder="Kendala siswa atau operasional yang ditemukan..."
                className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label htmlFor="vis-notes" className="block text-xs font-semibold text-slate-700 mb-1">
                Catatan Khusus &amp; Tindak Lanjut
              </label>
              <textarea
                id="vis-notes"
                rows={2}
                value={specialNotes}
                onChange={(e) => setSpecialNotes(e.target.value)}
                placeholder="Catatan khusus pembinaan untuk siswa atau sekolah..."
                className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
              />
            </div>
          </div>

          <div>
            <label htmlFor="vis-int" className="block text-xs font-semibold text-slate-700 mb-1">
              Observasi Umum (Hasil Wawancara Umum dengan Pihak Admin Tempat Praktik)
            </label>
            <textarea
              id="vis-int"
              rows={2}
              required
              value={adminInterviewSummary}
              onChange={(e) => setAdminInterviewSummary(e.target.value)}
              placeholder="Ringkasan masukan umum dari pihak HRD/Admin mengenai kualitas keseluruhan siswa praktik..."
              className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
            />
          </div>

          {/* Full Student Roster Observation Table */}
          <div className="space-y-2 pt-2">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1">
              <h3 className="text-sm font-bold text-slate-900">
                Tabel Observasi Kualitas Seluruh Siswa Praktik di Lokasi Ini ({roster.length} Siswa)
              </h3>
              <span className="text-[11px] text-slate-500">
                Rentang nilai kualitas 1 (Kurang) – 5 (Sangat Baik) berdasarkan hasil wawancara admin &amp; observasi.
              </span>
            </div>

            {roster.length === 0 ? (
              <div className="p-4 bg-slate-50 border border-slate-200 rounded-lg text-xs text-slate-600">
                Belum ada siswa berstatus penempatan Aktif di lokasi ini.
              </div>
            ) : (
              <div className="border border-slate-200 rounded-xl overflow-hidden">
                <TableToolbar
                  compact
                  searchQuery={rosterSearch}
                  onSearchChange={setRosterSearch}
                  sortKey={rosterSortKey}
                  sortDir={rosterSortDir}
                  onSortKeyChange={setRosterSortKey}
                  onToggleSortDir={() => setRosterSortDir((d) => (d === 'asc' ? 'desc' : 'asc'))}
                  sortOptions={[
                    { key: 'name', label: 'Nama Siswa' },
                    { key: 'class', label: 'Kelas / NIS' },
                    { key: 'pos', label: 'Posisi' },
                  ]}
                  filteredCount={roster.filter((item) => {
                    const q = rosterSearch.trim().toLowerCase();
                    if (!q) return true;
                    return [item.studentName, item.className, item.nis, item.lastAttendancePosition].join(' ').toLowerCase().includes(q);
                  }).length}
                  totalCount={roster.length}
                  placeholder="Cari siswa kunjungan..."
                  onReset={() => setRosterSearch('')}
                />
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-semibold text-slate-600">
                        <th className="py-2.5 px-2.5 w-10 text-center">No</th>
                        <SortableTh label="Siswa & Kelas" sortKey="name" activeSortKey={rosterSortKey} sortDir={rosterSortDir} onSort={(k) => { if (rosterSortKey === k) setRosterSortDir((d) => (d === 'asc' ? 'desc' : 'asc')); else { setRosterSortKey(k); setRosterSortDir('asc'); } }} className="py-2.5 px-3" />
                        <SortableTh label="Posisi Terakhir Saat Absen" sortKey="pos" activeSortKey={rosterSortKey} sortDir={rosterSortDir} onSort={(k) => { if (rosterSortKey === k) setRosterSortDir((d) => (d === 'asc' ? 'desc' : 'asc')); else { setRosterSortKey(k); setRosterSortDir('asc'); } }} className="py-2.5 px-3" />
                        <th className="py-2.5 px-2.5 min-w-[130px]">Kedisiplinan (1–5)</th>
                        <th className="py-2.5 px-2.5 min-w-[135px]">Sikap Kerja &amp; Etika</th>
                        <th className="py-2.5 px-2.5 min-w-[140px]">Inisiatif &amp; Kemampuan Belajar</th>
                        <th className="py-2.5 px-2.5 min-w-[145px]">Kesesuaian Kompetensi &amp; Kinerja</th>
                        <th className="py-2.5 px-3 min-w-[150px]">Catatan Siswa</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 text-xs">
                      {[...roster]
                        .filter((item) => {
                          const q = rosterSearch.trim().toLowerCase();
                          if (!q) return true;
                          return [item.studentName, item.className, item.nis, item.lastAttendancePosition].join(' ').toLowerCase().includes(q);
                        })
                        .sort((a, b) => {
                          const val = (it: (typeof roster)[number]) =>
                            rosterSortKey === 'class' ? `${it.className} ${it.nis}` : rosterSortKey === 'pos' ? it.lastAttendancePosition : it.studentName;
                          return compareTableValues(val(a), val(b), rosterSortDir);
                        })
                        .map((item, idx) => {
                        const sc = scoresByStudent[item.studentId] ?? {
                          disciplineScore: 4,
                          workAttitudeEthicsScore: 4,
                          initiativeLearningScore: 4,
                          competencyPerformanceScore: 4,
                          note: '',
                        };
                        return (
                          <tr key={item.studentId} className="hover:bg-slate-50">
                            <td className="py-2.5 px-2.5 text-center font-mono text-slate-500">{idx + 1}</td>
                            <td className="py-2.5 px-3">
                            <div className="font-semibold text-slate-900">{item.studentName}</div>
                            <div className="text-[11px] text-slate-500 font-mono">
                              {item.className} · {item.nis}
                            </div>
                          </td>
                          <td className="py-2.5 px-3">
                            <div className="font-semibold text-slate-800">
                              {item.lastAttendancePosition}
                            </div>
                            <div className="text-[11px] text-slate-500 font-mono">
                              {item.lastAttendanceDate
                                ? `${item.lastAttendanceDate} ${item.lastAttendanceTime ?? ''}`
                                : 'Belum ada catatan absen'}
                            </div>
                          </td>
                          <td className="py-2.5 px-2.5">
                            <select
                              aria-label={`Kedisiplinan ${item.studentName}`}
                              value={sc.disciplineScore}
                              onChange={(e) =>
                                updateStudentScore(item.studentId, {
                                  disciplineScore: Number(e.target.value),
                                })
                              }
                              className="w-full px-2 py-1.5 text-xs border border-slate-300 rounded-lg bg-white"
                            >
                              {VISIT_SCORE_OPTIONS.map((opt) => (
                                <option key={opt.value} value={opt.value}>
                                  {opt.label}
                                </option>
                              ))}
                            </select>
                          </td>
                          <td className="py-2.5 px-2.5">
                            <select
                              aria-label={`Sikap Kerja dan Etika ${item.studentName}`}
                              value={sc.workAttitudeEthicsScore}
                              onChange={(e) =>
                                updateStudentScore(item.studentId, {
                                  workAttitudeEthicsScore: Number(e.target.value),
                                })
                              }
                              className="w-full px-2 py-1.5 text-xs border border-slate-300 rounded-lg bg-white"
                            >
                              {VISIT_SCORE_OPTIONS.map((opt) => (
                                <option key={opt.value} value={opt.value}>
                                  {opt.label}
                                </option>
                              ))}
                            </select>
                          </td>
                          <td className="py-2.5 px-2.5">
                            <select
                              aria-label={`Inisiatif dan Kemampuan Belajar ${item.studentName}`}
                              value={sc.initiativeLearningScore}
                              onChange={(e) =>
                                updateStudentScore(item.studentId, {
                                  initiativeLearningScore: Number(e.target.value),
                                })
                              }
                              className="w-full px-2 py-1.5 text-xs border border-slate-300 rounded-lg bg-white"
                            >
                              {VISIT_SCORE_OPTIONS.map((opt) => (
                                <option key={opt.value} value={opt.value}>
                                  {opt.label}
                                </option>
                              ))}
                            </select>
                          </td>
                          <td className="py-2.5 px-2.5">
                            <select
                              aria-label={`Kesesuaian Kompetensi dan Kinerja ${item.studentName}`}
                              value={sc.competencyPerformanceScore}
                              onChange={(e) =>
                                updateStudentScore(item.studentId, {
                                  competencyPerformanceScore: Number(e.target.value),
                                })
                              }
                              className="w-full px-2 py-1.5 text-xs border border-slate-300 rounded-lg bg-white"
                            >
                              {VISIT_SCORE_OPTIONS.map((opt) => (
                                <option key={opt.value} value={opt.value}>
                                  {opt.label}
                                </option>
                              ))}
                            </select>
                          </td>
                          <td className="py-2.5 px-3">
                            <input
                              type="text"
                              aria-label={`Catatan observasi ${item.studentName}`}
                              value={sc.note}
                              onChange={(e) =>
                                updateStudentScore(item.studentId, { note: e.target.value })
                              }
                              placeholder="Catatan singkat..."
                              className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg"
                            />
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
                </div>
              </div>
            )}
          </div>

          <div className="flex justify-end gap-2 pt-2">
            {editingVisit && (
              <button
                type="button"
                onClick={resetForm}
                className="px-4 py-2 text-xs font-semibold text-slate-700 border border-slate-300 rounded-lg"
              >
                Batal
              </button>
            )}
            <button
              type="submit"
              disabled={submitting || isReadOnlyArchive}
              className="px-5 py-2.5 text-xs font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg disabled:opacity-50"
            >
              {submitting
                ? 'Menyimpan...'
                : editingVisit
                ? 'Simpan Perubahan Kunjungan'
                : 'Simpan Jurnal Kunjungan Industri'}
            </button>
          </div>
        </form>
      </section>

      {/* Saved Visit Journals List */}
      <section className="space-y-4">
        <h2 className="text-base font-bold text-slate-900">
          Riwayat Jurnal Kunjungan ({myVisits.length})
        </h2>
        {myVisits.length === 0 ? (
          <EmptyState
            title="Belum Ada Riwayat Kunjungan"
            description="Jurnal kunjungan industri yang Anda simpan akan tampil lengkap beserta hasil observasi siswa."
          />
        ) : (
          myVisits.map((v) => (
            <article
              key={v.id}
              className="bg-white border border-slate-200 rounded-xl p-5 space-y-4"
            >
              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2">
                <div>
                  <h3 className="text-base font-bold text-slate-900">
                    {v.locationName} ·{' '}
                    <span className="font-mono text-sm text-blue-700">{v.visitDate}</span>
                  </h3>
                  <p className="text-xs text-slate-600 mt-0.5">
                    Guru: {v.teacherName} · Narasumber Admin: {v.adminContactName}
                    {v.attachmentName ? ` · Lampiran: ${v.attachmentName}` : ''}
                  </p>
                </div>
                <div className="flex items-center gap-1.5 print:hidden">
                  <button
                    type="button"
                    disabled={isReadOnlyArchive}
                    onClick={() => handleStartEdit(v)}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-amber-800 border border-amber-300 bg-amber-50 hover:bg-amber-100 rounded-lg disabled:opacity-50"
                  >
                    <Edit3 className="w-3.5 h-3.5" aria-hidden="true" />
                    Edit
                  </button>
                  <button
                    type="button"
                    disabled={isReadOnlyArchive}
                    onClick={() => setDeleteTarget(v)}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-red-700 border border-red-200 bg-red-50 hover:bg-red-100 rounded-lg disabled:opacity-50"
                  >
                    <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                    Hapus
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs text-slate-700">
                <div className="bg-slate-50 rounded-lg p-3 space-y-1.5">
                  <p>
                    <strong className="text-slate-900">Deskripsi Kegiatan:</strong>{' '}
                    {v.activityDescription}
                  </p>
                  <p>
                    <strong className="text-slate-900">Kendala:</strong> {v.obstacles}
                  </p>
                  <p>
                    <strong className="text-slate-900">Catatan Khusus:</strong> {v.specialNotes}
                  </p>
                </div>
                <div className="bg-blue-50/60 border border-blue-100 rounded-lg p-3 space-y-2">
                  <p>
                    <strong className="text-blue-950">Wawancara Umum Admin Industri:</strong>{' '}
                    {v.adminInterviewSummary}
                  </p>
                  {v.attachmentDataUrl &&
                    !v.attachmentDataUrl.startsWith('data:') &&
                    sanitizeExternalHttpUrl(v.attachmentDataUrl).normalized && (
                      <a
                        href={sanitizeExternalHttpUrl(v.attachmentDataUrl).normalized!}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white border border-blue-200 text-xs font-semibold text-blue-700 hover:bg-blue-50"
                      >
                        <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                        Buka Bukti Kunjungan ({v.attachmentName || 'Google Drive / Sosmed'})
                      </a>
                    )}
                  {v.attachmentDataUrl && v.attachmentDataUrl.startsWith('data:image/') && (
                    <img
                      src={v.attachmentDataUrl}
                      alt={`Foto kunjungan ${v.locationName}`}
                      className="max-h-32 rounded-lg border border-slate-200 object-contain"
                    />
                  )}
                  {v.attachmentDataUrl && v.attachmentDataUrl.startsWith('data:application/pdf') && (
                    <a
                      href={v.attachmentDataUrl}
                      download={v.attachmentName || `kunjungan-${v.visitDate}.pdf`}
                      className="inline-flex items-center gap-1.5 font-semibold text-blue-700 hover:underline"
                    >
                      <FileText className="w-3.5 h-3.5" aria-hidden="true" />
                      Unduh Dokumen PDF ({v.attachmentName})
                    </a>
                  )}
                </div>
              </div>

              <div className="border border-slate-200 rounded-lg overflow-hidden">
                <TableToolbar
                  compact
                  searchQuery={histSearch}
                  onSearchChange={setHistSearch}
                  sortKey={histSortKey}
                  sortDir={histSortDir}
                  onSortKeyChange={setHistSortKey}
                  onToggleSortDir={() => setHistSortDir((d) => (d === 'asc' ? 'desc' : 'asc'))}
                  sortOptions={[
                    { key: 'name', label: 'Siswa' },
                    { key: 'discipline', label: 'Disiplin' },
                    { key: 'competency', label: 'Kompetensi' },
                  ]}
                  filteredCount={v.observations.filter((o) => {
                    const q = histSearch.trim().toLowerCase();
                    if (!q) return true;
                    return [o.studentName, o.className, o.lastAttendancePosition, o.note ?? ''].join(' ').toLowerCase().includes(q);
                  }).length}
                  totalCount={v.observations.length}
                  placeholder="Cari observasi siswa..."
                  onReset={() => setHistSearch('')}
                />
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-semibold text-slate-600">
                        <th className="py-2 px-2.5 w-10 text-center">No</th>
                        <SortableTh label="Siswa" sortKey="name" activeSortKey={histSortKey} sortDir={histSortDir} onSort={(k) => { if (histSortKey === k) setHistSortDir((d) => (d === 'asc' ? 'desc' : 'asc')); else { setHistSortKey(k); setHistSortDir('asc'); } }} className="py-2 px-3" />
                        <th className="py-2 px-3">Posisi Terakhir Saat Absen</th>
                        <SortableTh label="Kedisiplinan" sortKey="discipline" activeSortKey={histSortKey} sortDir={histSortDir} onSort={(k) => { if (histSortKey === k) setHistSortDir((d) => (d === 'asc' ? 'desc' : 'asc')); else { setHistSortKey(k); setHistSortDir('asc'); } }} align="center" className="py-2 px-2.5" />
                        <th className="py-2 px-2.5 text-center">Sikap &amp; Etika</th>
                        <th className="py-2 px-2.5 text-center">Inisiatif &amp; Belajar</th>
                        <SortableTh label="Kompetensi & Kinerja" sortKey="competency" activeSortKey={histSortKey} sortDir={histSortDir} onSort={(k) => { if (histSortKey === k) setHistSortDir((d) => (d === 'asc' ? 'desc' : 'asc')); else { setHistSortKey(k); setHistSortDir('asc'); } }} align="center" className="py-2 px-2.5" />
                        <th className="py-2 px-3">Catatan</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {[...v.observations]
                        .filter((o) => {
                          const q = histSearch.trim().toLowerCase();
                          if (!q) return true;
                          return [o.studentName, o.className, o.lastAttendancePosition, o.note ?? ''].join(' ').toLowerCase().includes(q);
                        })
                        .sort((a, b) => {
                          const val = (o: (typeof v.observations)[number]) =>
                            histSortKey === 'discipline' ? o.disciplineScore : histSortKey === 'competency' ? o.competencyPerformanceScore : o.studentName;
                          return compareTableValues(val(a), val(b), histSortDir);
                        })
                        .map((obs, idx) => (
                        <tr key={obs.studentId}>
                          <td className="py-2 px-2.5 text-center font-mono text-slate-500">{idx + 1}</td>
                          <td className="py-2 px-3 font-semibold text-slate-900">
                          {obs.studentName}{' '}
                          <span className="font-normal text-slate-500">({obs.className})</span>
                        </td>
                        <td className="py-2 px-3 text-slate-700">
                          {obs.lastAttendancePosition}
                          {obs.lastAttendanceDate && (
                            <span className="block text-[10px] text-slate-500 font-mono">
                              {obs.lastAttendanceDate} {obs.lastAttendanceTime ?? ''}
                            </span>
                          )}
                        </td>
                        <td className="py-2 px-2.5 text-center font-mono font-bold text-slate-900">
                          {obs.disciplineScore}/5
                        </td>
                        <td className="py-2 px-2.5 text-center font-mono font-bold text-slate-900">
                          {obs.workAttitudeEthicsScore}/5
                        </td>
                        <td className="py-2 px-2.5 text-center font-mono font-bold text-slate-900">
                          {obs.initiativeLearningScore}/5
                        </td>
                        <td className="py-2 px-2.5 text-center font-mono font-bold text-blue-700">
                          {obs.competencyPerformanceScore}/5
                        </td>
                        <td className="py-2 px-3 text-slate-600">{obs.note || '—'}</td>
                      </tr>
                    ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </article>
          ))
        )}
      </section>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        title="Hapus Jurnal Kunjungan Industri"
        message={`Hapus jurnal kunjungan ke ${deleteTarget?.locationName ?? ''} tanggal ${
          deleteTarget?.visitDate ?? ''
        }?`}
        confirmLabel="Ya, Hapus Kunjungan"
        tone="danger"
        withReason
        defaultReason="Dihapus oleh Guru Pembimbing"
        onConfirm={async (reason) => {
          if (!deleteTarget) return;
          const res = await onDeleteVisit(
            deleteTarget.id,
            reason || 'Dihapus oleh Guru Pembimbing'
          );
          onFeedback({ ok: res.ok, message: res.message });
        }}
      />
    </div>
  );
};
