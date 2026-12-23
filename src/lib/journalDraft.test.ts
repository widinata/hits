import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildJournalDraftStorageKey,
  formatDraftSavedTime,
  hasJournalDraftContent,
  parseJournalDraft,
  serializeJournalDraft,
  type JournalFormDraft,
} from './journalDraft.js';

const sampleDraft: JournalFormDraft = {
  studentId: 'stu-1',
  periodStartDate: '2026-05-01',
  competency: 'Check-in Tamu VIP',
  activities: 'Melayani registrasi tamu di Front Office',
  outcomes: 'Proses check-in cepat',
  obstacles: '',
  solutions: '',
  reflection: 'Lebih percaya diri berkomunikasi',
  documentationName: 'foto.jpg',
  evidenceUrl: 'https://drive.google.com/file/d/abc/view',
  savedAt: '2026-05-01T08:30:00.000Z',
};

test('journalDraft builds student-scoped keys and detects empty vs populated drafts', () => {
  assert.equal(buildJournalDraftStorageKey('stu-1'), 'simapraktik:journal-draft:v1:stu-1');
  assert.equal(hasJournalDraftContent(sampleDraft), true);
  assert.equal(
    hasJournalDraftContent({
      competency: '   ',
      activities: '',
      outcomes: '',
      obstacles: '',
      solutions: '',
      reflection: '',
      documentationName: '',
      evidenceUrl: '',
    }),
    false
  );
});

test('journalDraft serializes, parses valid drafts, and rejects mismatched/corrupt/empty entries', () => {
  const raw = serializeJournalDraft(sampleDraft);
  const parsed = parseJournalDraft(raw, 'stu-1');
  assert.ok(parsed);
  assert.equal(parsed.competency, 'Check-in Tamu VIP');
  assert.equal(parsed.periodStartDate, '2026-05-01');

  assert.equal(parseJournalDraft(raw, 'stu-other'), null);
  assert.equal(parseJournalDraft('{not-json', 'stu-1'), null);
  assert.equal(
    parseJournalDraft(
      serializeJournalDraft({
        ...sampleDraft,
        competency: '',
        activities: '',
        outcomes: '',
        obstacles: '',
        solutions: '',
        reflection: '',
        documentationName: '',
        evidenceUrl: '',
      }),
      'stu-1'
    ),
    null
  );
});

test('formatDraftSavedTime formats HH:mm safely and ignores invalid values', () => {
  const formatted = formatDraftSavedTime('2026-05-01T08:05:00.000Z');
  assert.match(formatted, /^\d{2}:\d{2}$/);
  assert.equal(formatDraftSavedTime('invalid'), '');
  assert.equal(formatDraftSavedTime(''), '');
});
