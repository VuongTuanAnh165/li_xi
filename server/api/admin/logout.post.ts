import { defineEventHandler } from 'h3'
import { clearAdminCookie } from '../../utils/auth'

export default defineEventHandler((event) => {
  clearAdminCookie(event)
  return { ok: true }
})
