import React, { useMemo, useState } from 'react';
import {
  BookOpen,
  Compass,
  Download,
  Edit3,
  Flag,
  History,
  Home,
  MapPin,
  Plus,
  RotateCcw,
  Settings,
  Shield,
  Users,
} from 'lucide-react';
import { useAppStore } from '../../context/AppStore';
import type { RoleCode, StudentPlacement, SystemSettings } from '../../domain/types';
import { LayoutShell, type NavDestination } from '../LayoutShell';
import { AcademicYearBackupPanel } from '../shared/AcademicYearBackupPanel';
import { AttendanceJournalChartsPanel } from '../shared/AttendanceJournalChartsPanel';
import { JournalRecapPanel } from '../shared/JournalRecapPanel';
import { Modal } from '../shared/Modal';
import { NotificationAlertPanel } from '../shared/NotificationAlertPanel';
import { PlacementEditModal } from '../shared/PlacementEditModal';
import { RoleTutorialAndMindMapPage } from '../shared/RoleTutorialAndMindMapPage';
import { ScheduleManagerPanel } from '../shared/ScheduleManagerPanel';
import { StatusLabel } from '../shared/StatusLabel';
import { ToastBanner, type FeedbackBanner } from '../shared/ToastBanner';
import { UserAvatar } from '../shared/UserAvatar';

