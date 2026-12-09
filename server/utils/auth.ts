import { createError, deleteCookie, getCookie, setCookie, type H3Event } from 'h3'
import { ADMIN_COOKIE_NAME, ADMIN_SESSION_TTL_MS } from '../../shared/constants/lixi'
import { getServerSecrets } from './env'
import { safeEqualStrings, signAdminSession, verifyAdminSession } from './hmac'

export function verifyAdminSecret(input: string, expected: string): boolean {
  return safeEqualStrings(input, expected)
}

export function setAdminCookie(event: H3Event, hmacSecret: string): void {
  const token = signAdminSession(hmacSecret)
  const isProd = process.env.NODE_ENV === 'production'
  setCookie(event, ADMIN_COOKIE_NAME, token, {
    httpOnly: true,
    secure: isProd,
    sameSite: 'strict',
    path: '/',
    maxAge: Math.floor(ADMIN_SESSION_TTL_MS / 1000),
  })
}

export function clearAdminCookie(event: H3Event): void {
  deleteCookie(event, ADMIN_COOKIE_NAME, { path: '/' })
}

export function isAdminAuthenticated(event: H3Event, hmacSecret: string): boolean {
  const token = getCookie(event, ADMIN_COOKIE_NAME)
  if (!token) return false
  return verifyAdminSession(token, hmacSecret)
}

export function requireAdmin(event: H3Event): void {
  const { hmacSecretKey } = getServerSecrets(event)
  if (!hmacSecretKey) {
    throw createError({
      statusCode: 500,
      statusMessage: 'Missing HMAC_SECRET_KEY configuration',
    })
  }
  if (!isAdminAuthenticated(event, hmacSecretKey)) {
    throw createError({
      statusCode: 401,
      statusMessage: 'Unauthorized: Admin login required',
    })
  }
}
