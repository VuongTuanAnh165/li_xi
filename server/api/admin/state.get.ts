import { defineEventHandler, getQuery, getRequestURL } from 'h3'
import { DEFAULT_ROOM_ID } from '../../../shared/constants/lixi'
import { requireAdmin } from '../../utils/auth'
import { getServerSecrets } from '../../utils/env'
import { ensureRoomExists, getFirestoreAdmin } from '../../utils/firebaseAdmin'
import { createFirestoreLixiStore, summarizeWallet } from '../../utils/turnService'

export default defineEventHandler(async (event) => {
  requireAdmin(event)

  const query = getQuery(event)
  const roomId = typeof query.roomId === 'string' && query.roomId.trim()
    ? query.roomId.trim()
    : DEFAULT_ROOM_ID

  const db = getFirestoreAdmin()
  const { room, roomPrivate } = await ensureRoomExists(roomId, db)
  const store = createFirestoreLixiStore(db)

  const activeTurn = room.activeTurnId
    ? await store.getTurnPublic(room.activeTurnId)
    : null

  const { siteUrl } = getServerSecrets(event)
  const origin = (siteUrl || getRequestURL(event).origin).replace(/\/+$/, '')
  const activeTurnQrUrl = room.activeTurnPath ? `${origin}${room.activeTurnPath}` : null

  return {
    room,
    presets: roomPrivate.presets,
    ledger: roomPrivate.ledger,
    wallet: summarizeWallet(roomPrivate.ledger),
    activeTurn,
    activeTurnQrUrl,
  }
})
