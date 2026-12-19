import test from 'node:test';
import assert from 'node:assert/strict';
import {
  extractClientIp,
  formatRetryWaitIndonesian,
  SlidingWindowRateLimiter,
} from './rateLimit';

test('SlidingWindowRateLimiter blocks requests past maxAttempts and resets after window', () => {
  const limiter = new SlidingWindowRateLimiter({
    maxAttempts: 3,
    windowMs: 60_000,
  });

  const t0 = 1_700_000_000_000;
  assert.equal(limiter.consume('ip:1.2.3.4', t0).allowed, true);
  assert.equal(limiter.consume('ip:1.2.3.4', t0 + 1_000).remaining, 1);
  assert.equal(limiter.consume('ip:1.2.3.4', t0 + 2_000).allowed, true);

  const blocked = limiter.consume('ip:1.2.3.4', t0 + 3_000);
  assert.equal(blocked.allowed, false);
  assert.equal(blocked.remaining, 0);
  assert.ok(blocked.retryAfterSeconds >= 56 && blocked.retryAfterSeconds <= 57);

  // Different key stays independent
  assert.equal(limiter.consume('ip:9.9.9.9', t0 + 3_000).allowed, true);

  // After window expires, all 3 old attempts expire and new attempt leaves 2 remaining
  const afterWindow = limiter.consume('ip:1.2.3.4', t0 + 63_000);
  assert.equal(afterWindow.allowed, true);
  assert.equal(afterWindow.remaining, 2);

  // Explicit reset clears bucket immediately
  limiter.reset('ip:1.2.3.4');
  assert.equal(limiter.peek('ip:1.2.3.4', t0 + 63_500).remaining, 3);
});

test('extractClientIp extracts first X-Forwarded-For IP and strips IPv6-mapped prefix', () => {
  assert.equal(
    extractClientIp({
      headers: { 'x-forwarded-for': '203.0.113.5, 10.0.0.1' },
      ip: '::ffff:127.0.0.1',
    }),
    '203.0.113.5'
  );

  assert.equal(
    extractClientIp({
      headers: {},
      ip: '::ffff:192.168.1.40',
    }),
    '192.168.1.40'
  );

  assert.equal(
    formatRetryWaitIndonesian(45),
    '45 detik'
  );
  assert.equal(
    formatRetryWaitIndonesian(125),
    '3 menit'
  );
});
