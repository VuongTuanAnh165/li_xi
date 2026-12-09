import { describe, expect, it } from 'vitest'
import {
  classifyTier,
  computeFakeout,
  pickWeightedOption,
} from '../server/utils/random'
import type { LixiOption } from '../shared/types/lixi'

const MULTI_OPTIONS: LixiOption[] = [
  { amount: 10000, weight: 50 },
  { amount: 50000, weight: 30 },
  { amount: 200000, weight: 20 },
]

function sequenceRng(values: number[]): () => number {
  let idx = 0
  return () => {
    const v = values[idx % values.length]!
    idx++
    return v
  }
}

describe('server/utils/random', () => {
  it('test_pickWeightedOption_respects_weights_and_boundaries', () => {
    expect(pickWeightedOption(MULTI_OPTIONS, () => 0).amount).toBe(10000)
    expect(pickWeightedOption(MULTI_OPTIONS, () => 0.499).amount).toBe(10000)
    expect(pickWeightedOption(MULTI_OPTIONS, () => 0.5).amount).toBe(50000)
    expect(pickWeightedOption(MULTI_OPTIONS, () => 0.799).amount).toBe(50000)
    expect(pickWeightedOption(MULTI_OPTIONS, () => 0.8).amount).toBe(200000)
    expect(pickWeightedOption(MULTI_OPTIONS, () => 0.999999).amount).toBe(200000)
  })

  it('test_single_option_never_crashes_and_handles_fakeout', () => {
    const single: LixiOption[] = [{ amount: 50000, weight: 1 }]
    const picked = pickWeightedOption(single, () => 0.5)
    expect(picked.amount).toBe(50000)

    const tier = classifyTier(50000, single)
    expect(tier).toBe('rare')

    const fake = computeFakeout(50000, single, true, () => 0.2)
    expect(fake.tier).toBe('rare')
    expect(fake.fakeType).toBeNull()
    expect(fake.fakeAmount).toBeNull()
  })

  it('test_computeFakeout_returns_null_when_disabled', () => {
    const res = computeFakeout(10000, MULTI_OPTIONS, false, () => 0.1)
    expect(res).toEqual({
      fakeAmount: null,
      fakeType: null,
      tier: 'common',
    })
  })

  it('test_computeFakeout_probabilistic_triggers_downgrade_on_low_and_upgrade_on_high', () => {
    // Low prize triggers downgrade when rng < 0.65
    const downgrade = computeFakeout(10000, MULTI_OPTIONS, true, sequenceRng([0.2]))
    expect(downgrade.tier).toBe('common')
    expect(downgrade.fakeType).toBe('downgrade')
    expect(downgrade.fakeAmount).toBe(200000)

    // Low prize skips fakeout when rng >= 0.65 (anti-predictability)
    const directLow = computeFakeout(10000, MULTI_OPTIONS, true, sequenceRng([0.85]))
    expect(directLow.fakeType).toBeNull()
    expect(directLow.fakeAmount).toBeNull()

    // Top prize triggers upgrade from 1000đ when rng < 0.65
    const upgrade = computeFakeout(200000, MULTI_OPTIONS, true, sequenceRng([0.3]))
    expect(upgrade.tier).toBe('legendary')
    expect(upgrade.fakeType).toBe('upgrade')
    expect(upgrade.fakeAmount).toBe(1000)
  })

  it('test_classifyTier_relative_to_turn_options', () => {
    expect(classifyTier(10000, MULTI_OPTIONS)).toBe('common')
    expect(classifyTier(50000, MULTI_OPTIONS)).toBe('rare')
    expect(classifyTier(200000, MULTI_OPTIONS)).toBe('legendary')

    const twoOptions: LixiOption[] = [
      { amount: 20000, weight: 80 },
      { amount: 100000, weight: 20 },
    ]
    expect(classifyTier(20000, twoOptions)).toBe('common')
    expect(classifyTier(100000, twoOptions)).toBe('legendary')
  })
})
