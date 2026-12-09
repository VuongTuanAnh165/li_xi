<script setup lang="ts">
import confetti from 'canvas-confetti'
import { computed, onMounted, onUnmounted, ref, watch } from 'vue'
import type { LixiTurnResult } from '../../shared/types/lixi'
import { useSound } from '../composables/useSound'
import { formatVnd } from '../utils/format'
import Envelope3D from './Envelope3D.vue'

const props = withDefaults(defineProps<{
  result: LixiTurnResult
  playerName?: string
  playAudio?: boolean
}>(), {
  playerName: '',
  playAudio: true,
})

const emit = defineEmits<{
  done: []
}>()

const { play } = useSound()

const phase = ref<'rolling' | 'tease' | 'plot_twist' | 'final'>('rolling')
const displayedAmount = ref<number>(props.result.fakeAmount ?? props.result.amount)
const screenShake = ref(false)
const timers: ReturnType<typeof setTimeout>[] = []
const intervals: ReturnType<typeof setInterval>[] = []

function clearAllTimers() {
  while (timers.length) clearTimeout(timers.pop())
  while (intervals.length) clearInterval(intervals.pop())
}

function fireGoldConfetti(intensity: 'normal' | 'jackpot') {
  if (typeof window === 'undefined') return
  const colors = ['#FFD700', '#FFF3B0', '#D90429', '#F4A261']
  confetti({
    particleCount: intensity === 'jackpot' ? 110 : 55,
    spread: intensity === 'jackpot' ? 85 : 65,
    origin: { y: 0.58 },
    colors,
  })
  if (intensity === 'jackpot') {
    timers.push(
      setTimeout(() => {
        confetti({
          particleCount: 70,
          angle: 60,
          spread: 55,
          origin: { x: 0.1, y: 0.65 },
          colors,
        })
        confetti({
          particleCount: 70,
          angle: 120,
          spread: 55,
          origin: { x: 0.9, y: 0.65 },
          colors,
        })
      }, 240),
    )
  }
}

function runSequence() {
  clearAllTimers()
  const res = props.result
  phase.value = 'rolling'
  screenShake.value = false

  // Brief number roll for 650ms
  const rollSamples = [10000, 20000, 50000, 100000, 200000, 500000]
  let idx = 0
  const rollInterval = setInterval(() => {
    displayedAmount.value = rollSamples[idx % rollSamples.length]!
    idx++
  }, 75)
  intervals.push(rollInterval)

  timers.push(
    setTimeout(() => {
      clearInterval(rollInterval)

      if (res.fakeType === 'downgrade' && res.fakeAmount) {
        phase.value = 'tease'
        displayedAmount.value = res.fakeAmount

        // 1.15s later -> KÉT! Brake sound + screen shake + drop to real amount
        timers.push(
          setTimeout(() => {
            phase.value = 'plot_twist'
            screenShake.value = true
            if (props.playAudio) play('troll_brake')
            if (typeof navigator !== 'undefined') {
              navigator.vibrate?.([80, 40, 120])
            }
            displayedAmount.value = res.amount

            timers.push(
              setTimeout(() => {
                screenShake.value = false
                phase.value = 'final'
                fireGoldConfetti('normal')
                timers.push(setTimeout(() => emit('done'), 1400))
              }, 950),
            )
          }, 1150),
        )
        return
      }

      if (res.fakeType === 'upgrade') {
        phase.value = 'tease'
        displayedAmount.value = res.fakeAmount ?? 1000

        // 1.35s later -> envelope cracks + jackpot!
        timers.push(
          setTimeout(() => {
            phase.value = 'plot_twist'
            displayedAmount.value = res.amount
            if (props.playAudio) play('jackpot')
            if (typeof navigator !== 'undefined') {
              navigator.vibrate?.([100, 50, 100, 50, 200])
            }
            fireGoldConfetti('jackpot')

            timers.push(
              setTimeout(() => {
                phase.value = 'final'
                timers.push(setTimeout(() => emit('done'), 1500))
              }, 900),
            )
          }, 1350),
        )
        return
      }

      // Direct reveal (no fakeout)
      phase.value = 'final'
      displayedAmount.value = res.amount
      if (props.playAudio && res.tier !== 'common') {
        play('jackpot')
      }
      fireGoldConfetti(res.tier === 'legendary' ? 'jackpot' : 'normal')
      timers.push(setTimeout(() => emit('done'), 1550))
    }, 650),
  )
}

const envelopeState = computed(() => {
  if (phase.value === 'tease' && props.result.fakeType === 'upgrade') return 'cracking'
  if (phase.value === 'rolling') return 'shaking'
  return 'opened'
})

const amountColorClass = computed(() => {
  if (phase.value === 'tease' && props.result.fakeType === 'upgrade') {
    return 'text-neutral-400 scale-90'
  }
  if (phase.value === 'plot_twist' && props.result.fakeType === 'downgrade') {
    return 'text-[#FF6B6B] scale-95'
  }
  return 'bg-gradient-to-b from-[#FFF3B0] via-[#FFD700] to-[#F4A261] bg-clip-text text-transparent scale-105'
})

onMounted(runSequence)
watch(() => props.result, runSequence)
onUnmounted(clearAllTimers)
</script>

<template>
  <div
    class="flex flex-col items-center justify-center text-center transition-transform"
    :class="screenShake ? 'animate-lixi-shake' : ''"
  >
    <p v-if="playerName" class="mb-3 text-sm font-semibold tracking-wider text-[#F4A261] uppercase">
      Ghế Nóng: {{ playerName }}
    </p>

    <Envelope3D :state="envelopeState" size="md" />

    <div class="mt-6 min-h-[120px]">
      <p
        v-if="phase === 'tease' && result.fakeType === 'downgrade'"
        class="mb-1 text-xs font-bold tracking-widest text-[#FFD700] uppercase animate-pulse"
      >
        Trời ơi tin được không?!
      </p>
      <p
        v-else-if="phase === 'tease' && result.fakeType === 'upgrade'"
        class="mb-1 text-xs font-semibold text-neutral-400"
      >
        Ơ kìa... sao có vẻ hơi hẻo...
      </p>
      <p
        v-else-if="phase === 'plot_twist' && result.fakeType === 'downgrade'"
        class="mb-1 text-sm font-extrabold text-[#FF6B6B]"
      >
        KÉT! Phanh gấp — Thần Tài nhầm số! 😂
      </p>
      <p
        v-else-if="(phase === 'plot_twist' || phase === 'final') && result.fakeType === 'upgrade'"
        class="mb-1 text-sm font-extrabold text-[#FFD700] animate-bounce"
      >
        💥 LẬT KÈO ĐỘC ĐẮC! NỔ HŨ RỒI!
      </p>

      <div
        class="tabular-nums text-5xl sm:text-6xl font-extrabold tracking-tight transition-all duration-300"
        :class="amountColorClass"
      >
        {{ formatVnd(displayedAmount) }}
      </div>

      <p
        v-if="phase === 'final'"
        class="mt-2 font-display text-lg font-bold text-[#FFE8B6]"
      >
        “{{ result.title }}”
      </p>
    </div>
  </div>
</template>
