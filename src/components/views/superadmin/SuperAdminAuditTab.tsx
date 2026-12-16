import React, { useMemo, useState } from 'react';
import { Download, FileSpreadsheet, Flag, Shield } from 'lucide-react';
import { formatCsvExport, formatExcelHtmlExport } from '../../../domain/rules';
import type { ActivityLog, LoginLog } from '../../../domain/types';
import { StatusLabel } from '../../shared/StatusLabel';
import type { FeedbackBanner } from '../../shared/ToastBanner';

export interface SuperAdminAuditTabProps {
  activityLogs: ActivityLog[];
  loginLogs: LoginLog[];
  today: string;
  onFeedback: (fb: FeedbackBanner) => void;
}

export const SuperAdminAuditTab: React.FC<SuperAdminAuditTabProps> = ({
  activityLogs,
  loginLogs,
  today,
  onFeedback,
}) => {
  const [auditQuery, setAuditQuery] = useState('');
  const [auditModule, setAuditModule] = useState('all');
  const [onlyFlagged, setOnlyFlagged] = useState(false);

  const filteredLogs = useMemo(() => {
    return activityLogs.filter((l) => {
      if (auditModule !== 'all' && l.module !== auditModule) return false;
      if (onlyFlagged && !l.isFlagged) return false;
      if (!auditQuery.trim()) return true;
      const q = auditQuery.toLowerCase();
      return (
        l.userName.toLowerCase().includes(q) ||
        l.action.toLowerCase().includes(q) ||
        l.recordId.toLowerCase().includes(q) ||
        (l.afterData ?? '').toLowerCase().includes(q) ||
        (l.beforeData ?? '').toLowerCase().includes(q)
      );
    });
  }, [activityLogs, auditModule, auditQuery, onlyFlagged]);

  const handleExportAuditCsv = () => {
    const headers = [
      'Waktu Server',
      'Nama Aktor',
      'Role',
      'Modul',
      'Aksi',
      'ID Record',
      'Data Sebelum',
      'Data Sesudah',
      'Alasan',
      'Ditandai',
    ];
    const rows = filteredLogs.map((l) => [
      l.timestamp.replace('T', ' '),
      l.userName,
      l.userRole,
      l.module,
      l.action,
      l.recordId,
      l.beforeData ?? '-',
      l.afterData ?? '-',
      l.reason ?? '-',
      l.isFlagged ? l.flagLabel || 'Ya' : 'Tidak',
    ]);
    const csv = formatCsvExport(headers, rows);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `audit-log-hits-${today}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    onFeedback({
      ok: true,
      message: `${filteredLogs.length} catatan audit berhasil diekspor ke CSV.`,
    });
  };

  const handleExportAuditExcel = () => {
    const headers = [
      'Waktu Server',
      'Nama Aktor',
      'Role',
      'Modul',
      'Aksi',
      'ID Record',
      'Data Sebelum',
      'Data Sesudah',
      'Alasan',
      'Status Penanda',
    ];
    const rows = filteredLogs.map((l) => [
      l.timestamp.replace('T', ' '),
      l.userName,
      l.userRole,
      l.module,
      l.action,
      l.recordId,
      l.beforeData ?? '-',
      l.afterData ?? '-',
      l.reason ?? '-',
      l.isFlagged ? l.flagLabel || 'Ditandai' : 'Normal',
    ]);
    const html = formatExcelHtmlExport({
      title: 'LAPORAN AUDIT TRAIL AKTIVITAS SIMAPRAKTIK HITS',
      subtitle: 'SMK Negeri 1 Kubutambahan · Catatan Perubahan Penempatan, Jadwal & Verifikasi',
      metaLines: [
        `Filter Modul: ${auditModule === 'all' ? 'Semua Modul' : auditModule} · Total Catatan: ${filteredLogs.length} · Diekspor: ${today}`,
      ],
      headers,
      rows,
    });
    const blob = new Blob([html], { type: 'application/vnd.ms-excel;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `audit-log-hits-${today}.xls`;
    a.click();
    URL.revokeObjectURL(url);
    onFeedback({
      ok: true,
      message: `${filteredLogs.length} catatan audit berhasil diekspor ke Excel (.xls).`,
    });
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-900">
            Audit Trail &amp; Riwayat Login
          </h1>
          <p className="text-sm text-slate-600 mt-0.5">
            Log aktivitas bersifat permanen (append-only) dan mencatat perubahan penempatan, jadwal, dan verifikasi.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleExportAuditCsv}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-blue-800 border border-blue-200 bg-blue-50 hover:bg-blue-100 rounded-lg"
          >
            <Download className="w-3.5 h-3.5" aria-hidden="true" />
            Unduh CSV Audit
          </button>
          <button
            type="button"
            onClick={handleExportAuditExcel}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg"
          >
            <FileSpreadsheet className="w-3.5 h-3.5" aria-hidden="true" />
            Unduh Excel Audit
          </button>
          <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-700 pl-1">
            <Shield className="w-4 h-4 text-blue-700" aria-hidden="true" />
            Audit Immutability Aktif
          </span>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 bg-white border border-slate-200 rounded-xl p-4 items-end">
        <div>
          <label htmlFor="aud-q" className="block text-xs font-semibold text-slate-700 mb-1">
            Cari Pengguna / Aksi / ID Record
          </label>
          <input
            id="aud-q"
            type="text"
            value={auditQuery}
            onChange={(e) => setAuditQuery(e.target.value)}
            placeholder="Contoh: Validasi, Shift, Raka..."
            className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
          />
        </div>
        <div>
          <label htmlFor="aud-mod" className="block text-xs font-semibold text-slate-700 mb-1">
            Filter Modul
          </label>
          <select
            id="aud-mod"
            value={auditModule}
            onChange={(e) => setAuditModule(e.target.value)}
            className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white"
          >
            <option value="all">Semua Modul</option>
            {[
              'Akun',
              'Pengguna',
              'Role',
              'Penempatan',
              'Jadwal',
              'Absensi',
              'Validasi',
              'Izin',
              'Sakit',
              'Jurnal',
              'Guru',
              'Warning',
              'Sistem',
            ].map((m) => (
              <option key={m} value={m}>
                {m}
              </option>
            ))}
          </select>
        </div>
        <label className="flex items-center gap-2 px-3 py-2 border border-amber-200 bg-amber-50/70 rounded-lg cursor-pointer text-xs font-semibold text-amber-900">
          <input
            type="checkbox"
            checked={onlyFlagged}
            onChange={(e) => setOnlyFlagged(e.target.checked)}
            className="w-4 h-4 accent-amber-700"
          />
          <Flag className="w-3.5 h-3.5 text-amber-700 shrink-0" aria-hidden="true" />
          Hanya Histori Ditandai ({activityLogs.filter((l) => l.isFlagged).length})
        </label>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                <th className="py-3 px-4">Waktu Server</th>
                <th className="py-3 px-4">Aktor &amp; Role</th>
                <th className="py-3 px-4">Modul · Aksi</th>
                <th className="py-3 px-4">Perubahan (Sebelum → Sesudah)</th>
                <th className="py-3 px-4">Alasan</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {filteredLogs.map((log) => (
                <tr
                  key={log.id}
                  className={`align-top ${
                    log.isFlagged ? 'bg-amber-50/60 hover:bg-amber-50' : 'hover:bg-slate-50'
                  }`}
                >
                  <td className="py-3 px-4 font-mono tabular-nums text-slate-700 whitespace-nowrap">
                    {log.timestamp.replace('T', ' ')}
                  </td>
                  <td className="py-3 px-4">
                    <div className="font-semibold text-slate-900">{log.userName}</div>
                    <div className="text-slate-500">
                      {log.userRole} · {log.ipAddress}
                    </div>
                  </td>
                  <td className="py-3 px-4">
                    <div className="font-semibold text-slate-900">
                      {log.module} · {log.action}
                    </div>
                    <div className="font-mono text-slate-500">ID: {log.recordId}</div>
                    {log.isFlagged && (
                      <span className="mt-1 inline-flex items-center gap-1 px-2 py-0.5 rounded bg-amber-100 text-amber-900 font-semibold text-[11px]">
                        <Flag className="w-3 h-3" aria-hidden="true" />
                        {log.flagLabel || 'Ditandai'}
                      </span>
                    )}
                  </td>
                  <td className="py-3 px-4 text-slate-700 max-w-xs">
                    {log.beforeData && (
                      <span className="block text-slate-500">
                        Sebelum: {log.beforeData}
                      </span>
                    )}
                    {log.afterData && (
                      <span className="block text-slate-900 font-medium">
                        Sesudah: {log.afterData}
                      </span>
                    )}
                  </td>
                  <td className="py-3 px-4 text-slate-600 max-w-xs">{log.reason}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <section className="bg-white border border-slate-200 rounded-xl p-5">
        <h2 className="text-base font-semibold text-slate-900 mb-3">
          Riwayat Login &amp; Percobaan Gagal
        </h2>
        <div className="divide-y divide-slate-100 text-xs">
          {loginLogs.map((lin) => (
            <div
              key={lin.id}
              className="py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
            >
              <div>
                <span className="font-mono tabular-nums text-slate-600 mr-2">
                  {lin.timestamp.replace('T', ' ')}
                </span>
                <span className="font-semibold text-slate-900">{lin.email}</span>
                <span className="text-slate-600">
                  {' '}
                  · {lin.device} ({lin.ipAddress}) · {lin.note}
                </span>
              </div>
              <StatusLabel value={lin.status} />
            </div>
          ))}
        </div>
      </section>
    </div>
  );
};
