import { defineEventHandler, readBody } from 'h3'
import { turnActionSchema } from '../../../shared/schemas/lixi'
import { getServerSecrets } from '../../utils/env'
import { getFirestoreAdmin } from '../../utils/firebaseAdmin'
import {
  createFirestoreLixiStore,
  parseAndVerifyTurnBody,
  revealTurnTransactional,
} from '../../utils/turnService'

export default defineEventHandler(async (event) => {
  const body = await readBody(event).catch(() => null)
  const { hmacSecretKey } = getServerSecrets(event)
  const { turnId, claimToken } = parseAndVerifyTurnBody(body, turnActionSchema, hmacSecretKey)

  const store = createFirestoreLixiStore(getFirestoreAdmin())
  const res = await revealTurnTransactional(store, { turnId, claimToken })
  return { ok: true, ...res }
})
