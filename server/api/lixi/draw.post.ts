import { defineEventHandler, readBody } from 'h3'
import { turnActionSchema } from '../../../shared/schemas/lixi'
import { getServerSecrets } from '../../utils/env'
import { getFirestoreAdmin } from '../../utils/firebaseAdmin'
import {
  createFirestoreLixiStore,
  drawTurnIdempotent,
  parseAndVerifyTurnBody,
} from '../../utils/turnService'

export default defineEventHandler(async (event) => {
  const body = await readBody(event).catch(() => null)
  const { hmacSecretKey } = getServerSecrets(event)
  const { turnId, claimToken } = parseAndVerifyTurnBody(body, turnActionSchema, hmacSecretKey)

  const store = createFirestoreLixiStore(getFirestoreAdmin())
  const result = await drawTurnIdempotent(store, { turnId, claimToken })
  return { ok: true, result }
})
