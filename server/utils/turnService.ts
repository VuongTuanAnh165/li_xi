import { randomBytes } from 'node:crypto'
import type { Firestore } from 'firebase-admin/firestore'
import { createError } from 'h3'
import type { ZodType } from 'zod'
import { DEFAULT_ROOM_TITLE } from '../../shared/constants/lixi'
import type {
  AdminLedgerEntry,
  AiTone,
  LeaderboardEntry,
  LixiRoomPrivate,
  LixiRoomPublic,
  LixiTurnPrivate,
  LixiTurnPublic,
  LixiTurnResult,
  PrizeTier,
  VerifyTurnResponse,
  WalletSummary,
} from '../../shared/types/lixi'
import { pickFallbackWish } from '../data/fallbackWishes'
import { generateLixiCopy, type GeneratedAiCopy } from './ai'
import { verifyTurnSig } from './hmac'
import { computeFakeout, pickWeightedOption } from './random'

export interface StoreTransaction {
  getRoomPublic(roomId: string): Promise<LixiRoomPublic | null>
  getRoomPrivate(roomId: string): Promise<LixiRoomPrivate | null>
  getTurnPublic(turnId: string): Promise<LixiTurnPublic | null>
  getTurnPrivate(turnId: string): Promise<LixiTurnPrivate | null>
  setRoomPublic(roomId: string, data: LixiRoomPublic): Promise<void>
  setRoomPrivate(roomId: string, data: LixiRoomPrivate): Promise<void>
  setTurnPublic(turnId: string, data: LixiTurnPublic): Promise<void>
  setTurnPrivate(turnId: string, data: LixiTurnPrivate): Promise<void>
  setArchive(archiveId: string, data: Record<string, unknown>): Promise<void>
}

export interface LixiStore {
  getTurnPublic(turnId: string): Promise<LixiTurnPublic | null>
  getTurnPrivate(turnId: string): Promise<LixiTurnPrivate | null>
  runTransaction<T>(fn: (tx: StoreTransaction) => Promise<T>): Promise<T>
}

export type AiCopyGenerator = (input: {
  playerName: string
  amount: number
  tier: PrizeTier
  aiTone: AiTone
  secretHint: string
}) => Promise<GeneratedAiCopy>

export function createFirestoreLixiStore(db: Firestore): LixiStore {
  return {
    async getTurnPublic(turnId) {
      const snap = await db.collection('lixi_turns_public').doc(turnId).get()
      return snap.exists ? (snap.data() as LixiTurnPublic) : null
    },
    async getTurnPrivate(turnId) {
      const snap = await db.collection('lixi_turns_private').doc(turnId).get()
      return snap.exists ? (snap.data() as LixiTurnPrivate) : null
    },
    async runTransaction<T>(fn: (tx: StoreTransaction) => Promise<T>): Promise<T> {
      return db.runTransaction(async (fsTx) => {
        const tx: StoreTransaction = {
          async getRoomPublic(roomId) {
            const s = await fsTx.get(db.collection('lixi_rooms').doc(roomId))
            return s.exists ? (s.data() as LixiRoomPublic) : null
          },
          async getRoomPrivate(roomId) {
            const s = await fsTx.get(db.collection('lixi_rooms_private').doc(roomId))
            return s.exists ? (s.data() as LixiRoomPrivate) : null
          },
          async getTurnPublic(turnId) {
            const s = await fsTx.get(db.collection('lixi_turns_public').doc(turnId))
            return s.exists ? (s.data() as LixiTurnPublic) : null
          },
          async getTurnPrivate(turnId) {
            const s = await fsTx.get(db.collection('lixi_turns_private').doc(turnId))
            return s.exists ? (s.data() as LixiTurnPrivate) : null
          },
          async setRoomPublic(roomId, data) {
            fsTx.set(db.collection('lixi_rooms').doc(roomId), data)
          },
          async setRoomPrivate(roomId, data) {
            fsTx.set(db.collection('lixi_rooms_private').doc(roomId), data)
          },
          async setTurnPublic(turnId, data) {
            fsTx.set(db.collection('lixi_turns_public').doc(turnId), data)
          },
          async setTurnPrivate(turnId, data) {
            fsTx.set(db.collection('lixi_turns_private').doc(turnId), data)
          },
          async setArchive(archiveId, data) {
            fsTx.set(db.collection('lixi_archives').doc(archiveId), data)
          },
        }
        return fn(tx)
      })
    },
  }
}

