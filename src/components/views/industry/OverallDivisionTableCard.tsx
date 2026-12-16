import React, { useMemo, useState } from 'react';
import { Plus, Save } from 'lucide-react';
import { HOSPITALITY_TASK_ROLE_PRESETS } from '../../../data/seedData';
import type {
  PracticeLocation,
  Student,
  StudentPlacement,
  Teacher,
} from '../../../domain/types';
import { StatusLabel } from '../../shared/StatusLabel';
import type { FeedbackBanner } from '../../shared/ToastBanner';

export interface OverallDivisionTableCardProps {
  location: PracticeLocation | null;
  locations: PracticeLocation[];
  students: Student[];
  placements: StudentPlacement[];
  teachers: Teacher[];
  isReadOnlyArchive: boolean;
  selectedStudentIds: string[];
  onChangeSelectedStudentIds: React.Dispatch<React.SetStateAction<string[]>>;
  onOpenBulkPlace: () => void;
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
  selectedStudentIds,
  onChangeSelectedStudentIds,
  onOpenBulkPlace,
  onSaveDivisions,
  onFeedback,
}) => {
  const [divisionFilter, setDivisionFilter] = useState<'all' | 'local' | 'unplaced'>('all');
  const [divisionSearch, setDivisionSearch] = useState('');
  const [divisionDrafts, setDivisionDrafts] = useState<Record<string, string>>({});
  const [savingAllDivisions, setSavingAllDivisions] = useState(false);
  const [savingSinglePlcId, setSavingSinglePlcId] = useState<string | null>(null);

  const overallStudentRows = useMemo(() => {
    return students
      .map((stu) => {
        const activePlc =
          placements.find(
            (p) =>
              p.studentId === stu.id &&
              (p.status === 'Aktif' || p.status === 'Menunggu Validasi Admin')
          ) ??
          placements.find((p) => p.studentId === stu.id) ??
          null;
        const plcLoc = activePlc
          ? locations.find((l) => l.id === activePlc.locationId) ?? null
          : null;
        const teacher = teachers.find((t) => t.id === stu.teacherId) ?? null;
        const isLocal = Boolean(location && activePlc?.locationId === location.id);
        const isPlacedElsewhere = Boolean(
          activePlc &&
            activePlc.locationId !== location?.id &&
            (activePlc.status === 'Aktif' || activePlc.status === 'Menunggu Validasi Admin')
        );
        const canPlaceHere = Boolean(location && !isLocal && !isPlacedElsewhere);
        return {
          stu,
          activePlc,
          plcLoc,
          teacher,
          isLocal,
          isPlacedElsewhere,
          canPlaceHere,
        };
      })
      .sort((a, b) => {
        if (a.isLocal !== b.isLocal) return a.isLocal ? -1 : 1;
        if (a.canPlaceHere !== b.canPlaceHere) return a.canPlaceHere ? -1 : 1;
        return a.stu.name.localeCompare(b.stu.name);
      });
  }, [students, placements, locations, teachers, location]);

  const filteredOverallRows = useMemo(() => {
    const q = divisionSearch.trim().toLowerCase();
    return overallStudentRows.filter((row) => {
      if (divisionFilter === 'local' && !row.isLocal) return false;
      if (divisionFilter === 'unplaced' && row.activePlc) return false;
      if (!q) return true;
      return (
        row.stu.name.toLowerCase().includes(q) ||
        row.stu.nis.toLowerCase().includes(q) ||
        row.stu.className.toLowerCase().includes(q) ||
        (row.plcLoc?.name ?? '').toLowerCase().includes(q) ||
        (row.activePlc?.assignedDivision ?? '').toLowerCase().includes(q)
      );
    });
  }, [overallStudentRows, divisionFilter, divisionSearch]);

  const eligibleForCheck = useMemo(
    () => filteredOverallRows.filter((r) => r.canPlaceHere),
    [filteredOverallRows]
  );

  return (
    <section
      id="overall-student-division-table"
      className="bg-white border border-slate-200 rounded-xl overflow-hidden"
    >
      <div className="p-4 sm:p-5 border-b border-slate-200 flex flex-col xl:flex-row xl:items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-bold text-slate-900">
            Tabel Keseluruhan Siswa &amp; Penempatan Bagian / Divisi
          </h2>
          <p className="text-xs text-slate-600 mt-0.5">
            Isi kolom bagian/divisi bertugas untuk setiap siswa di lokasi Anda, atau centang siswa yang belum ditempatkan untuk penempatan langsung ke{' '}
            {location?.name ?? 'lokasi ini'}.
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
              Semua ({overallStudentRows.length})
            </button>
            <button
              type="button"
              onClick={() => setDivisionFilter('local')}
              className={`px-2.5 py-1 rounded-md font-semibold ${
                divisionFilter === 'local' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
              }`}
            >
              Di Lokasi Ini ({overallStudentRows.filter((r) => r.isLocal).length})
            </button>
            <button
              type="button"
              onClick={() => setDivisionFilter('unplaced')}
              className={`px-2.5 py-1 rounded-md font-semibold ${
                divisionFilter === 'unplaced' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
              }`}
            >
              Belum Ditempatkan ({overallStudentRows.filter((r) => !r.activePlc).length})
            </button>
          </div>
          <input
            type="text"
            aria-label="Cari siswa pada tabel keseluruhan"
            value={divisionSearch}
            onChange={(e) => setDivisionSearch(e.target.value)}
            placeholder="Cari nama / kelas / divisi..."
            className="px-3 py-1.5 text-xs border border-slate-300 rounded-lg bg-white min-w-[190px]"
          />
        </div>
      </div>

      <div className="px-4 py-3 bg-slate-50 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div className="text-xs text-slate-700">
          <span className="font-semibold text-slate-900">{selectedStudentIds.length}</span> siswa tercentang untuk penempatan di{' '}
          {location?.name ?? 'lokasi ini'}
          {selectedStudentIds.length > 0 && (
            <button
              type="button"
              onClick={() => onChangeSelectedStudentIds([])}
              className="ml-2 text-blue-700 font-semibold hover:underline"
            >
              Bersihkan
            </button>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={!location || selectedStudentIds.length === 0 || isReadOnlyArchive}
            onClick={onOpenBulkPlace}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg whitespace-nowrap disabled:opacity-50"
          >
            <Plus className="w-3.5 h-3.5" aria-hidden="true" />
            Tempatkan {selectedStudentIds.length} Siswa Tercentang
          </button>
          <button
            type="button"
            disabled={!location || savingAllDivisions || isReadOnlyArchive}
            onClick={async () => {
              const localPlacementsToSave = overallStudentRows
                .filter((r) => r.isLocal && r.activePlc)
                .map((r) => {
                  const plc = r.activePlc!;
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
                    'Isi kolom bagian / divisi pada minimal 1 siswa yang ditempatkan di lokasi ini terlebih dahulu.',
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
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg whitespace-nowrap disabled:opacity-50"
          >
            <Save className="w-3.5 h-3.5" aria-hidden="true" />
            {savingAllDivisions ? 'Menyimpan...' : 'Simpan Semua Bagian / Divisi'}
          </button>
        </div>
      </div>

      <div className="overflow-x-auto max-h-[420px] overflow-y-auto">
        <table className="w-full text-left border-collapse">
          <thead className="sticky top-0 bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600 z-10">
            <tr>
              <th className="py-2.5 px-4 w-10">
                <input
                  type="checkbox"
                  aria-label="Pilih semua siswa yang dapat ditempatkan di lokasi ini"
                  disabled={isReadOnlyArchive || !location || eligibleForCheck.length === 0}
                  checked={
                    eligibleForCheck.length > 0 &&
                    eligibleForCheck.every((r) => selectedStudentIds.includes(r.stu.id))
                  }
                  onChange={(e) => {
                    const eligibleIds = eligibleForCheck.map((r) => r.stu.id);
                    onChangeSelectedStudentIds(e.target.checked ? eligibleIds : []);
                  }}
                  className="rounded border-slate-300"
                />
              </th>
              <th className="py-2.5 px-3">Siswa &amp; Kelas</th>
              <th className="py-2.5 px-3">Guru Pembimbing</th>
              <th className="py-2.5 px-3">Lokasi &amp; Status Praktik</th>
              <th className="py-2.5 px-3 min-w-[240px]">Kolom Isian Bagian / Divisi Bertugas</th>
              <th className="py-2.5 px-4 text-right">Aksi</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 text-xs">
            {filteredOverallRows.length === 0 ? (
              <tr>
                <td colSpan={6} className="py-6 px-4 text-center text-slate-500">
                  Tidak ada siswa yang sesuai dengan filter saat ini.
                </td>
              </tr>
            ) : (
              filteredOverallRows.map(
                ({ stu, activePlc, plcLoc, teacher, isLocal, isPlacedElsewhere, canPlaceHere }) => {
                  const checked = selectedStudentIds.includes(stu.id);
                  const draftVal = activePlc
                    ? activePlc.id in divisionDrafts
                      ? divisionDrafts[activePlc.id]
                      : (activePlc.assignedDivision ?? '')
                    : '';
                  return (
                    <tr
                      key={stu.id}
                      className={
                        checked
                          ? 'bg-emerald-50/70'
                          : isLocal
                            ? 'hover:bg-slate-50'
                            : 'bg-slate-50/40 hover:bg-slate-50'
                      }
                    >
                      <td className="py-2.5 px-4">
                        <input
                          type="checkbox"
                          aria-label={`Centang penempatan siswa ${stu.name}`}
                          disabled={!canPlaceHere || isReadOnlyArchive}
                          checked={checked}
                          onChange={(e) => {
                            if (e.target.checked) {
                              onChangeSelectedStudentIds((prev) => [...prev, stu.id]);
                            } else {
                              onChangeSelectedStudentIds((prev) =>
                                prev.filter((id) => id !== stu.id)
                              );
                            }
                          }}
                          className="rounded border-slate-300 disabled:opacity-40"
                        />
                      </td>
                      <td className="py-2.5 px-3">
                        <div className="font-semibold text-slate-900">{stu.name}</div>
                        <div className="text-[11px] text-slate-500 font-mono">
                          {stu.className} · {stu.nis}
                        </div>
                      </td>
                      <td className="py-2.5 px-3 text-slate-700">
                        {teacher?.name ?? <span className="text-amber-700">Belum ditetapkan</span>}
                      </td>
                      <td className="py-2.5 px-3">
                        {activePlc ? (
                          <div className="space-y-0.5">
                            <div className="font-medium text-slate-800">
                              {plcLoc?.name ?? activePlc.locationId}
                            </div>
                            <StatusLabel value={activePlc.status} />
                          </div>
                        ) : (
                          <span className="text-slate-500">Belum ditempatkan</span>
                        )}
                      </td>
                      <td className="py-2.5 px-3">
                        {isLocal && activePlc ? (
                          <input
                            type="text"
                            list="ind-division-presets"
                            aria-label={`Bagian bertugas ${stu.name}`}
                            disabled={isReadOnlyArchive}
                            value={draftVal}
                            onChange={(e) =>
                              setDivisionDrafts((prev) => ({
                                ...prev,
                                [activePlc.id]: e.target.value,
                              }))
                            }
                            placeholder="Ketik / pilih divisi (Front Office, Kitchen...)"
                            className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg bg-white focus:border-emerald-600 focus:outline-none"
                          />
                        ) : isPlacedElsewhere ? (
                          <span className="text-[11px] text-slate-500">
                            {activePlc?.assignedDivision
                              ? `Divisi: ${activePlc.assignedDivision} (lokasi lain)`
                              : 'Aktif di tempat praktik lain'}
                          </span>
                        ) : (
                          <span className="text-[11px] text-slate-500">
                            Centang siswa lalu klik Tempatkan untuk mengisi bagian
                          </span>
                        )}
                      </td>
                      <td className="py-2.5 px-4 text-right whitespace-nowrap">
                        {isLocal && activePlc ? (
                          <button
                            type="button"
                            disabled={savingSinglePlcId === activePlc.id || isReadOnlyArchive}
                            onClick={async () => {
                              setSavingSinglePlcId(activePlc.id);
                              const res = await onSaveDivisions([
                                {
                                  placementId: activePlc.id,
                                  assignedDivision: draftVal.trim(),
                                },
                              ]);
                              setSavingSinglePlcId(null);
                              onFeedback({ ok: res.ok, message: res.message });
                              if (res.ok) {
                                setDivisionDrafts((prev) => {
                                  const next = { ...prev };
                                  delete next[activePlc.id];
                                  return next;
                                });
                              }
                            }}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg disabled:opacity-50"
                          >
                            <Save className="w-3 h-3" aria-hidden="true" />
                            {savingSinglePlcId === activePlc.id ? '...' : 'Simpan'}
                          </button>
                        ) : canPlaceHere ? (
                          <button
                            type="button"
                            disabled={isReadOnlyArchive}
                            onClick={() => {
                              onChangeSelectedStudentIds([stu.id]);
                              onOpenBulkPlace();
                            }}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg disabled:opacity-50"
                          >
                            <Plus className="w-3 h-3" aria-hidden="true" />
                            Tempatkan
                          </button>
                        ) : (
                          <span className="text-[11px] text-slate-400">—</span>
                        )}
                      </td>
                    </tr>
                  );
                }
              )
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
