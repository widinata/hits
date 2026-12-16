import test from 'node:test';
import assert from 'node:assert/strict';
import {
  decryptSecret,
  encryptSecret,
  generateSixDigitOtp,
  hashOtpCode,
  hashPassword,
  signSessionToken,
  verifyOtpHash,
  verifyPassword,
  verifySessionToken,
} from './security';

test('generateSixDigitOtp generates cryptographic 6-digit codes and hashOtpCode/verifyOtpHash bind to userId and email', () => {
  const seen = new Set<string>();
  for (let i = 0; i < 25; i++) {
    const code = generateSixDigitOtp();
    assert.match(code, /^\d{6}$/);
    seen.add(code);
  }
  assert.ok(seen.size > 1, 'OTP codes should not be constant');

  const otp = generateSixDigitOtp();
  const { codeSalt, codeHash } = hashOtpCode('usr-100', 'siswa@smkhits.sch.id', otp);
  assert.ok(codeSalt.length === 32);
  assert.ok(codeHash.length === 64);

  assert.equal(
    verifyOtpHash('usr-100', 'SISWA@smkhits.sch.id', otp, codeSalt, codeHash),
    true
  );
  assert.equal(
    verifyOtpHash('usr-100', 'siswa@smkhits.sch.id', '000000' === otp ? '000001' : '000000', codeSalt, codeHash),
    false
  );
  assert.equal(
    verifyOtpHash('usr-999', 'siswa@smkhits.sch.id', otp, codeSalt, codeHash),
    false
  );
  assert.equal(
    verifyOtpHash('usr-100', 'other@smkhits.sch.id', otp, codeSalt, codeHash),
    false
  );
});

test('encryptSecret and decryptSecret perform AES-256-GCM round-trip and reject tampered ciphertext', () => {
  const secret = 'abcd efgh ijkl mnop';
  const encrypted = encryptSecret(secret);
  assert.ok(encrypted.startsWith('aes256gcm$'));
  assert.notEqual(encrypted, secret);
  assert.equal(decryptSecret(encrypted), secret);

  const tampered = `${encrypted.slice(0, -2)}AA`;
  assert.equal(decryptSecret(tampered), '');
  assert.equal(decryptSecret(null), '');
  assert.equal(decryptSecret('plain-text'), '');
});

test('signSessionToken and verifySessionToken sign deterministically and reject tampered tokens', () => {
  const previousSecret = process.env.SESSION_SECRET;
  delete process.env.SESSION_SECRET;
  try {
    const token = signSessionToken({
      userId: 'usr-admin-1',
      role: 'super_admin',
      email: 'superadmin@smkhits.sch.id',
    });
    const verified = verifySessionToken(token);
    assert.ok(verified);
    assert.equal(verified?.userId, 'usr-admin-1');
    assert.equal(verified?.role, 'super_admin');
    assert.equal(verified?.email, 'superadmin@smkhits.sch.id');

    const [encoded, sig] = token.split('.');
    const tamperedSig = `${sig.slice(0, -1)}${sig.endsWith('A') ? 'B' : 'A'}`;
    assert.equal(verifySessionToken(`${encoded}.${tamperedSig}`), null);
    assert.equal(verifySessionToken('invalid-token'), null);
  } finally {
    if (previousSecret !== undefined) {
      process.env.SESSION_SECRET = previousSecret;
    }
  }
});

test('hashPassword and verifyPassword securely hash and verify user passwords', () => {
  const hash = hashPassword('demo123');
  assert.ok(hash.startsWith('scrypt$'));
  assert.equal(verifyPassword('demo123', hash), true);
  assert.equal(verifyPassword('wrongpass', hash), false);
  assert.equal(verifyPassword('demo123', 'plain-text'), false);
});