export function assertValidTurnSig(turnId: string, sig: string, hmacSecret: string): void {
  if (!hmacSecret) {
    throw createError({ statusCode: 500, statusMessage: 'Missing HMAC_SECRET_KEY' })
  }
  if (!turnId || !sig || !verifyTurnSig(turnId, sig, hmacSecret)) {
    throw createError({ statusCode: 403, statusMessage: 'Invalid or tampered QR signature' })
  }
}

export function parseAndVerifyTurnBody<T>(
  body: unknown,
  schema: ZodType<T>,
  hmacSecret: string,
): T {
  const raw = body && typeof body === 'object' ? (body as Record<string, unknown>) : {}
  const rawTurnId = typeof raw.turnId === 'string' ? raw.turnId.trim() : ''
  const rawSig = typeof raw.sig === 'string' ? raw.sig.trim() : ''

  // Always verify HMAC before schema limits or any DB access so missing/oversized sig returns 403
  assertValidTurnSig(rawTurnId, rawSig, hmacSecret)

  const parsed = schema.safeParse(body)
  if (!parsed.success) {
    throw createError({ statusCode: 400, statusMessage: 'Dữ liệu không hợp lệ' })
  }
  return parsed.data
}

function assertNotCancelledOrMissing(pub: LixiTurnPublic | null, priv: LixiTurnPrivate | null): asserts pub is LixiTurnPublic {
  if (!pub || !priv) {
    throw createError({ statusCode: 404, statusMessage: 'Turn not found' })
  }
  if (pub.status === 'cancelled') {
    throw createError({ statusCode: 409, statusMessage: 'Turn has been cancelled by host' })
  }
}

function assertClaimOwner(priv: LixiTurnPrivate, claimToken: string): void {
  if (!priv.claimToken) {
    throw createError({ statusCode: 409, statusMessage: 'Turn must be joined first' })
  }
  if (priv.claimToken !== claimToken) {
    throw createError({ statusCode: 409, statusMessage: 'claimed_by_other' })
  }
}

export async function verifyTurnAccess(
  store: LixiStore,
  input: { turnId: string; claimToken?: string },
): Promise<VerifyTurnResponse> {
  const [pub, priv] = await Promise.all([
    store.getTurnPublic(input.turnId),
    store.getTurnPrivate(input.turnId),
  ])

  if (!pub || !priv) {
    throw createError({ statusCode: 404, statusMessage: 'Turn not found' })
  }

  if (pub.status === 'cancelled') {
    return { turn: pub, access: 'cancelled', hasDrawn: false }
  }
  if (pub.status === 'revealed') {
    return { turn: pub, access: 'revealed', hasDrawn: Boolean(priv.drawnResult) }
  }
  if (!priv.claimToken) {
    return { turn: pub, access: 'open', hasDrawn: false }
  }
  if (input.claimToken && priv.claimToken === input.claimToken) {
    return { turn: pub, access: 'owner', hasDrawn: Boolean(priv.drawnResult) }
  }
  return { turn: pub, access: 'claimed_by_other', hasDrawn: false }
}

export async function joinTurn(
  store: LixiStore,
  input: { turnId: string; claimToken: string; playerName?: string },
): Promise<{ playerName: string; status: LixiTurnPublic['status'] }> {
  return store.runTransaction(async (tx) => {
    const [pub, priv] = await Promise.all([
      tx.getTurnPublic(input.turnId),
      tx.getTurnPrivate(input.turnId),
    ])
    assertNotCancelledOrMissing(pub, priv)

    if (pub.status === 'revealed') {
      return { playerName: pub.playerName, status: 'revealed' }
    }

    if (priv.claimToken && priv.claimToken !== input.claimToken) {
      throw createError({ statusCode: 409, statusMessage: 'claimed_by_other' })
    }

    let finalName = pub.playerName
    let locked = pub.playerNameLocked
    if (!pub.playerNameLocked) {
      const provided = (input.playerName ?? '').trim()
      if (!provided) {
        throw createError({ statusCode: 400, statusMessage: 'Vui lòng nhập tên trước khi khai ấn' })
      }
      finalName = provided.slice(0, 30)
      locked = true
    }

    const nextStatus = pub.status === 'ready' ? 'scanning' : pub.status
    const now = Date.now()

    await tx.setTurnPrivate(input.turnId, {
      ...priv,
      claimToken: priv.claimToken ?? input.claimToken,
    })
    await tx.setTurnPublic(input.turnId, {
      ...pub,
      playerName: finalName,
      playerNameLocked: locked,
      status: nextStatus,
      updatedAt: now,
    })

    return { playerName: finalName, status: nextStatus }
  })
}

