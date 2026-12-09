import { createError, defineEventHandler, getQuery, readBody } from 'h3'
import { turnRefSchema } from '../../../shared/schemas/lixi'
import { requireAdmin } from '../../utils/auth'
import { getFirestoreAdmin } from '../../utils/firebaseAdmin'
import { cancelTurn, createFirestoreLixiStore } from '../../utils/turnService'

export default defineEventHandler(async (event) => {
  requireAdmin(event)

  const rawBody = await readBody(event).catch(() => null)
  const candidate = rawBody && typeof rawBody === 'object' ? rawBody : getQuery(event)
  const parsed = turnRefSchema.safeParse(candidate)
  if (!parsed.success) {
    throw createError({ statusCode: 400, statusMessage: 'Thiếu mã lượt cần hủy' })
  }

  const store = createFirestoreLixiStore(getFirestoreAdmin())
  await cancelTurn(store, parsed.data)
  return { ok: true, turnId: parsed.data.turnId }
})
