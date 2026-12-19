import test from 'node:test';
import assert from 'node:assert/strict';
import {
  getWitaDateAndTime,
  shouldRunScheduledDailySweep,
  verifyCronRequestAuthorization,
} from './cronScheduler';

test('getWitaDateAndTime converts UTC instants accurately to UTC+8 WITA', () => {
  // 2026-12-10 16:05 UTC === 2026-12-11 00:05 WITA
  const instant = new Date('2026-12-10T16:05:00.000Z');
  const res = getWitaDateAndTime(instant);
  assert.equal(res.witaDate, '2026-12-11');
  assert.equal(res.witaTime, '00:05');
  assert.equal(res.witaMinutes, 5);
});

test('shouldRunScheduledDailySweep respects 00:05 WITA cutoff and runs once per WITA day', () => {
  const beforeCutoff = new Date('2026-12-10T16:02:00.000Z'); // 00:02 WITA Dec 11
  assert.equal(
    shouldRunScheduledDailySweep({ now: beforeCutoff, lastSweepWitaDate: '2026-12-10' }).shouldRun,
    false
  );

  const atCutoff = new Date('2026-12-10T16:05:00.000Z'); // 00:05 WITA Dec 11
  const firstCheck = shouldRunScheduledDailySweep({
    now: atCutoff,
    lastSweepWitaDate: '2026-12-10',
  });
  assert.equal(firstCheck.shouldRun, true);
  assert.equal(firstCheck.witaDate, '2026-12-11');

  const alreadyRanToday = shouldRunScheduledDailySweep({
    now: atCutoff,
    lastSweepWitaDate: '2026-12-11',
  });
  assert.equal(alreadyRanToday.shouldRun, false);
});

test('verifyCronRequestAuthorization enforces CRON_SECRET with constant-time check in prod', () => {
  assert.equal(
    verifyCronRequestAuthorization({
      authorizationHeader: 'Bearer super-secret-cron-token',
      cronSecret: 'super-secret-cron-token',
      isAuthenticatedSuperAdmin: false,
      isDevMode: false,
    }).authorized,
    true
  );

  assert.equal(
    verifyCronRequestAuthorization({
      authorizationHeader: 'Bearer wrong-token',
      cronSecret: 'super-secret-cron-token',
      isAuthenticatedSuperAdmin: false,
      isDevMode: false,
    }).authorized,
    false
  );

  assert.equal(
    verifyCronRequestAuthorization({
      authorizationHeader: undefined,
      cronSecret: '',
      isAuthenticatedSuperAdmin: false,
      isDevMode: false,
    }).authorized,
    false
  );

  assert.equal(
    verifyCronRequestAuthorization({
      authorizationHeader: undefined,
      cronSecret: 'configured',
      isAuthenticatedSuperAdmin: true,
      isDevMode: false,
    }).authorized,
    true
  );
});
