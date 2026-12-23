export interface JournalFormDraft {
  studentId: string;
  periodStartDate: string;
  competency: string;
  activities: string;
  outcomes: string;
  obstacles: string;
  solutions: string;
  reflection: string;
  documentationName: string;
  evidenceUrl: string;
  savedAt: string;
}

const DRAFT_KEY_PREFIX = 'simapraktik:journal-draft:v1:';

export function buildJournalDraftStorageKey(studentId: string): string {
  return `${DRAFT_KEY_PREFIX}${studentId.trim()}`;
}

export function hasJournalDraftContent(
  draft: Omit<JournalFormDraft, 'studentId' | 'periodStartDate' | 'savedAt'>
): boolean {
  return [
    draft.competency,
    draft.activities,
    draft.outcomes,
    draft.obstacles,
    draft.solutions,
    draft.reflection,
    draft.documentationName,
    draft.evidenceUrl,
  ].some((val) => val.trim().length > 0);
}

export function serializeJournalDraft(draft: JournalFormDraft): string {
  return JSON.stringify(draft);
}

export function parseJournalDraft(
  raw: string | null | undefined,
  expectedStudentId: string
): JournalFormDraft | null {
  if (!raw || typeof raw !== 'string') return null;
  try {
    const parsed = JSON.parse(raw) as Partial<JournalFormDraft>;
    if (!parsed || typeof parsed !== 'object') return null;
    if (parsed.studentId !== expectedStudentId) return null;

    const draft: JournalFormDraft = {
      studentId: parsed.studentId,
      periodStartDate:
        typeof parsed.periodStartDate === 'string' ? parsed.periodStartDate : '',
      competency: typeof parsed.competency === 'string' ? parsed.competency : '',
      activities: typeof parsed.activities === 'string' ? parsed.activities : '',
      outcomes: typeof parsed.outcomes === 'string' ? parsed.outcomes : '',
      obstacles: typeof parsed.obstacles === 'string' ? parsed.obstacles : '',
      solutions: typeof parsed.solutions === 'string' ? parsed.solutions : '',
      reflection: typeof parsed.reflection === 'string' ? parsed.reflection : '',
      documentationName:
        typeof parsed.documentationName === 'string' ? parsed.documentationName : '',
      evidenceUrl: typeof parsed.evidenceUrl === 'string' ? parsed.evidenceUrl : '',
      savedAt: typeof parsed.savedAt === 'string' ? parsed.savedAt : '',
    };

    return hasJournalDraftContent(draft) ? draft : null;
  } catch {
    return null;
  }
}

export function loadJournalDraftFromStorage(studentId: string): JournalFormDraft | null {
  if (typeof window === 'undefined' || !studentId.trim()) return null;
  try {
    const raw = window.localStorage.getItem(buildJournalDraftStorageKey(studentId));
    return parseJournalDraft(raw, studentId);
  } catch {
    return null;
  }
}

export function saveJournalDraftToStorage(draft: JournalFormDraft): boolean {
  if (typeof window === 'undefined' || !draft.studentId.trim()) return false;
  try {
    const key = buildJournalDraftStorageKey(draft.studentId);
    if (!hasJournalDraftContent(draft)) {
      window.localStorage.removeItem(key);
      return false;
    }
    window.localStorage.setItem(key, serializeJournalDraft(draft));
    return true;
  } catch {
    return false;
  }
}

export function clearJournalDraftFromStorage(studentId: string): void {
  if (typeof window === 'undefined' || !studentId.trim()) return;
  try {
    window.localStorage.removeItem(buildJournalDraftStorageKey(studentId));
  } catch {
    // Ignore storage errors in restricted contexts
  }
}

export function formatDraftSavedTime(savedAtIso: string): string {
  if (!savedAtIso) return '';
  const date = new Date(savedAtIso);
  if (Number.isNaN(date.getTime())) return '';
  const hh = String(date.getHours()).padStart(2, '0');
  const mm = String(date.getMinutes()).padStart(2, '0');
  return `${hh}:${mm}`;
}
