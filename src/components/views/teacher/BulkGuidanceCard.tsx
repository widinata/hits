import React, { useMemo, useState } from 'react';
import { CheckSquare, UserPlus } from 'lucide-react';
import type {
  PracticeLocation,
  Student,
  StudentPlacement,
  Teacher,
} from '../../../domain/types';
import {
  compareTableValues,
  SortableTh,
  type SortDirection,
} from '../../shared/TableControls';
import type { FeedbackBanner } from '../../shared/ToastBanner';

export interface BulkGuidanceCardProps {
  teacher: Teacher | null;
  teachers: Teacher[];
  students: Student[];
  placements: StudentPlacement[];
  locations: PracticeLocation[];
  isReadOnlyArchive: boolean;
  onAssignStudents: (
    studentIds: string[],
    teacherId?: string
  ) => Promise<{ ok: boolean; message: string }>;
  onFeedback: (fb: FeedbackBanner) => void;
}

export const BulkGuidanceCard: React.FC<BulkGuidanceCardProps> = ({
  teacher,
  teachers,
  students,
  placements,
  locations,
  isReadOnlyArchive,
  onAssignStudents,
  onFeedback,
}) => {
  const [claimFilter, setClaimFilter] = useState<'available' | 'all'>('available');
  const [claimSearch, setClaimSearch] = useState('');
  const [selectedClaimIds, setSelectedClaimIds] = useState<string[]>([]);
  const [claimingBusy, setClaimingBusy] = useState(false);
  const [sortKey, setSortKey] = useState('name');
  const [sortDir, setSortDir] = useState<SortDirection>('asc');

  const handleSort = (key: string) => {
    if (sortKey === key) setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
    else {
      setSortKey(key);
      setSortDir('asc');
    }
  };

  const otherStudents = useMemo(
    () => (teacher ? students.filter((s) => s.teacherId !== teacher.id) : students),
    [students, teacher]
  );

  const claimTableStudents = useMemo(() => {
    const base = claimFilter === 'available' ? otherStudents : students;
    const q = claimSearch.trim().toLowerCase();
    const filtered = q
      ? base.filter(
          (s) =>
            s.name.toLowerCase().includes(q) ||
            s.nis.toLowerCase().includes(q) ||
            s.className.toLowerCase().includes(q)
        )
      : [...base];
    return filtered.sort((a, b) => {
      const getVal = (s: Student) => {
        if (sortKey === 'class') return `${s.className} ${s.nis}`;
        if (sortKey === 'teacher') return teachers.find((t) => t.id === s.teacherId)?.name ?? '';
        if (sortKey === 'location') {
          const plc = placements.find((p) => p.studentId === s.id);
          return locations.find((l) => l.id === plc?.locationId)?.name ?? '';
        }
        return s.name;
      };
      return compareTableValues(getVal(a), getVal(b), sortDir);
    });
  }, [claimFilter, otherStudents, students, claimSearch, sortKey, sortDir, teachers, placements, locations]);

  return (
    <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
      <div className="p-4 sm:p-5 border-b border-slate-200 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div>
          <h2 className="text-sm font-bold text-slate-900 inline-flex items-center gap-1.5">
            <CheckSquare className="w-4 h-4 text-emerald-700" aria-hidden="true" />
            Pilih Siswa Bimbingan dari Daftar Tabel (Sistem Centang)
          </h2>
          <p className="text-xs text-slate-600 mt-0.5">
            Centang nama siswa pada tabel di bawah lalu klik tombol hijau untuk memasukkannya ke daftar bimbingan Anda.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex p-0.5 bg-slate-100 rounded-lg text-xs">
            <button
              type="button"
              onClick={() => setClaimFilter('available')}
              className={`px-2.5 py-1 rounded-md font-semibold ${
                claimFilter === 'available' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
              }`}
            >
              Tersedia ({otherStudents.length})
            </button>
            <button
              type="button"
              onClick={() => setClaimFilter('all')}
              className={`px-2.5 py-1 rounded-md font-semibold ${
                claimFilter === 'all' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
              }`}
            >
              Semua Siswa ({students.length})
            </button>
          </div>
          <input
            type="text"
            aria-label="Cari siswa pada tabel bimbingan"
            value={claimSearch}
            onChange={(e) => setClaimSearch(e.target.value)}
            placeholder="Cari nama / NIS / kelas..."
            className="px-3 py-1.5 text-xs border border-slate-300 rounded-lg bg-white min-w-[190px]"
          />
        </div>
      </div>

      <div className="overflow-x-auto max-h-72 overflow-y-auto">
        <table className="w-full text-left border-collapse">
          <thead className="sticky top-0 bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600 z-10">
            <tr>
              <th className="py-2.5 px-4 w-10">
                <input
                  type="checkbox"
                  aria-label="Pilih semua siswa di tabel bimbingan"
                  disabled={isReadOnlyArchive || claimTableStudents.length === 0}
                  checked={
                    claimTableStudents.length > 0 &&
                    claimTableStudents.every((s) => selectedClaimIds.includes(s.id))
                  }
                  onChange={(e) => {
                    if (e.target.checked) {
                      setSelectedClaimIds(claimTableStudents.map((s) => s.id));
                    } else {
                      setSelectedClaimIds([]);
                    }
                  }}
                  className="rounded border-slate-300"
                />
              </th>
              <th className="py-2.5 px-2 w-10 text-center">No</th>
              <SortableTh label="Nama Siswa" sortKey="name" activeSortKey={sortKey} sortDir={sortDir} onSort={handleSort} className="py-2.5 px-3" />
              <SortableTh label="Kelas & NIS" sortKey="class" activeSortKey={sortKey} sortDir={sortDir} onSort={handleSort} className="py-2.5 px-3" />
              <SortableTh label="Pembimbing Saat Ini" sortKey="teacher" activeSortKey={sortKey} sortDir={sortDir} onSort={handleSort} className="py-2.5 px-3" />
              <SortableTh label="Penempatan Praktik" sortKey="location" activeSortKey={sortKey} sortDir={sortDir} onSort={handleSort} className="py-2.5 px-3" />
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 text-xs">
            {claimTableStudents.length === 0 ? (
              <tr>
                <td colSpan={6} className="py-6 px-4 text-center text-slate-500">
                  {otherStudents.length === 0 && claimFilter === 'available'
                    ? 'Seluruh siswa terdaftar sudah masuk dalam bimbingan Anda.'
                    : 'Tidak ada siswa yang sesuai dengan kata kunci pencarian.'}
                </td>
              </tr>
            ) : (
              claimTableStudents.map((s, idx) => {
                const currTch = teachers.find((t) => t.id === s.teacherId);
                const isMine = Boolean(teacher && s.teacherId === teacher.id);
                const plc =
                  placements.find((p) => p.studentId === s.id && p.status === 'Aktif') ??
                  placements.find((p) => p.studentId === s.id);
                const loc = locations.find((l) => l.id === plc?.locationId);
                const checked = selectedClaimIds.includes(s.id);
                return (
                  <tr
                    key={s.id}
                    onClick={() => {
                      if (isReadOnlyArchive) return;
                      setSelectedClaimIds((prev) =>
                        prev.includes(s.id) ? prev.filter((id) => id !== s.id) : [...prev, s.id]
                      );
                    }}
                    className={`cursor-pointer ${checked ? 'bg-emerald-50/70' : 'hover:bg-slate-50'}`}
                  >
                    <td className="py-2.5 px-4" onClick={(e) => e.stopPropagation()}>
                      <input
                        type="checkbox"
                        aria-label={`Centang siswa ${s.name}`}
                        disabled={isReadOnlyArchive}
                        checked={checked}
                        onChange={(e) => {
                          if (e.target.checked) {
                            setSelectedClaimIds((prev) => [...prev, s.id]);
                          } else {
                            setSelectedClaimIds((prev) => prev.filter((id) => id !== s.id));
                          }
                        }}
                        className="rounded border-slate-300"
                      />
                    </td>
                    <td className="py-2.5 px-2 text-center font-mono text-slate-500">{idx + 1}</td>
                    <td className="py-2.5 px-3 font-semibold text-slate-900">{s.name}</td>
                    <td className="py-2.5 px-3 text-slate-600 font-mono">
                      {s.className} · {s.nis}
                    </td>
                    <td className="py-2.5 px-3">
                      {isMine ? (
                        <span className="inline-flex px-2 py-0.5 text-[11px] font-semibold bg-emerald-100 text-emerald-800 rounded-md">
                          Bimbingan Anda
                        </span>
                      ) : currTch ? (
                        <span className="text-slate-700">{currTch.name}</span>
                      ) : (
                        <span className="text-amber-700 font-medium">Belum ada pembimbing</span>
                      )}
                    </td>
                    <td className="py-2.5 px-3 text-slate-600">
                      {loc
                        ? `${loc.name}${plc?.assignedDivision ? ` (${plc.assignedDivision})` : ''}`
                        : 'Belum ditempatkan'}
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      <div className="px-4 py-3 bg-slate-50 border-t border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
        <div className="text-xs text-slate-700">
          <span className="font-semibold text-slate-900">{selectedClaimIds.length}</span> siswa tercentang
          {selectedClaimIds.length > 0 && (
            <button
              type="button"
              onClick={() => setSelectedClaimIds([])}
              className="ml-2 text-blue-700 font-semibold hover:underline"
            >
              Bersihkan Pilihan
            </button>
          )}
        </div>
        <button
          type="button"
          disabled={selectedClaimIds.length === 0 || claimingBusy || isReadOnlyArchive}
          onClick={async () => {
            if (selectedClaimIds.length === 0) return;
            setClaimingBusy(true);
            const res = await onAssignStudents(selectedClaimIds, teacher?.id);
            setClaimingBusy(false);
            onFeedback({ ok: res.ok, message: res.message });
            if (res.ok) setSelectedClaimIds([]);
          }}
          className="inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg whitespace-nowrap min-h-[38px] disabled:opacity-50"
        >
          <UserPlus className="w-3.5 h-3.5" aria-hidden="true" />
          {claimingBusy
            ? 'Menyimpan...'
            : `Tetapkan ${selectedClaimIds.length > 0 ? `${selectedClaimIds.length} ` : ''}Siswa ke Bimbingan Saya`}
        </button>
      </div>
    </section>
  );
};
