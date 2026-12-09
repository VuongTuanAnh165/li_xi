import { createHmac, timingSafeEqual } from 'node:crypto'
import { ADMIN_SESSION_TTL_MS } from '../../shared/constants/lixi'

export function safeEqualStrings(a: string, b: string): boolean {
  if (!a || !b) return false
  const bufA = Buffer.from(a, 'utf8')
  const bufB = Buffer.from(b, 'utf8')
  if (bufA.length !== bufB.length) return false
  return timingSafeEqual(bufA, bufB)
}

export function signTurnId(turnId: string, secret: string): string {
  if (!turnId || !secret) {
    throw new Error('turnId and secret are required to sign')
  }
  return createHmac('sha256', secret)
    .update(turnId)
    .digest()
    .subarray(0, 16)
    .toString('base64url')
}

export function verifyTurnSig(turnId: string, sig: string, secret: string): boolean {
  if (!turnId || !sig || !secret) return false
  const expected = signTurnId(turnId, secret)
  return safeEqualStrings(sig, expected)
}

export function signAdminSession(
  secret: string,
  nowMs = Date.now(),
  ttlMs = ADMIN_SESSION_TTL_MS,
): string {
  if (!secret) {
    throw new Error('HMAC secret is required to sign admin session')
  }
  const exp = String(nowMs + ttlMs)
  const mac = createHmac('sha256', secret)
    .update(`admin:${exp}`)
    .digest()
    .subarray(0, 16)
    .toString('base64url')
  return `${exp}.${mac}`
}

export function verifyAdminSession(
  token: string,
  secret: string,
  nowMs = Date.now(),
): boolean {
  if (!token || !secret) return false
  const dotIdx = token.indexOf('.')
  if (dotIdx <= 0) return false
  const expStr = token.slice(0, dotIdx)
  const mac = token.slice(dotIdx + 1)
  if (!/^\d+$/.test(expStr) || !mac) return false

  const exp = Number(expStr)
  if (!Number.isFinite(exp) || nowMs > exp) return false

  const expectedMac = createHmac('sha256', secret)
    .update(`admin:${expStr}`)
    .digest()
    .subarray(0, 16)
    .toString('base64url')
  return safeEqualStrings(mac, expectedMac)
}
