import { describe, expect, it } from 'vitest'
import {
  aiWishOutputSchema,
  createTurnSchema,
  joinTurnSchema,
  updateRoomSchema,
} from '../shared/schemas/lixi'

describe('shared/schemas/lixi', () => {
  it('test_createTurnSchema_rejects_empty_options', () => {
    const res = createTurnSchema.safeParse({
      allowedOptions: [],
    })
    expect(res.success).toBe(false)
  })

  it('test_createTurnSchema_rejects_nonpositive_amount_or_weight', () => {
    const zeroAmount = createTurnSchema.safeParse({
      allowedOptions: [{ amount: 0, weight: 10 }],
    })
    const zeroWeight = createTurnSchema.safeParse({
      allowedOptions: [{ amount: 10000, weight: 0 }],
    })
    expect(zeroAmount.success).toBe(false)
    expect(zeroWeight.success).toBe(false)
  })

  it('test_createTurnSchema_trims_and_caps_secretHint', () => {
    const tooLong = createTurnSchema.safeParse({
      allowedOptions: [{ amount: 50000, weight: 10 }],
      secretHint: 'a'.repeat(201),
    })
    expect(tooLong.success).toBe(false)

    const valid = createTurnSchema.safeParse({
      allowedOptions: [{ amount: 50000, weight: 10 }],
      secretHint: '  Hay bo nho hop  ',
      playerName: '  Minh  ',
    })
    expect(valid.success).toBe(true)
    if (valid.success) {
      expect(valid.data.secretHint).toBe('Hay bo nho hop')
      expect(valid.data.playerName).toBe('Minh')
    }
  })

  it('test_aiWishOutputSchema_validates_strict_fields', () => {
    const missingProphecy = aiWishOutputSchema.safeParse({
      title: 'Thánh Lì Xì',
      wish: 'Chúc mừng năm mới!',
    })
    const emptyProphecy = aiWishOutputSchema.safeParse({
      title: 'Thánh Lì Xì',
      wish: 'Chúc mừng năm mới!',
      prophecy: '   ',
    })
    const valid = aiWishOutputSchema.safeParse({
      title: 'Thánh Lì Xì',
      wish: 'Chúc mừng năm mới tiền vào như nước!',
      prophecy: 'Năm 2027 Đinh Mùi mua nhà chốt đơn cái rụp!',
    })
    expect(missingProphecy.success).toBe(false)
    expect(emptyProphecy.success).toBe(false)
    expect(valid.success).toBe(true)
  })

  it('test_joinTurnSchema_requires_valid_claimToken_and_sig', () => {
    const missingClaim = joinTurnSchema.safeParse({
      turnId: 'abc12345',
      sig: 'abcdefghijklmnopqrstuv',
      playerName: 'An',
    })
    const missingSig = joinTurnSchema.safeParse({
      turnId: 'abc12345',
      sig: '',
      claimToken: 'token-123456',
      playerName: 'An',
    })
    const valid = joinTurnSchema.safeParse({
      turnId: 'abc12345',
      sig: 'abcdefghijklmnopqrstuv',
      claimToken: 'token-123456',
      playerName: 'An',
    })
    expect(missingClaim.success).toBe(false)
    expect(missingSig.success).toBe(false)
    expect(valid.success).toBe(true)
  })

  it('updateRoomSchema accepts partial room settings and presets', () => {
    const res = updateRoomSchema.safeParse({
      title: 'Tết Đinh Mùi 2027',
      settings: { enableFakeout: true, aiTone: 'lay_loi' },
      presets: [
        {
          id: 'vip',
          name: 'Gói VIP',
          options: [{ amount: 500000, weight: 1 }],
        },
      ],
    })
    expect(res.success).toBe(true)
  })
})
