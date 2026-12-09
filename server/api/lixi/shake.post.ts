import { defineEventHandler, readBody } from 'h3'
import { turnActionSchema } from '../../../shared/schemas/lixi'
import { getServerSecrets } from '../../utils/env'
import { getFirestoreAdmin } from '../../utils/firebaseAdmin'
import {
  createFirestoreLixiStore,
  markTurnShaking,
  parseAndVerifyTurnBody,
} from '../../utils/turnService'

export default defineEventHandler(async (event) => {
  const body = await readBody(event).catch(() => null)
  const { hmacSecretKey } = getServerSecrets(event)
  const { turnId, claimToken } = parseAndVerifyTurnBody(body, turnActionSchema, hmacSecretKey)

  const store = createFirestoreLixiStore(getFirestoreAdmin())
  const res = await markTurnShaking(store, { turnId, claimToken })
  return { ok: true, ...res }
})