export async function markTurnShaking(
  store: LixiStore,
  input: { turnId: string; claimToken: string },
): Promise<{ status: LixiTurnPublic['status'] }> {
  return store.runTransaction(async (tx) => {
    const [pub, priv] = await Promise.all([
      tx.getTurnPublic(input.turnId),
      tx.getTurnPrivate(input.turnId),
    ])
    assertNotCancelledOrMissing(pub, priv)
    assertClaimOwner(priv, input.claimToken)

    if (pub.status === 'revealed') {
      return { status: 'revealed' }
    }

    const now = Date.now()
    if (pub.status !== 'shaking') {
      await tx.setTurnPublic(input.turnId, {
        ...pub,
        status: 'shaking',
        updatedAt: now,
      })
    }
    return { status: 'shaking' }
  })
}

export async function drawTurnIdempotent(
  store: LixiStore,
  input: { turnId: string; claimToken: string },
  aiGenerator: AiCopyGenerator = (arg) => generateLixiCopy(arg),
): Promise<LixiTurnResult> {
  const claimStep = await store.runTransaction(async (tx) => {
    const [pub, priv] = await Promise.all([
      tx.getTurnPublic(input.turnId),
      tx.getTurnPrivate(input.turnId),
    ])
    assertNotCancelledOrMissing(pub, priv)
    assertClaimOwner(priv, input.claimToken)

    if (priv.drawnResult) {
      return { mode: 'done' as const, result: priv.drawnResult }
    }
    if (priv.drawState === 'drawing' && priv.drawnAmount !== null) {
      return { mode: 'waiter' as const }
    }

    const picked = pickWeightedOption(priv.allowedOptions)
    await tx.setTurnPrivate(input.turnId, {
      ...priv,
      drawState: 'drawing',
      drawnAmount: picked.amount,
    })

    return {
      mode: 'leader' as const,
      amount: picked.amount,
      pub,
      priv,
    }
  })

  if (claimStep.mode === 'done') {
    return claimStep.result
  }

  if (claimStep.mode === 'waiter') {
    for (let i = 0; i < 12; i++) {
      await new Promise((r) => setTimeout(r, 400))
      const latest = await store.getTurnPrivate(input.turnId)
      if (latest?.drawnResult) {
        return latest.drawnResult
      }
    }
    // Leader likely crashed; safely finish using committed drawnAmount + fallback bank
    return store.runTransaction(async (tx) => {
      const [pub, priv] = await Promise.all([
        tx.getTurnPublic(input.turnId),
        tx.getTurnPrivate(input.turnId),
      ])
      assertNotCancelledOrMissing(pub, priv)
      if (priv.drawnResult) return priv.drawnResult
      const amount = priv.drawnAmount ?? pickWeightedOption(priv.allowedOptions).amount
      const fake = computeFakeout(amount, priv.allowedOptions, priv.enableFakeout)
      const local = pickFallbackWish(fake.tier, priv.aiTone)
      const fallbackResult: LixiTurnResult = {
        amount,
        fakeAmount: fake.fakeAmount,
        fakeType: fake.fakeType,
        tier: fake.tier,
        ...local,
        aiSource: 'fallback',
      }
      await tx.setTurnPrivate(input.turnId, {
        ...priv,
        drawState: 'drawn',
        drawnAmount: amount,
        drawnResult: fallbackResult,
      })
      return fallbackResult
    })
  }

  const { amount, pub, priv } = claimStep
  const fake = computeFakeout(amount, priv.allowedOptions, priv.enableFakeout)
  let copy: GeneratedAiCopy
  try {
    copy = await aiGenerator({
      playerName: pub.playerName,
      amount,
      tier: fake.tier,
      aiTone: priv.aiTone,
      secretHint: priv.secretHint,
    })
  } catch {
    copy = {
      ...pickFallbackWish(fake.tier, priv.aiTone),
      aiSource: 'fallback',
    }
  }

  const finalResult: LixiTurnResult = {
    amount,
    fakeAmount: fake.fakeAmount,
    fakeType: fake.fakeType,
    tier: fake.tier,
    title: copy.title,
    wish: copy.wish,
    prophecy: copy.prophecy,
    aiSource: copy.aiSource,
  }

  return store.runTransaction(async (tx) => {
    const latestPriv = await tx.getTurnPrivate(input.turnId)
    if (!latestPriv) {
      throw createError({ statusCode: 404, statusMessage: 'Turn not found' })
    }
    if (latestPriv.drawnResult) {
      return latestPriv.drawnResult
    }
    await tx.setTurnPrivate(input.turnId, {
      ...latestPriv,
      drawState: 'drawn',
      drawnAmount: amount,
      drawnResult: finalResult,
    })
    return finalResult
  })
}

