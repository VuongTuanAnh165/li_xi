import { randomInt } from 'node:crypto'
import type { FakeType, LixiOption, PrizeTier } from '../../shared/types/lixi'

const FAKEOUT_PROBABILITY_COMMON = 0.65
const FAKEOUT_PROBABILITY_LEGENDARY = 0.65
const FAKEOUT_PROBABILITY_RARE = 0.4

function cryptoRng(): number {
  return randomInt(0, 1_000_000) / 1_000_000
}

export function pickWeightedOption(
  options: LixiOption[],
  rng: () => number = cryptoRng,
): LixiOption {
  if (options.length === 0) {
    throw new Error('allowedOptions must not be empty')
  }
  if (options.length === 1) {
    return options[0]!
  }

  const totalWeight = options.reduce((sum, opt) => sum + opt.weight, 0)
  if (!(totalWeight > 0)) {
    throw new Error('Total weight must be positive')
  }

  const roll = Math.min(Math.max(rng(), 0), 0.999999999) * totalWeight
  let acc = 0
  for (const opt of options) {
    acc += opt.weight
    if (roll < acc) {
      return opt
    }
  }
  return options[options.length - 1]!
}

export function classifyTier(amount: number, options: LixiOption[]): PrizeTier {
  const uniqueSorted = Array.from(new Set(options.map((o) => o.amount))).sort((a, b) => a - b)
  if (uniqueSorted.length <= 1) {
    return 'rare'
  }
  const min = uniqueSorted[0]!
  const max = uniqueSorted[uniqueSorted.length - 1]!
  if (amount >= max) return 'legendary'
  if (amount <= min) return 'common'
  return 'rare'
}

export function computeFakeout(
  amount: number,
  options: LixiOption[],
  enableFakeout: boolean,
  rng: () => number = cryptoRng,
): { fakeAmount: number | null; fakeType: FakeType; tier: PrizeTier } {
  const tier = classifyTier(amount, options)
  if (!enableFakeout) {
    return { fakeAmount: null, fakeType: null, tier }
  }

  const uniqueSorted = Array.from(new Set(options.map((o) => o.amount))).sort((a, b) => a - b)
  if (uniqueSorted.length <= 1) {
    return { fakeAmount: null, fakeType: null, tier }
  }

  const maxAmount = uniqueSorted[uniqueSorted.length - 1]!
  const roll = rng()

  if (tier === 'legendary') {
    if (roll < FAKEOUT_PROBABILITY_LEGENDARY) {
      return {
        fakeAmount: 1000,
        fakeType: 'upgrade',
        tier,
      }
    }
    return { fakeAmount: null, fakeType: null, tier }
  }

  if (tier === 'common') {
    if (roll < FAKEOUT_PROBABILITY_COMMON && maxAmount > amount) {
      return {
        fakeAmount: maxAmount,
        fakeType: 'downgrade',
        tier,
      }
    }
    return { fakeAmount: null, fakeType: null, tier }
  }

  // 'rare' (mid-range): occasional downgrade fakeout from maxAmount to avoid predictability
  if (roll < FAKEOUT_PROBABILITY_RARE && maxAmount > amount) {
    return {
      fakeAmount: maxAmount,
      fakeType: 'downgrade',
      tier,
    }
  }

  return { fakeAmount: null, fakeType: null, tier }
}
