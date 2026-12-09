import { describe, expect, it } from 'vitest'
import {
  signAdminSession,
  signTurnId,
  verifyAdminSession,
  verifyTurnSig,
} from '../server/utils/hmac'
import { verifyAdminSecret } from '../server/utils/auth'
import { resolveServerSecrets } from '../server/utils/env'
import { parseAndVerifyTurnBody } from '../server/utils/turnService'
import { turnActionSchema } from '../shared/schemas/lixi'

const SECRET = 'super-secret-hmac-key-for-testing-2027'

describe('server/utils/hmac & auth', () => {
  it('test_signTurnId_produces_22_char_urlsafe_sig_and_verifies', () => {
    const sig = signTurnId('turn_abc123', SECRET)
    expect(sig).toHaveLength(22)
    expect(sig).toMatch(/^[A-Za-z0-9_-]{22}$/)
    expect(verifyTurnSig('turn_abc123', sig, SECRET)).toBe(true)
  })

  it('test_verifyTurnSig_rejects_tampered_empty_or_different_length_without_throwing', () => {
    const sig = signTurnId('turn_abc123', SECRET)
    const flipped = (sig[0] === 'A' ? 'B' : 'A') + sig.slice(1)

    expect(verifyTurnSig('turn_abc123', '', SECRET)).toBe(false)
    expect(verifyTurnSig('turn_abc123', 'short', SECRET)).toBe(false)
    expect(verifyTurnSig('turn_abc123', sig + 'extra', SECRET)).toBe(false)
    expect(verifyTurnSig('turn_abc123', flipped, SECRET)).toBe(false)
    expect(verifyTurnSig('other_turn', sig, SECRET)).toBe(false)
    expect(verifyTurnSig('turn_abc123', sig, '')).toBe(false)
  })

  it('test_verifyAdminSecret_constant_time_and_rejects_mismatch', () => {
    expect(verifyAdminSecret('tet-2027-vip', 'tet-2027-vip')).toBe(true)
    expect(verifyAdminSecret('tet-2027-x', 'tet-2027-vip')).toBe(false)
    expect(verifyAdminSecret('tet-2027-viq', 'tet-2027-vip')).toBe(false)
    expect(verifyAdminSecret('', '')).toBe(false)
  })

  it('test_adminSession_expires_after_ttl', () => {
    const now = 1_700_000_000_000
    const token = signAdminSession(SECRET, now, 60_000)
    expect(verifyAdminSession(token, SECRET, now + 30_000)).toBe(true)
    expect(verifyAdminSession(token, SECRET, now + 60_001)).toBe(false)
    expect(verifyAdminSession(token + 'x', SECRET, now + 1000)).toBe(false)
    expect(verifyAdminSession('invalid', SECRET, now + 1000)).toBe(false)
  })

  it('test_getServerSecrets_reads_unprefixed_env_and_prefers_runtime_config', () => {
    const resolved = resolveServerSecrets(
      { hmacSecretKey: 'from-runtime', adminSecretKey: '' },
      { HMAC_SECRET_KEY: 'from-env', ADMIN_SECRET_KEY: 'env-admin', FIREBASE_PRIVATE_KEY: 'line1\\nline2' },
    )
    expect(resolved.hmacSecretKey).toBe('from-runtime')
    expect(resolved.adminSecretKey).toBe('env-admin')
    expect(resolved.firebasePrivateKey).toBe('line1\nline2')
  })

  it('test_parseAndVerifyTurnBody_returns_403_before_zod_when_sig_missing_or_oversized', () => {
    expect(() =>
      parseAndVerifyTurnBody({ turnId: 'turn0001', claimToken: 'device-12345' }, turnActionSchema, SECRET),
    ).toThrowError(/Invalid|tampered/i)

    try {
      parseAndVerifyTurnBody({ turnId: 'turn0001', sig: '', claimToken: 'device-12345' }, turnActionSchema, SECRET)
    } catch (err) {
      expect((err as { statusCode?: number }).statusCode).toBe(403)
    }

    try {
      parseAndVerifyTurnBody({ turnId: 'turn0001', sig: 'x'.repeat(200), claimToken: 'device-12345' }, turnActionSchema, SECRET)
    } catch (err) {
      expect((err as { statusCode?: number }).statusCode).toBe(403)
    }
  })
})
