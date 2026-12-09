import { defineEventHandler, readBody } from 'h3'
import { joinTurnSchema } from '../../../shared/schemas/lixi'
import { getServerSecrets } from '../../utils/env'
import { getFirestoreAdmin } from '../../utils/firebaseAdmin'
import {
  createFirestoreLixiStore,
  joinTurn,
  parseAndVerifyTurnBody,
} from '../../utils/turnService'

export default defineEventHandler(async (event) => {
  const body = await readBody(event).catch(() => null)
  const { hmacSecretKey } = getServerSecrets(event)
  const { turnId, claimToken, playerName } = parseAndVerifyTurnBody(body, joinTurnSchema, hmacSecretKey)

  const store = createFirestoreLixiStore(getFirestoreAdmin())
  const res = await joinTurn(store, { turnId, claimToken, playerName })
  return { ok: true, ...res }
})
