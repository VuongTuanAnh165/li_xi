<script setup lang="ts">
import { computed, onUnmounted, ref, watch } from 'vue'
import type { LixiTurnPublic } from '../../shared/types/lixi'
import { useFirebaseClient } from '../composables/useFirebaseClient'
import { formatVnd } from '../utils/format'
import QrDisplay from './QrDisplay.vue'

const props = defineProps<{
  open: boolean
  turnId: string
  qrUrl: string
  initialTurn: LixiTurnPublic | null
  isPaid: boolean
}>()

const emit = defineEmits<{
  close: []
  cancel: [turnId: string]
  forceReveal: [turnId: string]
  togglePaid: [turnId: string, nextPaid: boolean]
  revealed: []
}>()

const { subscribeTurn } = useFirebaseClient()
const liveTurn = ref<LixiTurnPublic | null>(props.initialTurn)
const copied = ref(false)
const elapsedWaitingSec = ref(0)
const actionBusy = ref(false)

let unsub: (() => void) | null = null
let clockTimer: ReturnType<typeof setInterval> | null = null
let lastReportedRevealedTurnId = ''

function cleanupListeners() {
  if (unsub) {
    unsub()
    unsub = null
  }
  if (clockTimer) {
    clearInterval(clockTimer)
    clockTimer = null
  }
}

watch(
  () => [props.open, props.turnId, props.initialTurn] as const,
  ([isOpen, turnId, init]) => {
    cleanupListeners()
    liveTurn.value = init
    elapsedWaitingSec.value = 0

    if (!isOpen || !turnId) return

    unsub = subscribeTurn(turnId, (turn) => {
      if (!turn) return
      liveTurn.value = turn
      if (turn.status === 'revealed' && lastReportedRevealedTurnId !== turn.turnId) {
        lastReportedRevealedTurnId = turn.turnId
        emit('revealed')
      }
    })

    clockTimer = setInterval(() => {
      if (liveTurn.value?.status === 'shaking' || liveTurn.value?.status === 'scanning') {
        elapsedWaitingSec.value++
      } else {
        elapsedWaitingSec.value = 0
      }
    }, 1000)
  },
  { immediate: true },
)

onUnmounted(cleanupListeners)

const statusBadge = computed(() => {
  const s = liveTurn.value?.status ?? 'ready'
  if (s === 'ready') return { label: 'Chờ khách quét QR...', color: 'bg-amber-500/20 text-amber-300 border-amber-400/40' }
  if (s === 'scanning') return { label: `Đang quét nhân phẩm: ${liveTurn.value?.playerName || '...'}`, color: 'bg-sky-500/20 text-sky-300 border-sky-400/40' }
  if (s === 'shaking') return { label: `${liveTurn.value?.playerName || 'Khách'} đang lắc tụ khí...`, color: 'bg-rose-500/25 text-rose-200 border-rose-400/50 animate-pulse' }
  if (s === 'revealed') return { label: 'Đã mở bao lì xì!', color: 'bg-emerald-500/20 text-emerald-300 border-emerald-400/40' }
  return { label: 'Lượt đã bị hủy', color: 'bg-neutral-500/20 text-neutral-300 border-neutral-400/40' }
})

const canForceReveal = computed(() => {
  const s = liveTurn.value?.status
  return (s === 'shaking' && elapsedWaitingSec.value >= 10) || (s === 'scanning' && elapsedWaitingSec.value >= 20)
})

async function copyQrUrl() {
  if (!props.qrUrl || typeof navigator === 'undefined') return
  try {
    await navigator.clipboard.writeText(props.qrUrl)
    copied.value = true
    setTimeout(() => { copied.value = false }, 2000)
  } catch {
    // ignore clipboard restrictions
  }
}

async function handleAction(fn: () => void) {
  actionBusy.value = true
  try {
    fn()
  } finally {
    setTimeout(() => { actionBusy.value = false }, 400)
  }
}
</script>

