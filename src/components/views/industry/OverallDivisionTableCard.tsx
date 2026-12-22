import React, { useMemo, useState } from 'react';
import { Edit3, Info, Save } from 'lucide-react';
import { HOSPITALITY_TASK_ROLE_PRESETS } from '../../../data/seedData';
import type {
  PracticeLocation,
  Student,
  StudentPlacement,
  Teacher,
} from '../../../domain/types';
import { StatusLabel } from '../../shared/StatusLabel';
import {
  compareTableValues,
  SortableTh,
  type SortDirection,
} from '../../shared/TableControls';
import type { FeedbackBanner } from '../../shared/ToastBanner';

export interface OverallDivisionTableCardProps {
  location: PracticeLocation | null;
  locations: PracticeLocation[];
  students: Student[];
  placements: StudentPlacement[];
  teachers: Teacher[];
  isReadOnlyArchive: boolean;
  onEditPlacement: (plc: StudentPlacement) => void;
  onSaveDivisions: (
    assignments: Array<{ placementId: string; assignedDivision: string }>
  ) => Promise<{ ok: boolean; message: string }>;
  onFeedback: (fb: FeedbackBanner) => void;
}

export const OverallDivisionTableCard: React.FC<OverallDivisionTableCardProps> = ({
  location,
  locations,
  students,
  placements,
  teachers,
  isReadOnlyArchive,
  onEditPlacement,
  onSaveDivisions,
  onFeedback,
}) => {
  const [divisionFilter, setDivisionFilter] = useState<'all' | 'active' | 'pending'>('all');
  const [divisionSearch, setDivisionSearch] = useState('');
  const [divisionDrafts, setDivisionDrafts] = useState<Record<string, string>>({});
  const [savingAllDivisions, setSavingAllDivisions] = useState(false);
  const [savingSinglePlcId, setSavingSinglePlcId] = useState<string | null>(null);
  const [sortKey, setSortKey] = useState('name');
  const [sortDir, setSortDir] = useState<SortDirection>('asc');

  const handleSort = (key: string) => {
    if (sortKey === key) setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
    else {
      setSortKey(key);
      setSortDir('asc');
    }
  };

  // Admin Tempat Praktik hanya melihat siswa yang ditempatkan di lokasi ini
  // (tidak melihat dan tidak dapat menambahkan siswa yang sudah memiliki tempat praktik di lokasi lain).
  const localStudentRows = useMemo(() => {
    return students
      .map((stu) => {
        const activeOrPendingElsewhere = placements.find(
          (p) =>
            p.studentId === stu.id &&
            p.locationId !== location?.id &&
            (p.status === 'Aktif' || p.status === 'Menunggu Validasi Admin')
        );
        if (activeOrPendingElsewhere) return null;

        const localPlc =
          placements.find(
            (p) =>
              p.studentId === stu.id &&
              p.locationId === location?.id &&
              (p.status === 'Aktif' || p.status === 'Menunggu Validasi Admin')
          ) ??
          placements.find(
            (p) => p.studentId === stu.id && p.locationId === location?.id
          ) ??
          null;

        if (!localPlc) return null;

        const plcLoc = locations.find((l) => l.id === localPlc.locationId) ?? location;
        const teacher = teachers.find((t) => t.id === (localPlc.teacherId || stu.teacherId)) ?? null;
        return {
          stu,
          localPlc,
          plcLoc,
          teacher,
        };
      })
      .filter((row): row is NonNullable<typeof row> => Boolean(row))
      .sort((a, b) => a.stu.name.localeCompare(b.stu.name));
  }, [students, placements, locations, teachers, location]);

  const filteredRows = useMemo(() => {
    const q = divisionSearch.trim().toLowerCase();
    const list = localStudentRows.filter((row) => {
      if (divisionFilter === 'active' && row.localPlc.status !== 'Aktif') return false;
      if (
        divisionFilter === 'pending' &&
        row.localPlc.status !== 'Menunggu Validasi Admin'
      ) {
        return false;
      }
      if (!q) return true;
      return (
        row.stu.name.toLowerCase().includes(q) ||
        row.stu.nis.toLowerCase().includes(q) ||
        row.stu.className.toLowerCase().includes(q) ||
        (row.localPlc.assignedDivision ?? '').toLowerCase().includes(q) ||
        row.localPlc.shiftName.toLowerCase().includes(q)
      );
    });
    return list.sort((a, b) => {
      const getVal = (row: (typeof list)[number]) => {
        if (sortKey === 'teacher') return row.teacher?.name ?? '';
        if (sortKey === 'shift') return `${row.localPlc.shiftName} ${row.localPlc.status}`;
        if (sortKey === 'division') return row.localPlc.assignedDivision ?? '';
        return row.stu.name;
      };
      return compareTableValues(getVal(a), getVal(b), sortDir);
    });
  }, [localStudentRows, divisionFilter, divisionSearch, sortKey, sortDir]);

  return (
    <section
      id="overall-student-division-table"
      className="bg-white border border-slate-200 rounded-xl overflow-hidden"
    >
      <div className="p-4 sm:p-5 border-b border-slate-200 flex flex-col xl:flex-row xl:items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-bold text-slate-900">
            Daftar Siswa Praktik Lokasi Ini &amp; Pengaturan Bagian / Divisi serta Shift
          </h2>
          <p className="text-xs text-slate-600 mt-0.5">
            Atur bagian/divisi bertugas dan shift praktik siswa di{' '}
            {location?.name ?? 'lokasi ini'}. Penambahan penempatan siswa baru dilakukan oleh Guru Pembimbing.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex p-0.5 bg-slate-100 rounded-lg text-xs">
            <button
              type="button"
              onClick={() => setDivisionFilter('all')}
              className={`px-2.5 py-1 rounded-md font-semibold ${
                divisionFilter === 'all' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
              }`}
            >
              Semua ({localStudentRows.length})
            </button>
            <button
              type="button"
              onClick={() => setDivisionFilter('active')}
              className={`px-2.5 py-1 rounded-md font-semibold ${
                divisionFilter === 'active' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
              }`}
            >
              Aktif ({localStudentRows.filter((r) => r.localPlc.status === 'Aktif').length})
            </button>
            <button
              type="button"
              onClick={() => setDivisionFilter('pending')}
              className={`px-2.5 py-1 rounded-md font-semibold ${
                divisionFilter === 'pending' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
              }`}
            >
              Menunggu Validasi ({localStudentRows.filter((r) => r.localPlc.status === 'Menunggu Validasi Admin').length})
            </button>
          </div>
          <input
            type="text"
            aria-label="Cari siswa pada tabel divisi lokasi"
            value={divisionSearch}
            onChange={(e) => setDivisionSearch(e.target.value)}
            placeholder="Cari nama / kelas / divisi / shift..."
            className="px-3 py-1.5 text-xs border border-slate-300 rounded-lg bg-white min-w-[200px]"
          />
        </div>
      </div>

      <div className="px-4 py-3 bg-slate-50 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div className="inline-flex items-center gap-1.5 text-xs text-slate-700">
          <Info className="w-3.5 h-3.5 text-blue-700 shrink-0" aria-hidden="true" />
          <span>
            Siswa yang ditempatkan di industri lain disembunyikan otomatis demi isolasi data antar mitra industri.
          </span>
        </div>
        <button
          type="button"
          disabled={!location || savingAllDivisions || isReadOnlyArchive || localStudentRows.length === 0}
          onClick={async () => {
            const localPlacementsToSave = localStudentRows.map((r) => {
              const plc = r.localPlc;
              const draft =
                plc.id in divisionDrafts
                  ? divisionDrafts[plc.id]
                  : (plc.assignedDivision ?? '');
              return {
                placementId: plc.id,
                assignedDivision: draft.trim(),
                isDirty:
                  plc.id in divisionDrafts &&
                  draft.trim() !== (plc.assignedDivision ?? '').trim(),
              };
            });

            const dirtyOnly = localPlacementsToSave.filter((item) => item.isDirty);
            const payload =
              dirtyOnly.length > 0
                ? dirtyOnly
                : localPlacementsToSave.filter((item) => item.assignedDivision.length > 0);

            if (payload.length === 0) {
              onFeedback({
                ok: false,
                message:
                  'Isi kolom bagian / divisi pada minimal 1 siswa di lokasi ini terlebih dahulu.',
              });
              return;
            }

            setSavingAllDivisions(true);
            const res = await onSaveDivisions(
              payload.map(({ placementId, assignedDivision }) => ({
                placementId,
                assignedDivision,
              }))
            );
            setSavingAllDivisions(false);
            onFeedback({ ok: res.ok, message: res.message });
            if (res.ok) {
              setDivisionDrafts((prev) => {
                const next = { ...prev };
                for (const item of payload) {
                  delete next[item.placementId];
                }
                return next;
              });
            }
          }}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg whitespace-nowrap disabled:opacity-50 self-start sm:self-auto"
        >
          <Save className="w-3.5 h-3.5" aria-hidden="true" />
          {savingAllDivisions ? 'Menyimpan...' : 'Simpan Semua Bagian / Divisi'}
        </button>
      </div>

      <div className="overflow-x-auto max-h-[420px] overflow-y-auto">
        <table className="w-full text-left border-collapse">
          <thead className="sticky top-0 bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600 z-10">
            <tr>
              <th className="py-2.5 px-3 w-10 text-center">No</th>
              <SortableTh label="Siswa & Kelas" sortKey="name" activeSortKey={sortKey} sortDir={sortDir} onSort={handleSort} className="py-2.5 px-4" />
              <SortableTh label="Guru Pembimbing" sortKey="teacher" activeSortKey={sortKey} sortDir={sortDir} onSort={handleSort} className="py-2.5 px-3" />
              <SortableTh label="Shift & Status Praktik" sortKey="shift" activeSortKey={sortKey} sortDir={sortDir} onSort={handleSort} className="py-2.5 px-3" />
              <SortableTh label="Kolom Isian Bagian / Divisi Bertugas" sortKey="division" activeSortKey={sortKey} sortDir={sortDir} onSort={handleSort} className="py-2.5 px-3 min-w-[240px]" />
              <th className="py-2.5 px-4 text-right">Aksi</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 text-xs">
            {filteredRows.length === 0 ? (
              <tr>
                <td colSpan={6} className="py-6 px-4 text-center text-slate-500">
                  Belum ada siswa yang ditempatkan di lokasi ini atau sesuai filter saat ini.
                </td>
              </tr>
            ) : (
              filteredRows.map(({ stu, localPlc, plcLoc, teacher }, idx) => {
                const draftVal =
                  localPlc.id in divisionDrafts
                    ? divisionDrafts[localPlc.id]
                    : (localPlc.assignedDivision ?? '');
                return (
                  <tr key={stu.id} className="hover:bg-slate-50">
                    <td className="py-2.5 px-3 text-center font-mono text-slate-500">{idx + 1}</td>
                    <td className="py-2.5 px-4">
                      <div className="font-semibold text-slate-900">{stu.name}</div>
                      <div className="text-[11px] text-slate-500 font-mono">
                        {stu.className} · {stu.nis}
                      </div>
                    </td>
                    <td className="py-2.5 px-3 text-slate-700">
                      {teacher?.name ?? <span className="text-amber-700">Belum ditetapkan</span>}
                    </td>
                    <td className="py-2.5 px-3">
                      <div className="space-y-0.5">
                        <div className="font-medium text-slate-800">
                          {plcLoc?.name ?? localPlc.locationId} ·{' '}
                          <span className="font-mono text-[11px]">
                            {localPlc.shiftName} ({localPlc.checkInStart}–{localPlc.checkOutEnd})
                          </span>
                        </div>
                        <StatusLabel value={localPlc.status} />
                      </div>
                    </td>
                    <td className="py-2.5 px-3">
                      <input
                        type="text"
                        list="ind-division-presets"
                        aria-label={`Bagian bertugas ${stu.name}`}
                        disabled={isReadOnlyArchive}
                        value={draftVal}
                        onChange={(e) =>
                          setDivisionDrafts((prev) => ({
                            ...prev,
                            [localPlc.id]: e.target.value,
                          }))
                        }
                        placeholder="Ketik / pilih divisi (Front Office, Kitchen...)"
                        className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg bg-white focus:border-emerald-600 focus:outline-none"
                      />
                    </td>
                    <td className="py-2.5 px-4 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          disabled={isReadOnlyArchive}
                          onClick={() => onEditPlacement(localPlc)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-amber-800 border border-amber-300 bg-amber-50 hover:bg-amber-100 rounded-lg disabled:opacity-50"
                        >
                          <Edit3 className="w-3 h-3" aria-hidden="true" />
                          Edit Shift / Divisi
                        </button>
                        <button
                          type="button"
                          disabled={savingSinglePlcId === localPlc.id || isReadOnlyArchive}
                          onClick={async () => {
                            setSavingSinglePlcId(localPlc.id);
                            const res = await onSaveDivisions([
                              {
                                placementId: localPlc.id,
                                assignedDivision: draftVal.trim(),
                              },
                            ]);
                            setSavingSinglePlcId(null);
                            onFeedback({ ok: res.ok, message: res.message });
                            if (res.ok) {
                              setDivisionDrafts((prev) => {
                                const next = { ...prev };
                                delete next[localPlc.id];
                                return next;
                              });
                            }
                          }}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg disabled:opacity-50"
                        >
                          <Save className="w-3 h-3" aria-hidden="true" />
                          {savingSinglePlcId === localPlc.id ? '...' : 'Simpan'}
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
      <datalist id="ind-division-presets">
        {HOSPITALITY_TASK_ROLE_PRESETS.map((preset) => (
          <option key={preset} value={preset} />
        ))}
      </datalist>
    </section>
  );
};
