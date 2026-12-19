import type { AppDatabaseState } from '../data/seedData';
import type { User } from '../domain/types';

export type OfflineActionKind = 'check_in' | 'check_out' | 'save_journal';

export interface QueuedOfflineAction {
  id: string;
  userId: string;
  kind: OfflineActionKind;
  url: string;
  method: 'POST';
  payload: Record<string, unknown>;
  label: string;
  recordedDate: string; // YYYY-MM-DD captured locally when offline action occurred
  recordedTime: string; // HH:MM captured locally when offline action occurred
  queuedAtIso: string;
  lastError?: string | null;
}

export interface OfflineDatabaseSnapshot {
  user: User;
  state: AppDatabaseState;
  cachedAtIso: string;
}

const QUEUE_KEY_PREFIX = 'simapraktik_offline_queue_v1_';
const CACHE_KEY_PREFIX = 'simapraktik_offline_db_cache_v1_';
const LAST_USER_KEY = 'simapraktik_last_offline_uid_v1';

export interface StorageLike {
  getItem: (key: string) => string | null;
  setItem: (key: string, value: string) => void;
  removeItem: (key: string) => void;
}

function getBrowserStorage(customStorage?: StorageLike): StorageLike | null {
  if (customStorage) return customStorage;
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      return window.localStorage;
    }
  } catch {
    // Ignore storage access errors in restricted modes
  }
  return null;
}

export function getLocalDateAndTimeStrings(now = new Date()): {
  date: string;
  time: string;
} {
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  const hours = String(now.getHours()).padStart(2, '0');
  const minutes = String(now.getMinutes()).padStart(2, '0');
  return {
    date: `${year}-${month}-${day}`,
    time: `${hours}:${minutes}`,
  };
}

export function readOfflineQueue(
  userId: string,
  storage?: StorageLike
): QueuedOfflineAction[] {
  const store = getBrowserStorage(storage);
  if (!store || !userId) return [];
  try {
    const raw = store.getItem(`${QUEUE_KEY_PREFIX}${userId}`);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function writeOfflineQueue(
  userId: string,
  items: QueuedOfflineAction[],
  storage?: StorageLike
): void {
  const store = getBrowserStorage(storage);
  if (!store || !userId) return;
  try {
    if (items.length === 0) {
      store.removeItem(`${QUEUE_KEY_PREFIX}${userId}`);
    } else {
      store.setItem(`${QUEUE_KEY_PREFIX}${userId}`, JSON.stringify(items));
    }
  } catch {
    // Ignore quota errors
  }
}

export function enqueueOfflineAction(
  userId: string,
  input: {
    kind: OfflineActionKind;
    url: string;
    method?: 'POST';
    payload: Record<string, unknown>;
    label: string;
    now?: Date;
  },
  storage?: StorageLike
): { queue: QueuedOfflineAction[]; item: QueuedOfflineAction } {
  const existing = readOfflineQueue(userId, storage);
  const { date, time } = getLocalDateAndTimeStrings(input.now);
  const item: QueuedOfflineAction = {
    id: `offq-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    userId,
    kind: input.kind,
    url: input.url,
    method: input.method ?? 'POST',
    payload: input.payload,
    label: input.label,
    recordedDate: date,
    recordedTime: time,
    queuedAtIso: (input.now ?? new Date()).toISOString(),
    lastError: null,
  };
  const next = [...existing, item];
  writeOfflineQueue(userId, next, storage);
  return { queue: next, item };
}

export function removeOfflineQueueItem(
  userId: string,
  itemId: string,
  storage?: StorageLike
): QueuedOfflineAction[] {
  const existing = readOfflineQueue(userId, storage);
  const next = existing.filter((x) => x.id !== itemId);
  writeOfflineQueue(userId, next, storage);
  return next;
}

export function markOfflineQueueItemError(
  userId: string,
  itemId: string,
  errorMessage: string,
  storage?: StorageLike
): QueuedOfflineAction[] {
  const existing = readOfflineQueue(userId, storage);
  const next = existing.map((x) =>
    x.id === itemId ? { ...x, lastError: errorMessage } : x
  );
  writeOfflineQueue(userId, next, storage);
  return next;
}

export function buildQueuedPayloadWithRecordedTimestamp(
  item: QueuedOfflineAction
): Record<string, unknown> {
  if (item.kind === 'check_in' || item.kind === 'check_out') {
    return {
      ...item.payload,
      isOfflineSync: true,
      offlineRecordedDate: item.recordedDate,
      offlineRecordedTime: item.recordedTime,
    };
  }
  return item.payload;
}

export function saveOfflineDatabaseCache(
  user: User,
  state: AppDatabaseState,
  storage?: StorageLike
): void {
  const store = getBrowserStorage(storage);
  if (!store || !user?.id) return;
  try {
    const sanitizedState: AppDatabaseState = {
      ...state,
      users: state.users.map((u) => ({ ...u, passwordHash: '' })),
    };
    const payload: OfflineDatabaseSnapshot = {
      user: { ...user, passwordHash: '' },
      state: sanitizedState,
      cachedAtIso: new Date().toISOString(),
    };
    store.setItem(`${CACHE_KEY_PREFIX}${user.id}`, JSON.stringify(payload));
    store.setItem(LAST_USER_KEY, user.id);
  } catch {
    // Ignore storage quota restrictions
  }
}

export function readOfflineDatabaseCache(
  userId?: string | null,
  storage?: StorageLike
): OfflineDatabaseSnapshot | null {
  const store = getBrowserStorage(storage);
  if (!store) return null;
  try {
    const targetId = userId || store.getItem(LAST_USER_KEY);
    if (!targetId) return null;
    const raw = store.getItem(`${CACHE_KEY_PREFIX}${targetId}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as OfflineDatabaseSnapshot;
    if (!parsed?.state || !parsed?.user) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function clearOfflineUserCache(
  userId?: string | null,
  storage?: StorageLike
): void {
  const store = getBrowserStorage(storage);
  if (!store) return;
  try {
    const targetId = userId || store.getItem(LAST_USER_KEY);
    if (targetId) {
      store.removeItem(`${CACHE_KEY_PREFIX}${targetId}`);
    }
    store.removeItem(LAST_USER_KEY);
  } catch {
    // Ignore
  }
}
