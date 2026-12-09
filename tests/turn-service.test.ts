import { describe, expect, it, vi } from 'vitest'
import {
  archiveRoom,
  assertValidTurnSig,
  cancelTurn,
  drawTurnIdempotent,
  joinTurn,
  markTurnShaking,
  revealTurnTransactional,
  toggleTurnPaid,
  verifyTurnAccess,
  type LixiStore,
  type StoreTransaction,
} from '../server/utils/turnService'
import { signTurnId } from '../server/utils/hmac'
import type {
  LixiRoomPrivate,
  LixiRoomPublic,
  LixiTurnPrivate,
  LixiTurnPublic,
} from '../shared/types/lixi'

const TEST_SECRET = 'test-hmac-secret-2027'

class InMemoryLixiStore implements LixiStore {
  rooms = new Map<string, LixiRoomPublic>()
  roomsPrivate = new Map<string, LixiRoomPrivate>()
  turnsPublic = new Map<string, LixiTurnPublic>()
  turnsPrivate = new Map<string, LixiTurnPrivate>()
  archives = new Map<string, Record<string, unknown>>()
  readCount = 0
  private txChain: Promise<unknown> = Promise.resolve()

  seedTurn(pub: LixiTurnPublic, priv: LixiTurnPrivate) {
    this.turnsPublic.set(pub.turnId, structuredClone(pub))
    this.turnsPrivate.set(priv.turnId, structuredClone(priv))
    if (!this.rooms.has(pub.roomId)) {
      this.rooms.set(pub.roomId, {
        roomId: pub.roomId,
        title: 'Lì Xì 2027',
        activeTurnId: pub.turnId,
        activeTurnPath: `/play/${pub.turnId}?sig=test`,
        settings: { enableFakeout: true, aiTone: 'lay_loi' },
        leaderboard: [],
        updatedAt: Date.now(),
      })
    }
    if (!this.roomsPrivate.has(pub.roomId)) {
      this.roomsPrivate.set(pub.roomId, {
        roomId: pub.roomId,
        presets: [],
        ledger: [],
        updatedAt: Date.now(),
      })
    }
  }

  async getTurnPublic(turnId: string): Promise<LixiTurnPublic | null> {
    this.readCount++
    const item = this.turnsPublic.get(turnId)
    return item ? structuredClone(item) : null
  }

  async getTurnPrivate(turnId: string): Promise<LixiTurnPrivate | null> {
    this.readCount++
    const item = this.turnsPrivate.get(turnId)
    return item ? structuredClone(item) : null
  }

  async runTransaction<T>(fn: (tx: StoreTransaction) => Promise<T>): Promise<T> {
    const run = this.txChain.then(async () => {
      const tx: StoreTransaction = {
        getRoomPublic: async (roomId) => {
          this.readCount++
          const d = this.rooms.get(roomId)
          return d ? structuredClone(d) : null
        },
        getRoomPrivate: async (roomId) => {
          this.readCount++
          const d = this.roomsPrivate.get(roomId)
          return d ? structuredClone(d) : null
        },
        getTurnPublic: async (turnId) => {
          this.readCount++
          const d = this.turnsPublic.get(turnId)
          return d ? structuredClone(d) : null
        },
        getTurnPrivate: async (turnId) => {
          this.readCount++
          const d = this.turnsPrivate.get(turnId)
          return d ? structuredClone(d) : null
        },
        setRoomPublic: async (roomId, data) => {
          this.rooms.set(roomId, structuredClone(data))
        },
        setRoomPrivate: async (roomId, data) => {
          this.roomsPrivate.set(roomId, structuredClone(data))
        },
        setTurnPublic: async (turnId, data) => {
          this.turnsPublic.set(turnId, structuredClone(data))
        },
        setTurnPrivate: async (turnId, data) => {
          this.turnsPrivate.set(turnId, structuredClone(data))
        },
        setArchive: async (archiveId, data) => {
          this.archives.set(archiveId, structuredClone(data))
        },
      }
      return fn(tx)
    })
    this.txChain = run.catch(() => {})
    return run
  }
}

