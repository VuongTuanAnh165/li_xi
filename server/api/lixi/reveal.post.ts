import { createError, defineEventHandler, readBody } from 'h3'
import { turnActionSchema } from '../../../shared/schemas/lixi'
import { getFirestoreAdmin } from '../../utils/firebaseAdmin'
import {
  assertValidTurnSig,
  createFirestoreLixiStore,
  revealTurnTransactional,
} from '../../utils/turnService'

export default defineEventHandler(async (event) => {
  const body = await readBody(event)
  const parsed = turnActionSchema.safeParse(body)
  if (!parsed.success) {
    throw createError({ statusCode: 400, statusMessage: 'Dữ liệu không hợp lệ' })
  }

  const { turnId, sig, claimToken } = parsed.data
  const config = useRuntimeConfig(event)
  assertValidTurnSig(turnId, sig, config.hmacSecretKey)

  const store = createFirestoreLixiStore(getFirestoreAdmin())
  const res = await revealTurnTransactional(store, { turnId, claimToken })
  return { ok: true, ...res }
})
