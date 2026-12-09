import { createError, defineEventHandler, readBody } from 'h3'
import { updateRoomSchema } from '../../../shared/schemas/lixi'
import { requireAdmin } from '../../utils/auth'
import { ensureRoomExists, getFirestoreAdmin } from '../../utils/firebaseAdmin'
import { createFirestoreLixiStore } from '../../utils/turnService'

export default defineEventHandler(async (event) => {
  requireAdmin(event)

  const body = await readBody(event)
  const parsed = updateRoomSchema.safeParse(body)
  if (!parsed.success) {
    throw createError({ statusCode: 400, statusMessage: 'Cấu hình phòng không hợp lệ' })
  }

  const { roomId, title, settings, presets } = parsed.data
  const db = getFirestoreAdmin()
  await ensureRoomExists(roomId, db)
  const store = createFirestoreLixiStore(db)

  return store.runTransaction(async (tx) => {
    const [room, roomPriv] = await Promise.all([
      tx.getRoomPublic(roomId),
      tx.getRoomPrivate(roomId),
    ])
    if (!room || !roomPriv) {
      throw createError({ statusCode: 404, statusMessage: 'Room not found' })
    }

    const now = Date.now()
    const nextRoom = {
      ...room,
      title: title ?? room.title,
      settings: settings ?? room.settings,
      updatedAt: now,
    }
    const nextPriv = {
      ...roomPriv,
      presets: presets ?? roomPriv.presets,
      updatedAt: now,
    }

    await tx.setRoomPublic(roomId, nextRoom)
    await tx.setRoomPrivate(roomId, nextPriv)

    return {
      ok: true,
      room: nextRoom,
      presets: nextPriv.presets,
    }
  })
})
