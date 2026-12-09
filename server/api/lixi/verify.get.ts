import { createError, defineEventHandler, getQuery } from 'h3'
import { getServerSecrets } from '../../utils/env'
import { getFirestoreAdmin } from '../../utils/firebaseAdmin'
import {
  assertValidTurnSig,
  createFirestoreLixiStore,
  verifyTurnAccess,
} from '../../utils/turnService'

export default defineEventHandler(async (event) => {
  const query = getQuery(event)
  const turnId = typeof query.turnId === 'string' ? query.turnId.trim() : ''
  const sig = typeof query.sig === 'string' ? query.sig.trim() : ''
  const claimToken = typeof query.claimToken === 'string' ? query.claimToken.trim() : undefined

  const { hmacSecretKey } = getServerSecrets(event)
  assertValidTurnSig(turnId, sig, hmacSecretKey)

  if (!turnId || turnId.length > 64) {
    throw createError({ statusCode: 400, statusMessage: 'Invalid turnId' })
  }

  const store = createFirestoreLixiStore(getFirestoreAdmin())
  return verifyTurnAccess(store, { turnId, claimToken })
})
