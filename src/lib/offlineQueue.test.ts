import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildQueuedPayloadWithRecordedTimestamp,
  clearOfflineUserCache,
  enqueueOfflineAction,
  markOfflineQueueItemError,
  readOfflineDatabaseCache,
  readOfflineQueue,
  removeOfflineQueueItem,
  saveOfflineDatabaseCache,
  type StorageLike,
} from './offlineQueue';
import type { AppDatabaseState } from '../data/seedData';
import type { User } from '../domain/types';

function createMemoryStorage(): StorageLike {
  const map = new Map<string, string>();
  return {
    getItem: (k) => map.get(k) ?? null,
    setItem: (k, v) => {
      map.set(k, v);
    },
    removeItem: (k) => {
      map.delete(k);
    },
  };
}

test('offlineQueue records FIFO actions with local timestamp and prepares sync payload', () => {
  const storage = createMemoryStorage();
  const capturedAt = new Date(2026, 11, 18, 7, 42, 0);

  const first = enqueueOfflineAction(
    'usr-stu-1',
    {
      kind: 'check_in',
      url: '/api/actions/check-in',
      payload: { studentId: 'stu-1', lat: -8.1, lng: 115.2, taskRole: 'Kitchen' },
      label: 'Absen Datang',
      now: capturedAt,
    },
    storage
  );
  assert.equal(first.queue.length, 1);
  assert.equal(first.item.recordedDate, '2026-12-18');
  assert.equal(first.item.recordedTime, '07:42');

  const second = enqueueOfflineAction(
    'usr-stu-1',
    {
      kind: 'save_journal',
      url: '/api/actions/journals',
      payload: { studentId: 'stu-1', activities: 'Menyiapkan bahan dapur' },
      label: 'Kirim Jurnal 5 Hari',
      now: new Date(2026, 11, 18, 15, 10, 0),
    },
    storage
  );
  assert.equal(second.queue.length, 2);

  const syncPayload = buildQueuedPayloadWithRecordedTimestamp(first.item);
  assert.equal(syncPayload.isOfflineSync, true);
  assert.equal(syncPayload.offlineRecordedDate, '2026-12-18');
  assert.equal(syncPayload.offlineRecordedTime, '07:42');

  const marked = markOfflineQueueItemError('usr-stu-1', second.item.id, 'Validasi gagal', storage);
  assert.equal(marked[1].lastError, 'Validasi gagal');

  const afterRemove = removeOfflineQueueItem('usr-stu-1', first.item.id, storage);
  assert.equal(afterRemove.length, 1);
  assert.equal(readOfflineQueue('usr-stu-1', storage).length, 1);
});

test('saveOfflineDatabaseCache strips passwordHash and supports offline cache lookup and clear', () => {
  const storage = createMemoryStorage();
  const user: User = {
    id: 'usr-1',
    name: 'Kadek Siswa',
    email: 'kadek@smkhits.sch.id',
    phone: '08123456',
    role: 'siswa',
    identityNumber: '2026001',
    status: 'active',
    otpVerified: true,
    passwordHash: 'SECRET_HASH_MUST_BE_STRIPPED',
    createdAt: '2026-12-01',
  };
  const state = {
    users: [user],
    students: [],
    teachers: [],
    practiceLocations: [],
    locationShifts: [],
    practiceAdmins: [],
    placements: [],
    schedules: [],
    attendanceRecords: [],
    attendanceValidations: [],
    attendanceCorrections: [],
    leaveRequests: [],
    dailyJournals: [],
    journalReviews: [],
    teacherVisits: [],
    warnings: [],
    activityLogs: [],
    loginLogs: [],
    settings: {
      lateGraceMinutes: 10,
      defaultRadiusMeters: 150,
      maxGpsAccuracyMeters: 80,
      lateRepeatThreshold: 3,
      consecutiveAlpaThreshold: 2,
      validationDelayHours: 24,
      overdueJournalDays: 2,
      countLateAsPresent: true,
      excludeExcusedFromDenominator: true,
      requireDynamicQr: true,
      allowParentSickNote: true,
    },
  } as AppDatabaseState;

  saveOfflineDatabaseCache(user, state, storage);
  const cached = readOfflineDatabaseCache(null, storage);
  assert.ok(cached);
  assert.equal(cached?.user.passwordHash, '');
  assert.equal(cached?.state.users[0].passwordHash, '');
  assert.equal(cached?.user.name, 'Kadek Siswa');

  clearOfflineUserCache('usr-1', storage);
  assert.equal(readOfflineDatabaseCache('usr-1', storage), null);
});