function makeTurn(overrides?: {
  status?: LixiTurnPublic['status']
  playerName?: string
  playerNameLocked?: boolean
  claimToken?: string | null
}): { pub: LixiTurnPublic; priv: LixiTurnPrivate } {
  const now = 1_700_000_000_000
  const turnId = 'turn0001'
  const roomId = 'tet-2027'
  return {
    pub: {
      turnId,
      roomId,
      playerName: overrides?.playerName ?? '',
      playerNameLocked: overrides?.playerNameLocked ?? false,
      status: overrides?.status ?? 'ready',
      result: null,
      createdAt: now,
      updatedAt: now,
    },
    priv: {
      turnId,
      roomId,
      allowedOptions: [
        { amount: 20000, weight: 50 },
        { amount: 100000, weight: 50 },
      ],
      secretHint: 'Hay di tre',
      aiTone: 'lay_loi',
      enableFakeout: true,
      presetName: 'Gói Đồng Nghiệp',
      claimToken: overrides?.claimToken ?? null,
      drawState: 'pending',
      drawnAmount: null,
      drawnResult: null,
      isPaid: false,
      paidAt: null,
      createdAt: now,
    },
  }
}

describe('server/utils/turnService', () => {
  it('test_verify_checks_hmac_before_db_read', async () => {
    const store = new InMemoryLixiStore()
    const validSig = signTurnId('turn0001', TEST_SECRET)
    expect(() => assertValidTurnSig('turn0001', validSig, TEST_SECRET)).not.toThrow()

    let thrown: unknown = null
    try {
      assertValidTurnSig('turn0001', 'bad_sig', TEST_SECRET)
      await verifyTurnAccess(store, { turnId: 'turn0001', claimToken: 'c1' })
    } catch (err) {
      thrown = err
    }

    expect((thrown as { statusCode?: number })?.statusCode).toBe(403)
    expect(store.readCount).toBe(0)
  })

  it('test_join_claims_turn_and_blocks_second_device_hijack', async () => {
    const store = new InMemoryLixiStore()
    const { pub, priv } = makeTurn()
    store.seedTurn(pub, priv)

    const joined = await joinTurn(store, {
      turnId: 'turn0001',
      claimToken: 'device-A',
      playerName: 'Minh',
    })
    expect(joined.status).toBe('scanning')
    expect(joined.playerName).toBe('Minh')

    await expect(
      joinTurn(store, {
        turnId: 'turn0001',
        claimToken: 'device-B',
        playerName: 'Hacker',
      }),
    ).rejects.toMatchObject({ statusCode: 409 })

    const verifyOther = await verifyTurnAccess(store, {
      turnId: 'turn0001',
      claimToken: 'device-B',
    })
    expect(verifyOther.access).toBe('claimed_by_other')
  })

  it('test_cancelled_turn_rejects_join_shake_draw_reveal_with_409', async () => {
    const store = new InMemoryLixiStore()
    const { pub, priv } = makeTurn({ status: 'cancelled' })
    store.seedTurn(pub, priv)

    await expect(
      joinTurn(store, { turnId: 'turn0001', claimToken: 'c1', playerName: 'An' }),
    ).rejects.toMatchObject({ statusCode: 409 })

    await expect(
      markTurnShaking(store, { turnId: 'turn0001', claimToken: 'c1' }),
    ).rejects.toMatchObject({ statusCode: 409 })

    await expect(
      drawTurnIdempotent(store, { turnId: 'turn0001', claimToken: 'c1' }, vi.fn()),
    ).rejects.toMatchObject({ statusCode: 409 })

    await expect(
      revealTurnTransactional(store, { turnId: 'turn0001', claimToken: 'c1' }),
    ).rejects.toMatchObject({ statusCode: 409 })
  })

  it('test_concurrent_draw_calls_return_identical_result_and_call_ai_once', async () => {
    const store = new InMemoryLixiStore()
    const { pub, priv } = makeTurn({ status: 'shaking', playerName: 'Lan', claimToken: 'device-A' })
    store.seedTurn(pub, priv)

    const aiGenerator = vi.fn(async () => {
      await new Promise((r) => setTimeout(r, 40))
      return {
        title: 'Thánh Hưởng Lộc',
        wish: 'Chúc mừng năm mới phát tài!',
        prophecy: 'Đinh Mùi 2027 tiền vào đầy ví!',
        aiSource: 'gemini' as const,
      }
    })

    const [r1, r2] = await Promise.all([
      drawTurnIdempotent(store, { turnId: 'turn0001', claimToken: 'device-A' }, aiGenerator),
      drawTurnIdempotent(store, { turnId: 'turn0001', claimToken: 'device-A' }, aiGenerator),
    ])

    expect(aiGenerator).toHaveBeenCalledTimes(1)
    expect(r1).toEqual(r2)
    expect(store.turnsPublic.get('turn0001')?.result).toBeNull()
  })

  it('test_owner_refresh_after_draw_can_resume_to_reveal', async () => {
    const store = new InMemoryLixiStore()
    const { pub, priv } = makeTurn({ status: 'shaking', playerName: 'Hùng', claimToken: 'device-A' })
    store.seedTurn(pub, priv)

    const drawn = await drawTurnIdempotent(
      store,
      { turnId: 'turn0001', claimToken: 'device-A' },
      async () => ({
        title: 'Chiến Thần',
        wish: 'Tết vui hết nấc!',
        prophecy: '2027 rực rỡ!',
        aiSource: 'fallback',
      }),
    )

    const verified = await verifyTurnAccess(store, {
      turnId: 'turn0001',
      claimToken: 'device-A',
    })
    expect(verified.access).toBe('owner')
    expect(verified.hasDrawn).toBe(true)

    const revealed = await revealTurnTransactional(store, {
      turnId: 'turn0001',
      claimToken: 'device-A',
    })
    expect(revealed.status).toBe('revealed')
    expect(revealed.result).toEqual(drawn)
  })

  it('test_reveal_copies_result_to_public_and_updates_leaderboard_and_ledger_once', async () => {
    const store = new InMemoryLixiStore()
    const { pub, priv } = makeTurn({ status: 'shaking', playerName: 'Trang', claimToken: 'device-A' })
    store.seedTurn(pub, priv)

    await drawTurnIdempotent(
      store,
      { turnId: 'turn0001', claimToken: 'device-A' },
      async () => ({
        title: 'Nữ Hoàng Lộc',
        wish: 'Tiền vô ào ào!',
        prophecy: 'Đinh Mùi 2027 mua nhà!',
        aiSource: 'gemini',
      }),
    )

    const first = await revealTurnTransactional(store, {
      turnId: 'turn0001',
      claimToken: 'device-A',
    })
    const second = await revealTurnTransactional(store, {
      turnId: 'turn0001',
      claimToken: 'device-A',
    })

    expect(first.result).toEqual(second.result)
    const room = store.rooms.get('tet-2027')!
    const roomPriv = store.roomsPrivate.get('tet-2027')!
    expect(room.leaderboard).toHaveLength(1)
    expect(roomPriv.ledger).toHaveLength(1)
    expect(roomPriv.ledger[0]?.isPaid).toBe(false)
    expect(roomPriv.ledger[0]?.secretHint).toBe('Hay di tre')
  })

  it('test_cancelTurn_sets_cancelled_and_clears_activeTurnId', async () => {
    const store = new InMemoryLixiStore()
    const { pub, priv } = makeTurn({ status: 'ready' })
    store.seedTurn(pub, priv)

    await cancelTurn(store, { roomId: 'tet-2027', turnId: 'turn0001' })

    expect(store.turnsPublic.get('turn0001')?.status).toBe('cancelled')
    expect(store.rooms.get('tet-2027')?.activeTurnId).toBeNull()
    expect(store.rooms.get('tet-2027')?.activeTurnPath).toBeNull()
  })

  it('test_forceReveal_rescues_stuck_shaking_turn_without_claimToken', async () => {
    const store = new InMemoryLixiStore()
    const { pub, priv } = makeTurn({
      status: 'shaking',
      playerName: 'Bình',
      claimToken: 'device-lost',
    })
    store.seedTurn(pub, priv)

    // Pre-drawn result exists (or even if draw hasn't finished yet)
    await drawTurnIdempotent(
      store,
      { turnId: 'turn0001', claimToken: 'device-lost' },
      async () => ({
        title: 'Khách May Mắn',
        wish: 'Chúc mừng năm mới!',
        prophecy: '2027 phát tài!',
        aiSource: 'fallback',
      }),
    )

    const res = await revealTurnTransactional(store, {
      turnId: 'turn0001',
      bypassClaimCheck: true,
    })

    expect(res.status).toBe('revealed')
    expect(store.turnsPublic.get('turn0001')?.status).toBe('revealed')
    expect(store.rooms.get('tet-2027')?.leaderboard).toHaveLength(1)
  })

  it('test_togglePaid_updates_private_turn_and_ledger_atomically', async () => {
    const store = new InMemoryLixiStore()
    const { pub, priv } = makeTurn({ status: 'shaking', playerName: 'Vy', claimToken: 'device-A' })
    store.seedTurn(pub, priv)

    await drawTurnIdempotent(
      store,
      { turnId: 'turn0001', claimToken: 'device-A' },
      async () => ({
        title: 'Ngọc Nữ',
        wish: 'Vui vẻ!',
        prophecy: '2027 rực rỡ!',
        aiSource: 'fallback',
      }),
    )
    await revealTurnTransactional(store, { turnId: 'turn0001', claimToken: 'device-A' })

    const updatedLedger = await toggleTurnPaid(store, {
      roomId: 'tet-2027',
      turnId: 'turn0001',
      isPaid: true,
    })

    expect(store.turnsPrivate.get('turn0001')?.isPaid).toBe(true)
    expect(store.turnsPrivate.get('turn0001')?.paidAt).toBeTypeOf('number')
    expect(updatedLedger[0]?.isPaid).toBe(true)
    expect(updatedLedger[0]?.paidAt).toBeTypeOf('number')
  })

  it('test_archiveRoom_copies_to_archives_and_resets_leaderboard_and_ledger', async () => {
    const store = new InMemoryLixiStore()
    const { pub, priv } = makeTurn({ status: 'shaking', playerName: 'Khánh', claimToken: 'device-A' })
    store.seedTurn(pub, priv)

    await drawTurnIdempotent(
      store,
      { turnId: 'turn0001', claimToken: 'device-A' },
      async () => ({
        title: 'Chiến Thần',
        wish: 'Phát tài!',
        prophecy: '2027 đại thắng!',
        aiSource: 'fallback',
      }),
    )
    const revealed = await revealTurnTransactional(store, { turnId: 'turn0001', claimToken: 'device-A' })
    await toggleTurnPaid(store, { roomId: 'tet-2027', turnId: 'turn0001', isPaid: true })

    const archived = await archiveRoom(store, {
      roomId: 'tet-2027',
      nextTitle: 'Lì Xì Mùng 2',
    })

    expect(archived.room.title).toBe('Lì Xì Mùng 2')
    expect(archived.room.leaderboard).toHaveLength(0)
    expect(archived.room.activeTurnId).toBeNull()
    expect(store.roomsPrivate.get('tet-2027')?.ledger).toHaveLength(0)

    const saved = store.archives.get(archived.archiveId) as {
      totalAmount: number
      totalPaid: number
      turnCount: number
    }
    expect(saved.turnCount).toBe(1)
    expect(saved.totalAmount).toBe(revealed.result.amount)
    expect(saved.totalPaid).toBe(revealed.result.amount)
  })

  it('test_forceReveal_immediately_rescues_stalled_drawing_turn_without_waiting', async () => {
    const store = new InMemoryLixiStore()
    const { pub, priv } = makeTurn({ status: 'shaking', playerName: 'Quân', claimToken: 'device-lost' })
    priv.drawState = 'drawing'
    priv.drawnAmount = 100000
    priv.drawnResult = null
    store.seedTurn(pub, priv)

    const started = Date.now()
    const res = await revealTurnTransactional(store, {
      turnId: 'turn0001',
      bypassClaimCheck: true,
    })
    const elapsed = Date.now() - started

    expect(elapsed).toBeLessThan(300)
    expect(res.status).toBe('revealed')
    expect(res.result.amount).toBe(100000)
    expect(res.result.aiSource).toBe('fallback')
  })

  it('test_drawTurnIdempotent_never_strands_drawing_if_ai_throws', async () => {
    const store = new InMemoryLixiStore()
    const { pub, priv } = makeTurn({ status: 'shaking', playerName: 'Mai', claimToken: 'device-A' })
    store.seedTurn(pub, priv)

    const result = await drawTurnIdempotent(
      store,
      { turnId: 'turn0001', claimToken: 'device-A' },
      async () => {
        throw new Error('Unexpected AI boom')
      },
    )

    expect(result.aiSource).toBe('fallback')
    expect(store.turnsPrivate.get('turn0001')?.drawState).toBe('drawn')
    expect(store.turnsPrivate.get('turn0001')?.drawnResult).toEqual(result)
  })

  it('test_archiveRoom_cancels_in_progress_active_turn', async () => {
    const store = new InMemoryLixiStore()
    const { pub, priv } = makeTurn({ status: 'shaking', playerName: 'Đức', claimToken: 'device-A' })
    store.seedTurn(pub, priv)

    await archiveRoom(store, { roomId: 'tet-2027', nextTitle: 'Đợt Mùng 3' })

    expect(store.turnsPublic.get('turn0001')?.status).toBe('cancelled')
    expect(store.rooms.get('tet-2027')?.activeTurnId).toBeNull()
  })
})