export async function revealTurnTransactional(
  store: LixiStore,
  input: { turnId: string; claimToken?: string; bypassClaimCheck?: boolean },
): Promise<{ status: 'revealed'; result: LixiTurnResult }> {
  // Ensure drawnResult exists before opening the final reveal transaction
  const prePriv = await store.getTurnPrivate(input.turnId)
  const prePub = await store.getTurnPublic(input.turnId)
  assertNotCancelledOrMissing(prePub, prePriv)

  if (!input.bypassClaimCheck) {
    assertClaimOwner(prePriv, input.claimToken ?? '')
  }

  if (!prePriv.drawnResult) {
    if (input.bypassClaimCheck && prePriv.drawState === 'drawing') {
      // Admin force-reveal rescues a stalled drawing turn immediately without polling
      await store.runTransaction(async (tx) => {
        const latest = await tx.getTurnPrivate(input.turnId)
        if (!latest || latest.drawnResult) return
        const amount = latest.drawnAmount ?? pickWeightedOption(latest.allowedOptions).amount
        const fake = computeFakeout(amount, latest.allowedOptions, latest.enableFakeout)
        const local = pickFallbackWish(fake.tier, latest.aiTone)
        await tx.setTurnPrivate(input.turnId, {
          ...latest,
          drawState: 'drawn',
          drawnAmount: amount,
          drawnResult: {
            amount,
            fakeAmount: fake.fakeAmount,
            fakeType: fake.fakeType,
            tier: fake.tier,
            ...local,
            aiSource: 'fallback',
          },
        })
      })
    } else {
      const token = prePriv.claimToken ?? input.claimToken ?? 'host-rescue'
      await store.runTransaction(async (tx) => {
        const latest = await tx.getTurnPrivate(input.turnId)
        if (latest && !latest.claimToken) {
          await tx.setTurnPrivate(input.turnId, { ...latest, claimToken: token })
        }
      })
      await drawTurnIdempotent(store, { turnId: input.turnId, claimToken: token })
    }
  }

  return store.runTransaction(async (tx) => {
    const [pub, priv] = await Promise.all([
      tx.getTurnPublic(input.turnId),
      tx.getTurnPrivate(input.turnId),
    ])
    assertNotCancelledOrMissing(pub, priv)

    if (!input.bypassClaimCheck) {
      assertClaimOwner(priv, input.claimToken ?? '')
    }

    const result = priv.drawnResult
    if (!result) {
      throw createError({ statusCode: 409, statusMessage: 'Turn result not ready yet' })
    }

    const [room, roomPriv] = await Promise.all([
      tx.getRoomPublic(pub.roomId),
      tx.getRoomPrivate(pub.roomId),
    ])

    const now = Date.now()
    if (pub.status !== 'revealed' || !pub.result) {
      await tx.setTurnPublic(input.turnId, {
        ...pub,
        status: 'revealed',
        result,
        updatedAt: now,
      })
    }

    if (room) {
      const alreadyOnBoard = room.leaderboard.some((e) => e.turnId === input.turnId)
      const nextBoard: LeaderboardEntry[] = alreadyOnBoard
        ? room.leaderboard
        : [
            ...room.leaderboard,
            {
              turnId: input.turnId,
              playerName: pub.playerName || 'Ẩn danh',
              amount: result.amount,
              tier: result.tier,
              title: result.title,
              revealedAt: now,
            },
          ]
      await tx.setRoomPublic(pub.roomId, {
        ...room,
        leaderboard: nextBoard,
        updatedAt: now,
      })
    }

    if (roomPriv) {
      const alreadyInLedger = roomPriv.ledger.some((e) => e.turnId === input.turnId)
      const nextLedger: AdminLedgerEntry[] = alreadyInLedger
        ? roomPriv.ledger
        : [
            {
              turnId: input.turnId,
              playerName: pub.playerName || 'Ẩn danh',
              amount: result.amount,
              presetName: priv.presetName,
              secretHint: priv.secretHint,
              isPaid: priv.isPaid,
              paidAt: priv.paidAt,
              revealedAt: now,
            },
            ...roomPriv.ledger,
          ]
      await tx.setRoomPrivate(pub.roomId, {
        ...roomPriv,
        ledger: nextLedger,
        updatedAt: now,
      })
    }

    return { status: 'revealed' as const, result }
  })
}