<template>
  <Teleport to="body">
    <div
      v-if="open"
      class="safe-area-inset fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-0 backdrop-blur-sm sm:p-6"
    >
      <div class="flex h-full w-full flex-col justify-between overflow-y-auto bg-[#1A0505] p-5 sm:h-auto sm:max-h-[92dvh] sm:max-w-md sm:rounded-3xl sm:border sm:border-[#FFD700]/40 sm:shadow-2xl">
        <!-- Header -->
        <div class="flex items-center justify-between gap-2">
          <div>
            <p class="text-[11px] font-bold tracking-widest text-[#F4A261] uppercase">
              Ghế Nóng Trực Tiếp
            </p>
            <h2 class="text-lg font-extrabold text-[#FFF8E7]">
              {{ liveTurn?.playerName || 'Khách lên sóng' }}
            </h2>
          </div>
          <button
            type="button"
            class="rounded-xl border border-white/15 bg-white/5 px-3 py-1.5 text-xs font-semibold text-[#FFE8B6]"
            @click="emit('close')"
          >
            Đóng
          </button>
        </div>

        <!-- Status Pill -->
        <div class="my-3 flex justify-center">
          <span
            class="inline-flex items-center rounded-full border px-4 py-1.5 text-xs font-bold"
            :class="statusBadge.color"
          >
            {{ statusBadge.label }}
          </span>
        </div>

        <!-- Main Body: either Result (when revealed) or Giant QR -->
        <div
          v-if="liveTurn?.status === 'revealed' && liveTurn.result"
          class="my-auto rounded-3xl border border-[#FFD700]/50 bg-gradient-to-b from-[#6E0010]/70 to-[#2A0404] p-6 text-center"
        >
          <p class="text-xs font-bold tracking-widest text-[#F4A261] uppercase">
            {{ liveTurn.playerName || 'Người chơi' }} vừa bốc được
          </p>
          <p class="mt-2 tabular-nums text-5xl font-extrabold text-[#FFD700]">
            {{ formatVnd(liveTurn.result.amount) }}
          </p>
          <p class="font-display mt-2 text-lg font-bold text-[#FFE8B6]">
            “{{ liveTurn.result.title }}”
          </p>
          <p class="mt-3 text-xs leading-relaxed text-[#FFF8E7]/80">
            {{ liveTurn.result.wish }}
          </p>

          <button
            type="button"
            :disabled="actionBusy"
            class="mt-6 w-full rounded-2xl px-5 py-3.5 text-sm font-extrabold transition active:scale-[0.98]"
            :class="isPaid
              ? 'border border-emerald-400/50 bg-emerald-500/20 text-emerald-200'
              : 'bg-gradient-to-r from-[#FFD700] to-[#F4A261] text-[#3B0606] shadow-lg'"
            @click="handleAction(() => emit('togglePaid', turnId, !isPaid))"
          >
            {{ isPaid ? '✓ Đã trao tiền lì xì' : 'Đánh dấu ✓ Đã trao tiền' }}
          </button>
        </div>

        <div v-else class="my-auto flex flex-col items-center gap-4 py-2">
          <QrDisplay
            :value="qrUrl"
            :size="260"
            label="Đưa màn hình cho người chơi quét bằng Camera / Zalo"
          />

          <button
            type="button"
            class="rounded-xl border border-[#FFD700]/35 bg-[#FFD700]/10 px-4 py-2 text-xs font-bold text-[#FFD700] active:scale-95"
            @click="copyQrUrl"
          >
            {{ copied ? '✓ Đã sao chép link chơi!' : '📋 Sao chép link gửi Zalo' }}
          </button>
        </div>

        <!-- Footer Controls -->
        <div class="mt-4 flex flex-col gap-2.5 pt-2">
          <button
            v-if="canForceReveal"
            type="button"
            :disabled="actionBusy"
            class="w-full rounded-xl border border-amber-400/50 bg-amber-500/20 py-2.5 text-xs font-bold text-amber-200"
            @click="handleAction(() => emit('forceReveal', turnId))"
          >
            ⚡ Khách bị đơ mạng? Ép chốt &amp; hiện kết quả ngay
          </button>

          <div class="flex gap-2.5">
            <button
              v-if="liveTurn?.status !== 'revealed' && liveTurn?.status !== 'cancelled'"
              type="button"
              :disabled="actionBusy"
              class="flex-1 rounded-2xl border border-rose-500/40 bg-rose-950/50 py-3 text-xs font-bold text-rose-200 active:scale-[0.98]"
              @click="handleAction(() => emit('cancel', turnId))"
            >
              Hủy lượt này
            </button>

            <button
              type="button"
              class="flex-1 rounded-2xl bg-white/10 py-3 text-xs font-bold text-[#FFF8E7] active:scale-[0.98]"
              @click="emit('close')"
            >
              {{ liveTurn?.status === 'revealed' ? 'Lượt tiếp theo →' : 'Thu gọn' }}
            </button>
          </div>
        </div>
      </div>
    </div>
  </Teleport>
</template>