export const SuperAdminWorkspace: React.FC = () => {
  const {
    db,
    currentUser,
    today,
    createUserBySuperAdmin,
    updateUserAccountStatus,
    changeUserRole,
    resetUserPassword,
    savePracticeLocation,
    updateSystemSettings,
    resetDemoDatabase,
  } = useAppStore();

  const [activeTab, setActiveTab] = useState<string>('dashboard');
  const [feedback, setFeedback] = useState<FeedbackBanner | null>(null);

  const pendingApprovals = useMemo(
    () => db.users.filter((u) => u.status === 'pending_approval'),
    [db.users]
  );

  // User approval / bind location state
  const [bindLocMap, setBindLocMap] = useState<Record<string, string>>({});

  // User directory filters & create modal state
  const [userRoleFilter, setUserRoleFilter] = useState<string>('all');
  const [userModalOpen, setUserModalOpen] = useState(false);
  const [newUserRole, setNewUserRole] = useState<'siswa' | 'guru' | 'admin_industri'>('siswa');
  const [newUserName, setNewUserName] = useState('');
  const [newUserEmail, setNewUserEmail] = useState('');
  const [newUserPhone, setNewUserPhone] = useState('081234567890');
  const [newUserIdNo, setNewUserIdNo] = useState('');
  const [newUserPass, setNewUserPass] = useState('demo123');
  const [newStuClass, setNewStuClass] = useState('XI Perhotelan 1');
  const [newStuTeacherId, setNewStuTeacherId] = useState(db.teachers[0]?.id ?? '');
  const [newTeacherDept, setNewTeacherDept] = useState('Perhotelan (HITS)');
  const [newAdminLocId, setNewAdminLocId] = useState(db.practiceLocations[0]?.id ?? '');
  const [newAdminPos, setNewAdminPos] = useState('Duty Manager / Pembimbing Lapangan');

  // Location modal state
  const [locModalOpen, setLocModalOpen] = useState(false);
  const [locName, setLocName] = useState('');
  const [locSector, setLocSector] = useState('Perhotelan & Hospitality');
  const [locAddress, setLocAddress] = useState('');
  const [locLat, setLocLat] = useState('-8.694520');
  const [locLng, setLocLng] = useState('115.262310');
  const [locRadius, setLocRadius] = useState(150);

  // Placement create/edit modal state
  const [plcModalOpen, setPlcModalOpen] = useState(false);
  const [editingPlacement, setEditingPlacement] = useState<StudentPlacement | null>(null);

  // Audit filters
  const [auditModule, setAuditModule] = useState<string>('all');
  const [auditQuery, setAuditQuery] = useState<string>('');
  const [onlyFlagged, setOnlyFlagged] = useState<boolean>(false);

  const filteredUsers = useMemo(() => {
    return db.users.filter((u) => userRoleFilter === 'all' || u.role === userRoleFilter);
  }, [db.users, userRoleFilter]);

  const filteredLogs = useMemo(() => {
    return db.activityLogs.filter((l) => {
      if (onlyFlagged && !l.isFlagged) return false;
      if (auditModule !== 'all' && l.module !== auditModule) return false;
      if (auditQuery.trim()) {
        const q = auditQuery.toLowerCase();
        if (
          !l.userName.toLowerCase().includes(q) &&
          !l.action.toLowerCase().includes(q) &&
          !l.recordId.toLowerCase().includes(q) &&
          !(l.flagLabel ?? '').toLowerCase().includes(q)
        ) {
          return false;
        }
      }
      return true;
    });
  }, [db.activityLogs, auditModule, auditQuery, onlyFlagged]);

  // System Settings local draft
  const [draftSettings, setDraftSettings] = useState<SystemSettings>(db.settings);

  const handleCreateLocation = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await savePracticeLocation({
      name: locName,
      industrySector: locSector,
      address: locAddress,
      latitude: Number(locLat) || -6.917464,
      longitude: Number(locLng) || 107.611942,
      radiusMeters: locRadius,
    });
    setFeedback({ ok: res.ok, message: res.message });
    if (res.ok) {
      setLocModalOpen(false);
      setLocName('');
      setLocSector('');
      setLocAddress('');
    }
  };

  const handleCreateUser = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await createUserBySuperAdmin({
      name: newUserName,
      email: newUserEmail,
      phone: newUserPhone,
      identityNumber: newUserIdNo,
      role: newUserRole,
      defaultPassword: newUserPass || 'demo123',
      className: newUserRole === 'siswa' ? newStuClass : undefined,
      major: 'Perhotelan (Program HITS)',
      teacherId: newUserRole === 'siswa' ? newStuTeacherId : undefined,
      department: newUserRole === 'guru' ? newTeacherDept : undefined,
      locationId: newUserRole === 'admin_industri' ? newAdminLocId : undefined,
      position: newUserRole === 'admin_industri' ? newAdminPos : undefined,
    });
    setFeedback({ ok: res.ok, message: res.message });
    if (res.ok) {
      setUserModalOpen(false);
      setNewUserName('');
      setNewUserEmail('');
      setNewUserIdNo('');
      setNewUserPass('demo123');
    }
  };

  const destinations: NavDestination[] = [
    { id: 'dashboard', label: 'Control Center', shortLabel: 'Kontrol', icon: Home },
    {
      id: 'users',
      label: 'User & Approval Akun',
      shortLabel: 'Pengguna',
      icon: Users,
      badgeCount: pendingApprovals.length,
    },
    { id: 'penempatan', label: 'Lokasi & Penempatan', shortLabel: 'Lokasi', icon: MapPin },
    { id: 'jurnal', label: 'Rekap Jurnal HITS', shortLabel: 'Jurnal', icon: BookOpen },
    { id: 'audit', label: 'Audit Trail & Login', shortLabel: 'Audit', icon: History },
    { id: 'settings', label: 'Pengaturan Sistem', shortLabel: 'Setelan', icon: Settings },
    { id: 'panduan', label: 'Tutorial & Mind Map Peran', shortLabel: 'Tutorial & Mind Map', icon: Compass },
  ];

  return (
    <LayoutShell
      destinations={destinations}
      activeTab={activeTab}
      onSelectTab={setActiveTab}
    >
      <ToastBanner feedback={feedback} onDismiss={() => setFeedback(null)} />

      {/* 1. CONTROL CENTER */}
      {activeTab === 'dashboard' && (
        <div className="space-y-6">
          <div>
            <p className="text-xs text-slate-600">Kontrol Utama &amp; Keamanan Sistem</p>
            <h1 className="text-2xl font-bold text-slate-900 mt-1">
              Super Admin Control Center
            </h1>
          </div>

          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-white border border-slate-200 rounded-xl p-4">
              <span className="text-xs text-slate-600 block">Total Akun Aktif</span>
              <span className="text-2xl font-bold font-mono tabular-nums text-slate-900 mt-1 block">
                {db.users.filter((u) => u.status === 'active').length}
              </span>
              <span className="text-xs text-slate-500 mt-1 block">
                Dari {db.users.length} total akun
              </span>
            </div>
            <div className="bg-white border border-slate-200 rounded-xl p-4">
              <span className="text-xs text-slate-600 block">Approval Akun Baru</span>
              <span className="text-2xl font-bold font-mono tabular-nums text-amber-700 mt-1 block">
                {pendingApprovals.length}
              </span>
              <span className="text-xs text-slate-500 mt-1 block">Menunggu verifikasi</span>
            </div>
            <div className="bg-white border border-slate-200 rounded-xl p-4">
              <span className="text-xs text-slate-600 block">Lokasi &amp; Penempatan</span>
              <span className="text-2xl font-bold font-mono tabular-nums text-slate-900 mt-1 block">
                {db.practiceLocations.length} / {db.placements.length}
              </span>
              <span className="text-xs text-slate-500 mt-1 block">Mitra industri aktif</span>
            </div>
            <div className="bg-white border border-slate-200 rounded-xl p-4">
              <span className="text-xs text-slate-600 block">Catatan Audit Trail</span>
              <span className="text-2xl font-bold font-mono tabular-nums text-blue-700 mt-1 block">
                {db.activityLogs.length}
              </span>
              <span className="text-xs text-slate-500 mt-1 block">Rekam jejak permanen</span>
            </div>
          </div>

          <AttendanceJournalChartsPanel
            attendance={db.attendanceRecords}
            journals={db.dailyJournals}
            students={db.students}
            locations={db.practiceLocations}
            today={today}
            scopeLabel="Seluruh Program HITS"
            onOpenJournals={() => setActiveTab('jurnal')}
          />

          <NotificationAlertPanel
            onNavigateTab={setActiveTab}
            onFeedback={setFeedback}
          />

          {/* Control Modules */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {[
              {
                title: 'User Management & Approval',
                desc: 'Verifikasi akun baru, penguncian akun, reset sandi, dan penyesuaian role.',
                tab: 'users',
                cta: `${pendingApprovals.length} menunggu persetujuan`,
              },
              {
                title: 'Practice Locations & Placements',
                desc: 'Kelola titik koordinat GPS lokasi, radius toleransi, jadwal, dan shift siswa.',
                tab: 'penempatan',
                cta: 'Kelola Lokasi & Shift',
              },
              {
                title: 'System Activity & Audit Log',
                desc: 'Pantau seluruh perubahan data sebelum-sesudah beserta riwayat login gagal.',
                tab: 'audit',
                cta: 'Buka Jejak Audit',
              },
            ].map((mod) => (
              <div
                key={mod.title}
                className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between"
              >
                <div>
                  <h2 className="text-sm font-semibold text-slate-900">{mod.title}</h2>
                  <p className="text-xs text-slate-600 mt-1.5 leading-relaxed">
                    {mod.desc}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setActiveTab(mod.tab)}
                  className="mt-4 text-left text-xs font-semibold text-blue-700 hover:underline"
                >
                  {mod.cta} →
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 2. USER & APPROVAL AKUN */}
      {activeTab === 'users' && (
        <div className="space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h1 className="text-xl font-bold text-slate-900">
                Manajemen Pengguna &amp; Approval Registrasi
              </h1>
              <p className="text-sm text-slate-600 mt-0.5">
                Input data Siswa, Guru Pembimbing, dan Admin Tempat Praktik dengan login default, atau verifikasi pendaftaran mandiri.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setUserModalOpen(true)}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg self-start min-h-[40px]"
            >
              <Plus className="w-3.5 h-3.5" aria-hidden="true" />
              Input Pengguna Baru
            </button>
          </div>

          {/* Pending Approvals */}
          <section className="bg-white border border-slate-200 rounded-xl p-5">
            <h2 className="text-base font-semibold text-slate-900 mb-3">
              Antrean Persetujuan Akun ({pendingApprovals.length})
            </h2>
            {pendingApprovals.length === 0 ? (
              <p className="text-sm text-slate-600">Tidak ada pendaftaran baru yang menunggu persetujuan.</p>
            ) : (
              <div className="divide-y divide-slate-100">
                {pendingApprovals.map((u) => (
                  <div
                    key={u.id}
                    className="py-3.5 flex flex-col lg:flex-row lg:items-center justify-between gap-3"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <UserAvatar
                        name={u.name}
                        avatarUrl={u.avatarUrl}
                        size="sm"
                      />
                      <div className="min-w-0">
                        <div className="text-sm font-semibold text-slate-900 truncate">
                          {u.name}{' '}
                          <span className="text-xs font-mono text-slate-500">
                            ({u.identityNumber})
                          </span>
                        </div>
                        <div className="text-xs text-slate-600 truncate">
                          Role diajukan: <span className="font-semibold">{u.role}</span> · {u.email} · OTP:{' '}
                          {u.otpVerified ? 'Terverifikasi' : 'Belum'}
                        </div>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      {u.role === 'admin_industri' && (
                        <select
                          aria-label={`Ikat lokasi untuk ${u.name}`}
                          value={
                            bindLocMap[u.id] ?? db.practiceLocations[0]?.id ?? 'loc-1'
                          }
                          onChange={(e) =>
                            setBindLocMap((prev) => ({
                              ...prev,
                              [u.id]: e.target.value,
                            }))
                          }
                          className="px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg bg-white"
                        >
                          {db.practiceLocations.map((l) => (
                            <option key={l.id} value={l.id}>
                              {l.name}
                            </option>
                          ))}
                        </select>
                      )}
                      <button
                        type="button"
                        onClick={async () => {
                          const res = await updateUserAccountStatus(
                            u.id,
                            'active',
                            'Disetujui melalui verifikasi administrator',
                            bindLocMap[u.id] ?? db.practiceLocations[0]?.id
                          );
                          setFeedback({ ok: res.ok, message: res.message });
                        }}
                        className="px-3.5 py-2 text-xs font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg"
                      >
                        Setujui &amp; Aktifkan
                      </button>
                      <button
                        type="button"
                        onClick={async () => {
                          const res = await updateUserAccountStatus(
                            u.id,
                            'locked',
                            'Ditolak pada tahap verifikasi akun'
                          );
                          setFeedback({ ok: res.ok, message: res.message });
                        }}
                        className="px-3.5 py-2 text-xs font-semibold text-red-700 border border-red-200 hover:bg-red-50 rounded-lg"
                      >
                        Tolak
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* All Users Table */}
          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="px-4 py-3 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2 bg-slate-50/70">
              <div className="flex flex-wrap gap-1.5">
                {[
                  { id: 'all', label: `Semua (${db.users.length})` },
                  { id: 'siswa', label: `Siswa (${db.users.filter((u) => u.role === 'siswa').length})` },
                  { id: 'guru', label: `Guru (${db.users.filter((u) => u.role === 'guru').length})` },
                  {
                    id: 'admin_industri',
                    label: `Admin Industri (${db.users.filter((u) => u.role === 'admin_industri').length})`,
                  },
                  {
                    id: 'super_admin',
                    label: `Super Admin (${db.users.filter((u) => u.role === 'super_admin').length})`,
                  },
                ].map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setUserRoleFilter(f.id)}
                    className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors ${
                      userRoleFilter === f.id
                        ? 'bg-slate-900 text-white'
                        : 'bg-white text-slate-700 border border-slate-200 hover:bg-slate-100'
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>
              <span className="text-[11px] text-slate-500 font-mono">
                Password default akun baru: demo123
              </span>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                    <th className="py-3 px-4">Nama &amp; Identitas</th>
                    <th className="py-3 px-4">Email</th>
                    <th className="py-3 px-4">Role</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4 text-right">Kontrol Akun</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-sm">
                  {filteredUsers.map((u) => (
                    <tr key={u.id} className="hover:bg-slate-50">
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-2.5">
                          <UserAvatar
                            name={u.name}
                            avatarUrl={u.avatarUrl}
                            size="sm"
                          />
                          <div className="min-w-0">
                            <div className="font-semibold text-slate-900 truncate">{u.name}</div>
                            <div className="text-xs font-mono text-slate-500">
                              {u.identityNumber}
                            </div>
                          </div>
                        </div>
                      </td>
                      <td className="py-3 px-4 text-xs text-slate-700">{u.email}</td>
                      <td className="py-3 px-4">
                        <select
                          aria-label={`Ubah role ${u.name}`}
                          value={u.role}
                          onChange={async (e) => {
                            const res = await changeUserRole(
                              u.id,
                              e.target.value as RoleCode,
                              'Penyesuaian role oleh Super Admin'
                            );
                            setFeedback({ ok: res.ok, message: res.message });
                          }}
                          className="px-2 py-1 text-xs border border-slate-300 rounded bg-white"
                        >
                          <option value="siswa">Siswa</option>
                          <option value="admin_industri">Admin Industri</option>
                          <option value="guru">Guru</option>
                          <option value="super_admin">Super Admin</option>
                        </select>
                      </td>
                      <td className="py-3 px-4">
                        <StatusLabel value={u.status} />
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap space-x-2">
                        <button
                          type="button"
                          onClick={async () => {
                            const res = await resetUserPassword(u.id);
                            setFeedback({ ok: res.ok, message: res.message });
                          }}
                          className="px-2.5 py-1.5 text-xs font-semibold text-slate-700 border border-slate-300 rounded-lg hover:bg-slate-100"
                        >
                          Reset Sandi
                        </button>
                        {u.status === 'active' ? (
                          <button
                            type="button"
                            onClick={async () => {
                              const res = await updateUserAccountStatus(
                                u.id,
                                'locked',
                                'Dibekukan oleh Super Admin'
                              );
                              setFeedback({ ok: res.ok, message: res.message });
                            }}
                            className="px-2.5 py-1.5 text-xs font-semibold text-red-700 border border-red-200 rounded-lg hover:bg-red-50"
                          >
                            Bekukan
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={async () => {
                              const res = await updateUserAccountStatus(
                                u.id,
                                'active',
                                'Diaktifkan kembali oleh Super Admin'
                              );
                              setFeedback({ ok: res.ok, message: res.message });
                            }}
                            className="px-2.5 py-1.5 text-xs font-semibold text-emerald-700 border border-emerald-200 rounded-lg hover:bg-emerald-50"
                          >
                            Aktifkan
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* 3. LOKASI & PENEMPATAN */}
      {activeTab === 'penempatan' && (
        <div className="space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h1 className="text-xl font-bold text-slate-900">
                Tempat Praktik &amp; Penempatan Siswa
              </h1>
              <p className="text-sm text-slate-600 mt-0.5">
                Atur koordinat geofence tempat praktik dan terbitkan jadwal penempatan siswa.
              </p>
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setLocModalOpen(true)}
                className="px-3.5 py-2 text-xs font-semibold text-slate-800 border border-slate-300 bg-white hover:bg-slate-50 rounded-lg"
              >
                + Tambah Lokasi
              </button>
              <button
                type="button"
                onClick={() => setPlcModalOpen(true)}
                className="px-3.5 py-2 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg"
              >
                + Terbitkan Penempatan
              </button>
            </div>
          </div>

          {/* Locations */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {db.practiceLocations.map((loc) => {
              const activeCount = db.placements.filter(
                (p) => p.locationId === loc.id && p.status === 'Aktif'
              ).length;
              const shiftCount = db.locationShifts.filter((s) => s.locationId === loc.id).length;
              return (
                <div
                  key={loc.id}
                  className="bg-white border border-slate-200 rounded-xl p-4 space-y-2"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="text-sm font-semibold text-slate-900">{loc.name}</div>
                    <span className="text-[11px] font-mono font-semibold text-blue-700 whitespace-nowrap">
                      {activeCount} siswa · {shiftCount} shift
                    </span>
                  </div>
                  <div className="text-xs text-slate-600">{loc.industrySector}</div>
                  <div className="text-xs text-slate-500">{loc.address}</div>
                  <div className="pt-2 border-t border-slate-100 flex justify-between text-xs font-mono tabular-nums text-slate-700">
                    <span>
                      {loc.latitude.toFixed(4)}, {loc.longitude.toFixed(4)}
                    </span>
                    <span>Radius {loc.radiusMeters}m</span>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Placements Table */}
          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                    <th className="py-3 px-4">Siswa</th>
                    <th className="py-3 px-4">Tempat Praktik</th>
                    <th className="py-3 px-4">Mentor Industri</th>
                    <th className="py-3 px-4">Guru Pembimbing</th>
                    <th className="py-3 px-4">Shift &amp; Jam</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-sm">
                  {db.placements.map((plc) => {
                    const stu = db.students.find((s) => s.id === plc.studentId);
                    const loc = db.practiceLocations.find((l) => l.id === plc.locationId);
                    const adm = db.practiceAdmins.find((a) => a.id === plc.practiceAdminId);
                    const tch = db.teachers.find((t) => t.id === plc.teacherId);
                    return (
                      <tr key={plc.id} className="hover:bg-slate-50">
                        <td className="py-3 px-4 font-semibold text-slate-900">
                          {stu?.name}
                        </td>
                        <td className="py-3 px-4 text-xs text-slate-700">{loc?.name}</td>
                        <td className="py-3 px-4 text-xs text-slate-700">{adm?.name}</td>
                        <td className="py-3 px-4 text-xs text-slate-700">{tch?.name}</td>
                        <td className="py-3 px-4 font-mono tabular-nums text-xs text-slate-700">
                          {plc.shiftName} ({plc.checkInStart}–{plc.checkOutEnd})
                        </td>
                        <td className="py-3 px-4">
                          <StatusLabel value={plc.status} />
                        </td>
                        <td className="py-3 px-4 text-right whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => setEditingPlacement(plc)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-blue-700 hover:bg-blue-50 rounded-lg"
                          >
                            <Edit3 className="w-3.5 h-3.5" aria-hidden="true" />
                            Ubah
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          <ScheduleManagerPanel
            students={db.students}
            placements={db.placements}
            schedules={db.schedules}
            locations={db.practiceLocations}
            locationShifts={db.locationShifts}
            activityLogs={db.activityLogs}
            title="Pemetaan Jadwal Bulanan & Shift Harian Seluruh Siswa HITS"
            onFeedback={setFeedback}
          />
        </div>
      )}

      {/* 3B. REKAP JURNAL HITS */}
      {activeTab === 'jurnal' && (
        <div className="space-y-6">
          <div className="print:hidden">
            <h1 className="text-xl font-bold text-slate-900">
              Rekapitulasi &amp; Cetak Jurnal Praktik Siswa HITS
            </h1>
            <p className="text-sm text-slate-600 mt-0.5">
              Pantau bukti tautan foto, tanda bintang dari Admin Industri &amp; Guru Pembimbing, serta cetak laporan mingguan atau bulanan.
            </p>
          </div>
          <JournalRecapPanel
            journals={db.dailyJournals}
            reviews={db.journalReviews}
            students={db.students}
            locations={db.practiceLocations}
            today={today}
            title="Rekapitulasi Jurnal Harian Seluruh Siswa HITS"
            onFeedback={setFeedback}
          />
        </div>
      )}

      {/* 4. AUDIT TRAIL & LOGIN HISTORY */}
      {activeTab === 'audit' && (
        <div className="space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h1 className="text-xl font-bold text-slate-900">
                Audit Trail &amp; Riwayat Login
              </h1>
              <p className="text-sm text-slate-600 mt-0.5">
                Log aktivitas bersifat permanen (append-only) dan tidak dapat diubah atau dihapus.
              </p>
            </div>
            <div className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-700">
              <Shield className="w-4 h-4 text-blue-700" aria-hidden="true" />
              Audit Immutability Aktif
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
              Hanya Histori Ditandai ({db.activityLogs.filter((l) => l.isFlagged).length})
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
              {db.loginLogs.map((lin) => (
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
      )}

      {/* 5. PENGATURAN SISTEM & BACKUP */}
      {activeTab === 'settings' && (
        <div className="space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h1 className="text-xl font-bold text-slate-900">
                Konfigurasi Sistem &amp; Backup Tahun Ajaran
              </h1>
              <p className="text-sm text-slate-600 mt-0.5">
                Atur ambang batas keterlambatan, rumus kehadiran, warning otomatis, serta arsip kontrol data per tahun ajaran.
              </p>
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={async () => {
                  const res = await resetDemoDatabase();
                  setFeedback({ ok: res.ok, message: res.message });
                }}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-red-700 border border-red-200 bg-white hover:bg-red-50 rounded-lg"
              >
                <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                Reset Data Demo
              </button>
            </div>
          </div>

          <AcademicYearBackupPanel onFeedback={setFeedback} />

          <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label htmlFor="st-grace" className="block text-xs font-semibold text-slate-700 mb-1">
                  Toleransi Terlambat (Menit)
                </label>
                <input
                  id="st-grace"
                  type="number"
                  value={draftSettings.lateGraceMinutes}
                  onChange={(e) =>
                    setDraftSettings((s) => ({
                      ...s,
                      lateGraceMinutes: Number(e.target.value),
                    }))
                  }
                  className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg"
                />
              </div>
              <div>
                <label htmlFor="st-late-rep" className="block text-xs font-semibold text-slate-700 mb-1">
                  Ambang Warning Terlambat (Kali)
                </label>
                <input
                  id="st-late-rep"
                  type="number"
                  value={draftSettings.lateRepeatThreshold}
                  onChange={(e) =>
                    setDraftSettings((s) => ({
                      ...s,
                      lateRepeatThreshold: Number(e.target.value),
                    }))
                  }
                  className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg"
                />
              </div>
              <div>
                <label htmlFor="st-alpa" className="block text-xs font-semibold text-slate-700 mb-1">
                  Ambang Alpa Berturut-turut (Hari)
                </label>
                <input
                  id="st-alpa"
                  type="number"
                  value={draftSettings.consecutiveAlpaThreshold}
                  onChange={(e) =>
                    setDraftSettings((s) => ({
                      ...s,
                      consecutiveAlpaThreshold: Number(e.target.value),
                    }))
                  }
                  className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-slate-100 text-sm">
              {[
                {
                  key: 'countLateAsPresent',
                  label: 'Hitung status Terlambat sebagai Hadir dalam persentase',
                },
                {
                  key: 'excludeExcusedFromDenominator',
                  label: 'Keluarkan Izin & Sakit dari pembagi kehadiran efektif',
                },
                {
                  key: 'requireDynamicQr',
                  label: 'Wajibkan token QR Dinamis lokasi saat Check-in GPS',
                },
                {
                  key: 'allowParentSickNote',
                  label: 'Izinkan surat keterangan orang tua untuk sakit mendadak',
                },
              ].map((opt) => {
                const k = opt.key as keyof SystemSettings;
                return (
                  <label
                    key={opt.key}
                    className="flex items-center gap-2.5 p-3 border border-slate-200 rounded-lg cursor-pointer hover:bg-slate-50"
                  >
                    <input
                      type="checkbox"
                      checked={Boolean(draftSettings[k])}
                      onChange={(e) =>
                        setDraftSettings((s) => ({
                          ...s,
                          [k]: e.target.checked,
                        }))
                      }
                      className="w-4 h-4 accent-blue-700"
                    />
                    <span className="text-xs font-medium text-slate-800">{opt.label}</span>
                  </label>
                );
              })}
            </div>

            <button
              type="button"
              onClick={async () => {
                const res = await updateSystemSettings(
                  draftSettings,
                  'Pembaruan kebijakan sistem oleh Super Admin'
                );
                setFeedback({ ok: res.ok, message: res.message });
              }}
              className="px-5 py-2.5 text-sm font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg"
            >
              Simpan Konfigurasi Sistem
            </button>
          </div>
        </div>
      )}

      {activeTab === 'panduan' && (
        <RoleTutorialAndMindMapPage
          defaultRole="super_admin"
          activeUserRole={currentUser?.role}
          onNavigateTab={setActiveTab}
        />
      )}

      {/* Modal: Tambah Lokasi */}
      <Modal
        open={locModalOpen}
        onClose={() => setLocModalOpen(false)}
        title="Tambah Lokasi Praktik Baru"
      >
        <form onSubmit={handleCreateLocation} className="space-y-4">
          <div>
            <label htmlFor="loc-name" className="block text-xs font-semibold text-slate-700 mb-1">
              Nama Perusahaan / Instansi
            </label>
            <input
              id="loc-name"
              type="text"
              required
              value={locName}
              onChange={(e) => setLocName(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
            />
          </div>
          <div>
            <label htmlFor="loc-sec" className="block text-xs font-semibold text-slate-700 mb-1">
              Bidang Industri
            </label>
            <input
              id="loc-sec"
              type="text"
              value={locSector}
              onChange={(e) => setLocSector(e.target.value)}
              placeholder="Teknologi Informasi / Manufaktur / Layanan"
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
            />
          </div>
          <div>
            <label htmlFor="loc-addr" className="block text-xs font-semibold text-slate-700 mb-1">
              Alamat Lengkap
            </label>
            <input
              id="loc-addr"
              type="text"
              required
              value={locAddress}
              onChange={(e) => setLocAddress(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
            />
          </div>
          <div className="grid grid-cols-3 gap-3">
            <div>
              <label htmlFor="loc-lat" className="block text-xs font-semibold text-slate-700 mb-1">
                Latitude
              </label>
              <input
                id="loc-lat"
                type="text"
                value={locLat}
                onChange={(e) => setLocLat(e.target.value)}
                className="w-full px-3 py-2 text-xs font-mono border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label htmlFor="loc-lng" className="block text-xs font-semibold text-slate-700 mb-1">
                Longitude
              </label>
              <input
                id="loc-lng"
                type="text"
                value={locLng}
                onChange={(e) => setLocLng(e.target.value)}
                className="w-full px-3 py-2 text-xs font-mono border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label htmlFor="loc-rad" className="block text-xs font-semibold text-slate-700 mb-1">
                Radius (m)
              </label>
              <input
                id="loc-rad"
                type="number"
                value={locRadius}
                onChange={(e) => setLocRadius(Number(e.target.value))}
                className="w-full px-3 py-2 text-xs font-mono border border-slate-300 rounded-lg"
              />
            </div>
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setLocModalOpen(false)}
              className="px-4 py-2 text-xs font-semibold text-slate-700 border border-slate-300 rounded-lg"
            >
              Batal
            </button>
            <button
              type="submit"
              className="px-4 py-2 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg"
            >
              Simpan Lokasi
            </button>
          </div>
        </form>
      </Modal>

      {/* Modal: Input Pengguna Baru oleh Super Admin */}
      <Modal
        open={userModalOpen}
        onClose={() => setUserModalOpen(false)}
        title="Input Data Pengguna Baru (Login Default)"
        subtitle="Tambahkan Siswa HITS, Guru Pembimbing, atau Admin Tempat Praktik langsung ke sistem dengan akun aktif."
      >
        <form onSubmit={handleCreateUser} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="nu-role" className="block text-xs font-semibold text-slate-700 mb-1">
                Peran / Role Akun
              </label>
              <select
                id="nu-role"
                value={newUserRole}
                onChange={(e) =>
                  setNewUserRole(e.target.value as 'siswa' | 'guru' | 'admin_industri')
                }
                className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white"
              >
                <option value="siswa">Siswa Program HITS</option>
                <option value="guru">Guru Pembimbing</option>
                <option value="admin_industri">Admin Tempat Praktik</option>
              </select>
            </div>
            <div>
              <label htmlFor="nu-id" className="block text-xs font-semibold text-slate-700 mb-1">
                {newUserRole === 'siswa'
                  ? 'NIS Siswa'
                  : newUserRole === 'guru'
                  ? 'NIP Guru'
                  : 'Kode Identitas Admin'}
              </label>
              <input
                id="nu-id"
                type="text"
                required
                value={newUserIdNo}
                onChange={(e) => setNewUserIdNo(e.target.value)}
                placeholder={
                  newUserRole === 'siswa'
                    ? '20260110'
                    : newUserRole === 'guru'
                    ? '198801012015031001'
                    : 'IND-BALI-09'
                }
                className="w-full px-3 py-2 text-xs font-mono border border-slate-300 rounded-lg"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="nu-name" className="block text-xs font-semibold text-slate-700 mb-1">
                Nama Lengkap
              </label>
              <input
                id="nu-name"
                type="text"
                required
                value={newUserName}
                onChange={(e) => setNewUserName(e.target.value)}
                placeholder="Nama lengkap sesuai data sekolah/industri"
                className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label htmlFor="nu-email" className="block text-xs font-semibold text-slate-700 mb-1">
                Email Login
              </label>
              <input
                id="nu-email"
                type="email"
                required
                value={newUserEmail}
                onChange={(e) => setNewUserEmail(e.target.value)}
                placeholder="nama@smkhits.sch.id"
                className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="nu-phone" className="block text-xs font-semibold text-slate-700 mb-1">
                No. HP / Telepon Kontak
              </label>
              <input
                id="nu-phone"
                type="text"
                value={newUserPhone}
                onChange={(e) => setNewUserPhone(e.target.value)}
                className="w-full px-3 py-2 text-xs font-mono border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label htmlFor="nu-pass" className="block text-xs font-semibold text-slate-700 mb-1">
                Password Login Default
              </label>
              <input
                id="nu-pass"
                type="text"
                value={newUserPass}
                onChange={(e) => setNewUserPass(e.target.value)}
                placeholder="demo123"
                className="w-full px-3 py-2 text-xs font-mono border border-slate-300 rounded-lg"
              />
            </div>
          </div>

          {newUserRole === 'siswa' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-slate-100">
              <div>
                <label htmlFor="nu-cls" className="block text-xs font-semibold text-slate-700 mb-1">
                  Kelas HITS
                </label>
                <input
                  id="nu-cls"
                  type="text"
                  value={newStuClass}
                  onChange={(e) => setNewStuClass(e.target.value)}
                  className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
                />
              </div>
              <div>
                <label htmlFor="nu-tch" className="block text-xs font-semibold text-slate-700 mb-1">
                  Guru Pembimbing
                </label>
                <select
                  id="nu-tch"
                  value={newStuTeacherId}
                  onChange={(e) => setNewStuTeacherId(e.target.value)}
                  className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white"
                >
                  {db.teachers.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          )}

          {newUserRole === 'guru' && (
            <div className="pt-2 border-t border-slate-100">
              <label htmlFor="nu-dept" className="block text-xs font-semibold text-slate-700 mb-1">
                Bidang / Mata Pelajaran
              </label>
              <input
                id="nu-dept"
                type="text"
                value={newTeacherDept}
                onChange={(e) => setNewTeacherDept(e.target.value)}
                placeholder="Perhotelan / Bahasa Inggris / Informatika"
                className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
              />
            </div>
          )}

          {newUserRole === 'admin_industri' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-slate-100">
              <div>
                <label htmlFor="nu-loc" className="block text-xs font-semibold text-slate-700 mb-1">
                  Tempat Praktik Terdaftar
                </label>
                <select
                  id="nu-loc"
                  value={newAdminLocId}
                  onChange={(e) => setNewAdminLocId(e.target.value)}
                  className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white"
                >
                  {db.practiceLocations.map((l) => (
                    <option key={l.id} value={l.id}>
                      {l.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="nu-pos" className="block text-xs font-semibold text-slate-700 mb-1">
                  Jabatan di Tempat Praktik
                </label>
                <input
                  id="nu-pos"
                  type="text"
                  value={newAdminPos}
                  onChange={(e) => setNewAdminPos(e.target.value)}
                  className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
                />
              </div>
            </div>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setUserModalOpen(false)}
              className="px-4 py-2 text-xs font-semibold text-slate-700 border border-slate-300 rounded-lg"
            >
              Batal
            </button>
            <button
              type="submit"
              className="px-4 py-2 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg"
            >
              Simpan &amp; Buat Akun Aktif
            </button>
          </div>
        </form>
      </Modal>

      <PlacementEditModal
        open={plcModalOpen || Boolean(editingPlacement)}
        onClose={() => {
          setPlcModalOpen(false);
          setEditingPlacement(null);
        }}
        initialPlacement={editingPlacement}
        onFeedback={setFeedback}
      />
    </LayoutShell>
  );
};