export function summarizeWallet(ledger: AdminLedgerEntry[]): WalletSummary {
  let totalCommitted = 0
  let totalPaid = 0
  for (const entry of ledger) {
    totalCommitted += entry.amount
    if (entry.isPaid) {
      totalPaid += entry.amount
    }
  }
  return {
    totalCommitted,
    totalPaid,
    totalUnpaid: Math.max(0, totalCommitted - totalPaid),
    turnCount: ledger.length,
  }
}

export async function cancelTurn(
  store: LixiStore,
  input: { roomId: string; turnId: string },
): Promise<void> {
  await store.runTransaction(async (tx) => {
    const [pub, room] = await Promise.all([
      tx.getTurnPublic(input.turnId),
      tx.getRoomPublic(input.roomId),
    ])
    if (!pub) {
      throw createError({ statusCode: 404, statusMessage: 'Turn not found' })
    }
    if (pub.status === 'revealed') {
      throw createError({ statusCode: 409, statusMessage: 'Cannot cancel an already revealed turn' })
    }

    const now = Date.now()
    if (pub.status !== 'cancelled') {
      await tx.setTurnPublic(input.turnId, {
        ...pub,
        status: 'cancelled',
        updatedAt: now,
      })
    }

    if (room && room.activeTurnId === input.turnId) {
      await tx.setRoomPublic(input.roomId, {
        ...room,
        activeTurnId: null,
        activeTurnPath: null,
        updatedAt: now,
      })
    }
  })
}

export async function toggleTurnPaid(
  store: LixiStore,
  input: { roomId: string; turnId: string; isPaid: boolean },
): Promise<AdminLedgerEntry[]> {
  return store.runTransaction(async (tx) => {
    const [priv, roomPriv] = await Promise.all([
      tx.getTurnPrivate(input.turnId),
      tx.getRoomPrivate(input.roomId),
    ])
    if (!priv || !roomPriv) {
      throw createError({ statusCode: 404, statusMessage: 'Turn or room not found' })
    }

    const now = Date.now()
    const paidAt = input.isPaid ? (priv.paidAt ?? now) : null

    await tx.setTurnPrivate(input.turnId, {
      ...priv,
      isPaid: input.isPaid,
      paidAt,
    })

    const nextLedger = roomPriv.ledger.map((entry) =>
      entry.turnId === input.turnId
        ? { ...entry, isPaid: input.isPaid, paidAt }
        : entry,
    )

    await tx.setRoomPrivate(input.roomId, {
      ...roomPriv,
      ledger: nextLedger,
      updatedAt: now,
    })

    return nextLedger
  })
}

export async function archiveRoom(
  store: LixiStore,
  input: { roomId: string; nextTitle?: string },
): Promise<{ archiveId: string; room: LixiRoomPublic }> {
  return store.runTransaction(async (tx) => {
    const [room, roomPriv] = await Promise.all([
      tx.getRoomPublic(input.roomId),
      tx.getRoomPrivate(input.roomId),
    ])
    if (!room || !roomPriv) {
      throw createError({ statusCode: 404, statusMessage: 'Room not found' })
    }

    const activeTurn = room.activeTurnId
      ? await tx.getTurnPublic(room.activeTurnId)
      : null

    const now = Date.now()
    const archiveId = `${input.roomId}_${now}_${randomBytes(3).toString('hex')}`
    const summary = summarizeWallet(roomPriv.ledger)

    if (activeTurn && activeTurn.status !== 'revealed' && activeTurn.status !== 'cancelled') {
      await tx.setTurnPublic(activeTurn.turnId, {
        ...activeTurn,
        status: 'cancelled',
        updatedAt: now,
      })
    }

    await tx.setArchive(archiveId, {
      archiveId,
      roomId: input.roomId,
      title: room.title,
      archivedAt: now,
      totalAmount: summary.totalCommitted,
      totalPaid: summary.totalPaid,
      turnCount: summary.turnCount,
      leaderboard: room.leaderboard,
      ledger: roomPriv.ledger,
    })

    const nextRoom: LixiRoomPublic = {
      ...room,
      title: input.nextTitle?.trim() || DEFAULT_ROOM_TITLE,
      activeTurnId: null,
      activeTurnPath: null,
      leaderboard: [],
      updatedAt: now,
    }

    await tx.setRoomPublic(input.roomId, nextRoom)
    await tx.setRoomPrivate(input.roomId, {
      ...roomPriv,
      ledger: [],
      updatedAt: now,
    })

    return { archiveId, room: nextRoom }
  })
}
