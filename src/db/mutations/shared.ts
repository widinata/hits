import { eq } from 'drizzle-orm';
import type { ActivityLog, User } from '../../domain/types.ts';
import { db } from '../index.ts';
import { placements, practiceAdmins, students, teachers } from '../schema.ts';

export interface MutationResult {
  ok: boolean;
  message: string;
  count?: number;
  requiresOvertimeConfirmation?: boolean;
  overtimeMinutes?: number;
}

export function nowHHmm(): string {
  const now = new Date();
  return `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(
    2,
    '0'
  )}`;
}

export function nowIso(): string {
  return new Date().toISOString().slice(0, 19);
}

export function buildAuditEntry(
  actor: User | null,
  entry: Omit<
    ActivityLog,
    'id' | 'timestamp' | 'userId' | 'userName' | 'userRole' | 'ipAddress' | 'device'
  >
): ActivityLog {
  return {
    id: `log-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
    timestamp: nowIso(),
    userId: actor?.id ?? 'system',
    userName: actor?.name ?? 'Sistem',
    userRole: actor?.role ?? 'sistem',
    ipAddress: 'server-api',
    device: 'Cloud SQL Backend',
    ...entry,
  };
}

export async function resolveActorStudent(actor: User, requestedStudentId: string) {
  const [stu] = await db
    .select()
    .from(students)
    .where(eq(students.id, requestedStudentId))
    .limit(1);
  if (!stu) return null;
  if (actor.role === 'siswa' && stu.userId !== actor.id) {
    return 'FORBIDDEN' as const;
  }
  return stu;
}

export async function assertCanManageStudentRecord(
  actor: User,
  studentId: string,
  locationIdHint?: string
): Promise<MutationResult> {
  if (actor.role === 'super_admin') {
    return { ok: true, message: 'OK' };
  }
  if (actor.role === 'guru') {
    const [tch] = await db
      .select()
      .from(teachers)
      .where(eq(teachers.userId, actor.id))
      .limit(1);
    const [stu] = await db
      .select()
      .from(students)
      .where(eq(students.id, studentId))
      .limit(1);
    if (!tch || !stu || stu.teacherId !== tch.id) {
      return {
        ok: false,
        message: 'Guru hanya dapat mengubah/menghapus data milik siswa bimbingannya.',
      };
    }
    return { ok: true, message: 'OK' };
  }
  if (actor.role === 'admin_industri') {
    const [padm] = await db
      .select()
      .from(practiceAdmins)
      .where(eq(practiceAdmins.userId, actor.id))
      .limit(1);
    if (!padm) {
      return { ok: false, message: 'Profil Admin Tempat Praktik tidak ditemukan.' };
    }
    if (locationIdHint && locationIdHint !== padm.locationId) {
      return {
        ok: false,
        message: 'Admin Tempat Praktik hanya dapat mengubah/menghapus data di lokasi tugasnya.',
      };
    }
    const stuPlacements = await db
      .select()
      .from(placements)
      .where(eq(placements.studentId, studentId));
    if (!stuPlacements.some((p) => p.locationId === padm.locationId)) {
      return {
        ok: false,
        message: 'Siswa tersebut tidak terdaftar di tempat praktik Anda.',
      };
    }
    return { ok: true, message: 'OK' };
  }
  return { ok: false, message: 'Hak akses tidak mencukupi untuk mengubah data ini.' };
}
