import { createError, defineEventHandler, readBody } from 'h3'
import { turnRefSchema } from '../../../shared/schemas/lixi'
import { requireAdmin } from '../../utils/auth'
import { getFirestoreAdmin } from '../../utils/firebaseAdmin'
import { createFirestoreLixiStore, revealTurnTransactional } from '../../utils/turnService'

export default defineEventHandler(async (event) => {
  requireAdmin(event)

  const body = await readBody(event)
  const parsed = turnRefSchema.safeParse(body)
  if (!parsed.success) {
    throw createError({ statusCode: 400, statusMessage: 'Thiếu mã lượt' })
  }

  const store = createFirestoreLixiStore(getFirestoreAdmin())
  const res = await revealTurnTransactional(store, {
    turnId: parsed.data.turnId,
    bypassClaimCheck: true,
  })
  return { ok: true, ...res }
})
