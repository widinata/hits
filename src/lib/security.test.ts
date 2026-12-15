import test from 'node:test';
import assert from 'node:assert/strict';
import {
  decryptSecret,
  encryptSecret,
  generateSixDigitOtp,
  hashOtpCode,
  verifyOtpHash,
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
