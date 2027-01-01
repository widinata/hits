import test from 'node:test';
import assert from 'node:assert/strict';
import { COMMON_FAQS, FAQ_CATEGORIES, ROLE_GUIDES } from './roleGuidesData.ts';
import type { RoleCode } from '../domain/types.ts';

const VALID_TABS_BY_ROLE: Record<RoleCode, Set<string>> = {
  siswa: new Set([
    'dashboard',
    'izin',
    'jadwal',
    'kalender',
    'absensi',
    'jurnal',
    'perkembangan',
    'portofolio',
    'cv',
    'panduan',
  ]),
  admin_industri: new Set([
    'dashboard',
    'cari_siswa',
    'validasi',
    'terblokir',
    'izin',
    'jadwal',
    'jurnal',
    'portofolio',
    'lokasi',
    'panduan',
  ]),
  guru: new Set([
    'dashboard',
    'cari_siswa',
    'warning',
    'terblokir',
    'jadwal',
    'kunjungan',
    'jurnal',
    'rekap',
    'siswa',
    'portofolio',
    'panduan',
  ]),
  super_admin: new Set([
    'dashboard',
    'cari_siswa',
    'users',
    'penempatan',
    'terblokir',
    'jurnal',
    'portofolio',
    'audit',
    'settings',
    'panduan',
  ]),
};

test('every role guide has 4 branches, >=5 tutorials, >=4 well-formed flowcharts, and valid tab targets', () => {
  for (const role of Object.keys(ROLE_GUIDES) as RoleCode[]) {
    const guide = ROLE_GUIDES[role];
    const validTabs = VALID_TABS_BY_ROLE[role];

    assert.equal(guide.branches.length, 4, `${role} should have 4 mind map branches`);
    for (const branch of guide.branches) {
      assert.ok(validTabs.has(branch.targetTab), `${role} branch ${branch.id} invalid tab ${branch.targetTab}`);
      assert.ok(branch.nodes.length >= 3, `${role} branch ${branch.id} needs >=3 nodes`);
    }

    assert.ok(guide.tutorials.length >= 5, `${role} should have >=5 tutorial steps`);
    for (const step of guide.tutorials) {
      assert.ok(validTabs.has(step.targetTab), `${role} tutorial ${step.stepNumber} invalid tab ${step.targetTab}`);
      assert.ok(step.details.length >= 2, `${role} tutorial ${step.stepNumber} needs >=2 details`);
    }

    assert.ok(guide.flowcharts.length >= 4, `${role} should have >=4 flowcharts`);
    for (const fc of guide.flowcharts) {
      assert.ok(validTabs.has(fc.targetTab), `${role} flowchart ${fc.id} invalid tab ${fc.targetTab}`);
      assert.ok(fc.steps.length >= 4, `${role} flowchart ${fc.id} needs >=4 steps`);
      assert.equal(fc.steps[0].type, 'start', `${role} flowchart ${fc.id} must begin with start`);
      assert.equal(fc.steps[fc.steps.length - 1].type, 'end', `${role} flowchart ${fc.id} must end with end`);
    }
  }
});

test('COMMON_FAQS covers every category, uses valid target tabs, and removes outdated journal rules', () => {
  for (const category of FAQ_CATEGORIES) {
    assert.ok(
      COMMON_FAQS.some((f) => f.category === category),
      `FAQ category "${category}" must have at least one item`
    );
  }

  for (const faq of COMMON_FAQS) {
    assert.ok(faq.answer.length >= 2, `FAQ ${faq.id} needs >=2 answer points`);
    if (faq.targetTabByRole) {
      for (const [roleKey, tabId] of Object.entries(faq.targetTabByRole)) {
        const validTabs = VALID_TABS_BY_ROLE[roleKey as RoleCode];
        assert.ok(tabId && validTabs.has(tabId), `FAQ ${faq.id} invalid tab ${tabId} for ${roleKey}`);
      }
    }
  }

  // Ensure outdated rule phrase and hardcoded hours/radius are gone across guides and FAQs
  const serialized = JSON.stringify({ ROLE_GUIDES, COMMON_FAQS }).toLowerCase();
  assert.ok(!serialized.includes('wajib diisi setelah absensi pertama'), 'Must not mention old 1st-day journal requirement');
  assert.ok(serialized.includes('5 hari setelah absensi pertama'), 'Should explain 5 days after first attendance rule');
  assert.ok(serialized.includes('tidak dihitung'), 'Should state that scheduled holidays are excluded');
  assert.ok(serialized.includes('sekaligus'), 'Should document combined journal + 5-day attendance validation');
  assert.ok(!serialized.includes('06:00–24:00') && !serialized.includes('06:00-24:00'), 'Must use shift start/end wording instead of fixed 06:00–24:00');
  assert.ok(!/\b250\s*(?:m|meter)\b/.test(serialized), 'Must reference admin-configured radius with max limit instead of hardcoded 250 m');
  assert.ok(serialized.includes('jam mulai/berakhir shift'), 'Should reference jam mulai/berakhir shift');
  assert.ok(serialized.includes('batas maksimal'), 'Should reference batas maksimal radius');
  assert.ok(serialized.includes('hits2026'), 'Should explain default/reset password hits2026');
  assert.ok(serialized.includes('bulan (yyyy-mm)'), 'Should explain Bulan (YYYY-MM) Excel column');
  assert.ok(serialized.includes('tugas luar'), 'Should explain Tugas Luar fallback');
  assert.ok(serialized.includes('masuk dengan google'), 'Should document Google Sign-In in v1.5 tutorials/FAQs');
  assert.ok(serialized.includes('tentang aplikasi'), 'Should document Tentang Aplikasi in v1.5 tutorials/FAQs');
  for (const role of Object.keys(ROLE_GUIDES) as RoleCode[]) {
    assert.ok(ROLE_GUIDES[role].roleTitle.includes('(v1.5)'), `${role} roleTitle must reflect v1.5`);
    assert.ok(!ROLE_GUIDES[role].roleTitle.includes('(v1.4)'), `${role} roleTitle must not retain v1.4`);
  }
});
