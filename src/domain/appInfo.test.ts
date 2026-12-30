import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import {
  APP_CHANGELOG,
  APP_LAST_UPDATED_ISO,
  APP_LAST_UPDATED_LABEL,
  APP_VERSION,
  DEVELOPER_TEAM,
  resolveDeveloperTeamProfiles,
} from './appInfo.ts';

test('APP_VERSION and APP_LAST_UPDATED stay synchronized with package.json and newest changelog entry', () => {
  const pkgJson = JSON.parse(
    fs.readFileSync(path.join(process.cwd(), 'package.json'), 'utf8')
  ) as { version: string };

  assert.equal(APP_VERSION, '1.5');
  assert.ok(
    pkgJson.version.startsWith(`${APP_VERSION}.`),
    `package.json version (${pkgJson.version}) must match APP_VERSION (${APP_VERSION})`
  );
  assert.ok(APP_CHANGELOG.length >= 3, 'Changelog should retain historical releases');
  assert.equal(APP_CHANGELOG[0].version, APP_VERSION);
  assert.equal(APP_CHANGELOG[0].date, APP_LAST_UPDATED_ISO);
  assert.equal(APP_CHANGELOG[0].dateLabel, APP_LAST_UPDATED_LABEL);
});

test('every changelog entry has valid ISO date, version, dateLabel, highlights, and newest-first order', () => {
  const seenVersions = new Set<string>();
  for (let i = 0; i < APP_CHANGELOG.length; i += 1) {
    const entry = APP_CHANGELOG[i];
    assert.ok(entry.version.trim().length > 0);
    assert.ok(!seenVersions.has(entry.version), `Duplicate changelog version: ${entry.version}`);
    seenVersions.add(entry.version);
    assert.match(entry.date, /^\d{4}-\d{2}-\d{2}$/);
    assert.ok(entry.dateLabel.trim().length > 0);
    assert.ok(entry.title.trim().length > 0);
    assert.ok(entry.summary.trim().length > 0);
    assert.ok(entry.highlights.length >= 2);
    if (i > 0) {
      assert.ok(
        APP_CHANGELOG[i - 1].date >= entry.date,
        'APP_CHANGELOG must be sorted newest-first'
      );
    }
  }
});

test('DEVELOPER_TEAM lists exact HITS developer names with academic titles', () => {
  assert.deepEqual(
    DEVELOPER_TEAM.map((m) => m.name),
    [
      'I Kadek Wihendradinata, S.Pd., M.Pd.',
      'I Gusti Bagus Sumarta, S.Pd, M.Pd.',
      'I Gede Eka Kusuma Abdi',
    ]
  );
  for (const member of DEVELOPER_TEAM) {
    assert.ok(member.id.trim().length > 0);
    assert.ok(member.role.trim().length > 0);
    assert.ok(member.organization.trim().length > 0);
    assert.ok(member.responsibility.trim().length > 0);
    assert.ok(member.teacherMatch.nameKeywords.length > 0);
  }
});

test('resolveDeveloperTeamProfiles enriches avatars and details from teacher/user records and respects includePhone', () => {
  const teachers = [
    {
      id: 'tch-1',
      userId: 'usr-guru-1',
      nip: '198105142006041009',
      name: 'I Gusti Bagus Sumarta',
      department: 'Guru Perhotelan',
    },
    {
      id: 'custom-eka',
      userId: 'custom-usr-eka',
      nip: '999999',
      name: 'I Gede Eka Kusuma Abdi',
      department: 'Guru Bahasa Inggris',
    },
    {
      id: 'tch-3',
      userId: 'usr-guru-3',
      nip: '198911032014021005',
      name: 'I Kadek Wihendradinata',
      department: 'Guru Informatika',
    },
  ];
  const users = [
    {
      id: 'usr-guru-3',
      email: 'kadek.wihendra@smkhits.sch.id',
      phone: '081234567803',
      avatarUrl: 'https://example.com/wihendra.jpg',
    },
    {
      id: 'usr-guru-1',
      email: 'gusti.sumarta@smkhits.sch.id',
      phone: '081234567801',
      avatarUrl: null,
    },
    {
      id: 'custom-usr-eka',
      email: 'eka.abdi@smkhits.sch.id',
      phone: '081234567802',
      avatarUrl: 'data:image/png;base64,AAAA',
    },
  ];

  const publicResolved = resolveDeveloperTeamProfiles(teachers, users, { includePhone: false });
  assert.equal(publicResolved[0].teacherMatched, true);
  assert.equal(publicResolved[0].avatarUrl, 'https://example.com/wihendra.jpg');
  assert.equal(publicResolved[0].department, 'Guru Informatika');
  assert.equal(publicResolved[0].nip, '198911032014021005');
  assert.equal(publicResolved[0].email, 'kadek.wihendra@smkhits.sch.id');
  assert.equal(publicResolved[0].phone, null);

  assert.equal(publicResolved[1].teacherMatched, true);
  assert.equal(publicResolved[1].avatarUrl, null);
  assert.equal(publicResolved[1].department, 'Guru Perhotelan');

  assert.equal(publicResolved[2].teacherMatched, true);
  assert.equal(publicResolved[2].teacherId, 'custom-eka');
  assert.equal(publicResolved[2].avatarUrl, 'data:image/png;base64,AAAA');

  const fullResolved = resolveDeveloperTeamProfiles(teachers, users, { includePhone: true });
  assert.equal(fullResolved[0].phone, '081234567803');
});
