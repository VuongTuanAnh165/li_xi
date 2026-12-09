import { createError, defineEventHandler, readBody } from 'h3'
import { joinTurnSchema } from '../../../shared/schemas/lixi'
import { getFirestoreAdmin } from '../../utils/firebaseAdmin'
import {
  assertValidTurnSig,
  createFirestoreLixiStore,
  joinTurn,
} from '../../utils/turnService'

export default defineEventHandler(async (event) => {
  const body = await readBody(event)
  const parsed = joinTurnSchema.safeParse(body)
  if (!parsed.success) {
    throw createError({ statusCode: 400, statusMessage: 'Dữ liệu không hợp lệ' })
  }

  const { turnId, sig, claimToken, playerName } = parsed.data
  const config = useRuntimeConfig(event)
  assertValidTurnSig(turnId, sig, config.hmacSecretKey)

  const store = createFirestoreLixiStore(getFirestoreAdmin())
  const res = await joinTurn(store, { turnId, claimToken, playerName })
  return { ok: true, ...res }
})
