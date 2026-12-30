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

test('DEVELOPER_TEAM lists non-empty institutional developer profile entries', () => {
  assert.ok(DEVELOPER_TEAM.length >= 2);
  for (const member of DEVELOPER_TEAM) {
    assert.ok(member.id.trim().length > 0);
    assert.ok(member.name.trim().length > 0);
    assert.ok(member.role.trim().length > 0);
    assert.ok(member.organization.trim().length > 0);
    assert.ok(member.responsibility.trim().length > 0);
  }
});
