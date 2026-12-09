import { createError, defineEventHandler, readBody } from 'h3'
import { archiveRoomSchema } from '../../../shared/schemas/lixi'
import { requireAdmin } from '../../utils/auth'
import { ensureRoomExists, getFirestoreAdmin } from '../../utils/firebaseAdmin'
import { archiveRoom, createFirestoreLixiStore } from '../../utils/turnService'

export default defineEventHandler(async (event) => {
  requireAdmin(event)

  const body = await readBody(event).catch(() => ({}))
  const parsed = archiveRoomSchema.safeParse(body ?? {})
  if (!parsed.success) {
    throw createError({ statusCode: 400, statusMessage: 'Dữ liệu lưu trữ không hợp lệ' })
  }

  const db = getFirestoreAdmin()
  await ensureRoomExists(parsed.data.roomId, db)
  const store = createFirestoreLixiStore(db)
  const res = await archiveRoom(store, parsed.data)
  return { ok: true, ...res }
})
