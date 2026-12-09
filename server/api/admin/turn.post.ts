import { randomBytes } from 'node:crypto'
import { createError, defineEventHandler, getRequestURL, readBody } from 'h3'
import { createTurnSchema } from '../../../shared/schemas/lixi'
import type { LixiTurnPrivate, LixiTurnPublic } from '../../../shared/types/lixi'
import { requireAdmin } from '../../utils/auth'
import { getServerSecrets } from '../../utils/env'
import { ensureRoomExists, getFirestoreAdmin } from '../../utils/firebaseAdmin'
import { signTurnId } from '../../utils/hmac'
import { createFirestoreLixiStore } from '../../utils/turnService'

export default defineEventHandler(async (event) => {
  requireAdmin(event)

  const body = await readBody(event)
  const parsed = createTurnSchema.safeParse(body)
  if (!parsed.success) {
    throw createError({ statusCode: 400, statusMessage: 'Vui lòng chọn ít nhất 1 mệnh giá hợp lệ' })
  }

  const data = parsed.data
  const { hmacSecretKey, siteUrl } = getServerSecrets(event)
  const db = getFirestoreAdmin()
  await ensureRoomExists(data.roomId, db)
  const store = createFirestoreLixiStore(db)

  const turnId = randomBytes(6).toString('base64url')
  const sig = signTurnId(turnId, hmacSecretKey)
  const qrPath = `/play/${turnId}?sig=${sig}`
  const origin = (siteUrl || getRequestURL(event).origin).replace(/\/+$/, '')
  const qrUrl = `${origin}${qrPath}`

  const turn = await store.runTransaction(async (tx) => {
    const room = await tx.getRoomPublic(data.roomId)
    if (!room) {
      throw createError({ statusCode: 404, statusMessage: 'Room not found' })
    }

    const now = Date.now()
    // Auto-cancel a stale unplayed 'ready' turn if Admin generates a new QR
    if (room.activeTurnId) {
      const prevTurn = await tx.getTurnPublic(room.activeTurnId)
      if (prevTurn && prevTurn.status === 'ready') {
        await tx.setTurnPublic(prevTurn.turnId, {
          ...prevTurn,
          status: 'cancelled',
          updatedAt: now,
        })
      }
    }

    const cleanName = data.playerName.trim()
    const pub: LixiTurnPublic = {
      turnId,
      roomId: data.roomId,
      playerName: cleanName,
      playerNameLocked: cleanName.length > 0,
      status: 'ready',
      result: null,
      createdAt: now,
      updatedAt: now,
    }

    const priv: LixiTurnPrivate = {
      turnId,
      roomId: data.roomId,
      allowedOptions: data.allowedOptions,
      secretHint: data.secretHint,
      aiTone: data.aiTone ?? room.settings.aiTone,
      enableFakeout: data.enableFakeout ?? room.settings.enableFakeout,
      presetName: data.presetName ?? null,
      claimToken: null,
      drawState: 'pending',
      drawnAmount: null,
      drawnResult: null,
      isPaid: false,
      paidAt: null,
      createdAt: now,
    }

    await tx.setTurnPublic(turnId, pub)
    await tx.setTurnPrivate(turnId, priv)
    await tx.setRoomPublic(data.roomId, {
      ...room,
      activeTurnId: turnId,
      activeTurnPath: qrPath,
      updatedAt: now,
    })

    return pub
  })

  return {
    ok: true,
    turnId,
    sig,
    qrPath,
    qrUrl,
    turn,
  }
})
