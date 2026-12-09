<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref } from 'vue'
import { useRoute } from 'vue-router'
import { TROLL_SCAN_LINES } from '../../../shared/constants/lixi'
import type {
  LixiTurnPublic,
  LixiTurnResult,
  VerifyTurnResponse,
} from '../../../shared/types/lixi'
import Envelope3D from '../../components/Envelope3D.vue'
import FakeoutReveal from '../../components/FakeoutReveal.vue'
import ResultCard from '../../components/ResultCard.vue'
import { useShake } from '../../composables/useShake'
import { useSound } from '../../composables/useSound'

const route = useRoute()
const turnId = computed(() => String(route.params.turnId || '').trim())
const sig = computed(() => (typeof route.query.sig === 'string' ? route.query.sig.trim() : ''))

type Stage =
  | 'loading'
  | 'invalid'
  | 'cancelled'
  | 'claimed_by_other'
  | 'step1_ready'
  | 'step2_scan'
  | 'step3_shake'
  | 'step4_loading_draw'
  | 'step4_reveal'
  | 'step5_card'

const stage = ref<Stage>('loading')
const errorTitle = ref('')
const errorDetail = ref('')
const turn = ref<LixiTurnPublic | null>(null)
const playerNameInput = ref('')
const nameError = ref('')
const alreadyRevealedNote = ref('')

const scanProgress = ref(0)
const scanLineIndex = ref(0)
const finalResult = ref<LixiTurnResult | null>(null)
const drawError = ref('')
const isJoining = ref(false)

let claimToken = ''
let drawPromise: Promise<{ ok: boolean; result: LixiTurnResult }> | null = null
let scanTimer: ReturnType<typeof setInterval> | null = null
let scanLineTimer: ReturnType<typeof setInterval> | null = null

const { isMuted, unlockAudio, play, stop, stopAll, toggleMute } = useSound()

function getOrCreateClaimToken(id: string): string {
  const key = `lixi_claim_${id}`
  try {
    const existing = localStorage.getItem(key)
    if (existing && existing.length >= 8) return existing
  } catch {
    // Storage blocked in strict private mode
  }

  const bytes = new Uint8Array(12)
  if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
    crypto.getRandomValues(bytes)
  } else {
    for (let i = 0; i < bytes.length; i++) bytes[i] = Math.floor(Math.random() * 256)
  }
  const fresh = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('')
  try {
    localStorage.setItem(key, fresh)
  } catch {
    // Fallback in-memory only
  }
  return fresh
}

function triggerDrawInBackground() {
  if (drawPromise) return
  drawPromise = $fetch<{ ok: boolean; result: LixiTurnResult }>('/api/lixi/draw', {
    method: 'POST',
    body: {
      turnId: turnId.value,
      sig: sig.value,
      claimToken,
    },
  })
}

const shake = useShake({
  onThreshold10() {
    triggerDrawInBackground()
  },
  onStepPulse() {
    if (typeof navigator !== 'undefined') {
      navigator.vibrate?.(25)
    }
    play('shake', { restart: false, volume: 0.75 })
  },
  onComplete() {
    stop('shake')
    stop('drumroll')
    proceedToReveal()
  },
})

function clearScanTimers() {
  if (scanTimer) {
    clearInterval(scanTimer)
    scanTimer = null
  }
  if (scanLineTimer) {
    clearInterval(scanLineTimer)
    scanLineTimer = null
  }
}

onUnmounted(() => {
  clearScanTimers()
  shake.stop()
  stopAll()
})

async function verifyOnLoad() {
  stage.value = 'loading'
  if (!turnId.value || !sig.value) {
    stage.value = 'invalid'
    errorTitle.value = 'Mã QR thiếu chữ ký bảo mật'
    errorDetail.value = 'Vui lòng quét lại đúng mã QR trên máy Chủ Xị.'
    return
  }

  claimToken = getOrCreateClaimToken(turnId.value)

  try {
    const res = await $fetch<VerifyTurnResponse>('/api/lixi/verify', {
      query: {
        turnId: turnId.value,
        sig: sig.value,
        claimToken,
      },
    })

    turn.value = res.turn
    playerNameInput.value = res.turn.playerName || ''

    if (res.access === 'cancelled') {
      stage.value = 'cancelled'
      return
    }
    if (res.access === 'claimed_by_other') {
      stage.value = 'claimed_by_other'
      return
    }
    if (res.access === 'revealed' && res.turn.result) {
      finalResult.value = res.turn.result
      alreadyRevealedNote.value = 'Bạn mở lì xì rồi còn quét lại làm gì nữa! 😄 Đây là kết quả đã chốt:'
      stage.value = 'step5_card'
      return
    }
    if (res.access === 'owner' && res.hasDrawn) {
      // Owner refreshed mid-shake after draw finished -> jump directly to Step 4 reveal
      await proceedToReveal()
      return
    }

    stage.value = 'step1_ready'
  } catch (err: unknown) {
    const status = (err as { statusCode?: number; response?: { status?: number } })?.statusCode
      ?? (err as { response?: { status?: number } })?.response?.status
    stage.value = 'invalid'
    errorTitle.value = status === 403 ? 'Mã QR không hợp lệ!' : 'Không tìm thấy lượt lì xì'
    errorDetail.value = 'Mã QR có thể bị lỗi hoặc đã hết hạn. Nhờ Chủ Xị tạo mã mới nhé.'
  }
}

onMounted(verifyOnLoad)

async function startStep2Scan() {
  nameError.value = ''
  const trimmedName = playerNameInput.value.trim()
  if (!turn.value?.playerNameLocked && !trimmedName) {
    nameError.value = 'Nhập tên của bạn để Thần Tài biết đường phát lộc nhé!'
    return
  }

  // Must unlock audio & request iOS motion permission synchronously in user gesture
  unlockAudio()
  shake.requestPermissionSync()

  isJoining.value = true
  try {
    const joined = await $fetch<{ ok: boolean; playerName: string; status: LixiTurnPublic['status'] }>(
      '/api/lixi/join',
      {
        method: 'POST',
        body: {
          turnId: turnId.value,
          sig: sig.value,
          claimToken,
          playerName: trimmedName || undefined,
        },
      },
    )

    if (turn.value) {
      turn.value.playerName = joined.playerName
      turn.value.playerNameLocked = true
      turn.value.status = joined.status
    }

    stage.value = 'step2_scan'
    scanProgress.value = 0
    scanLineIndex.value = 0
    play('scan')
    if (typeof navigator !== 'undefined') {
      navigator.vibrate?.([40, 30, 40])
    }

    clearScanTimers()
    scanLineTimer = setInterval(() => {
      scanLineIndex.value = (scanLineIndex.value + 1) % TROLL_SCAN_LINES.length
    }, 450)

    const startedAt = Date.now()
    const durationMs = 2000
    scanTimer = setInterval(() => {
      const pct = Math.min(100, ((Date.now() - startedAt) / durationMs) * 100)
      scanProgress.value = Math.round(pct)
      if (pct >= 100) {
        clearScanTimers()
        stop('scan')
        enterStep3Shake()
      }
    }, 40)
  } catch (err: unknown) {
    const status = (err as { statusCode?: number; response?: { status?: number } })?.statusCode
      ?? (err as { response?: { status?: number } })?.response?.status
    if (status === 409) {
      await verifyOnLoad()
      return
    }
    nameError.value = 'Không thể bắt đầu lượt chơi. Kiểm tra mạng và thử lại!'
  } finally {
    isJoining.value = false
  }
}

async function enterStep3Shake() {
  stage.value = 'step3_shake'
  drawError.value = ''

  // Notify TV/Admin that player entered shaking state
  $fetch('/api/lixi/shake', {
    method: 'POST',
    body: { turnId: turnId.value, sig: sig.value, claimToken },
  }).catch(() => {})

  play('drumroll', { loop: true, volume: 0.7 })
  shake.start()
}

async function proceedToReveal() {
  stage.value = 'step4_loading_draw'
  drawError.value = ''

  try {
    if (drawPromise) {
      await drawPromise
    }

    const revealed = await $fetch<{ ok: boolean; status: 'revealed'; result: LixiTurnResult }>(
      '/api/lixi/reveal',
      {
        method: 'POST',
        body: {
          turnId: turnId.value,
          sig: sig.value,
          claimToken,
        },
      },
    )

    finalResult.value = revealed.result
    stage.value = 'step4_reveal'
  } catch (err: unknown) {
    const status = (err as { statusCode?: number; response?: { status?: number } })?.statusCode
      ?? (err as { response?: { status?: number } })?.response?.status
    if (status === 409) {
      await verifyOnLoad()
      return
    }
    drawError.value = 'Mạng hơi chập chờn lúc thỉnh Thần Tài. Bấm thử lại nhé!'
  }
}

function retryReveal() {
  drawPromise = null
  triggerDrawInBackground()
  proceedToReveal()
}

const currentScanLine = computed(() => TROLL_SCAN_LINES[scanLineIndex.value] || TROLL_SCAN_LINES[0])
const playerDisplayName = computed(() => turn.value?.playerName || playerNameInput.value.trim() || 'Người chơi')
</script>

<template>
  <main class="safe-area-inset relative flex min-h-dvh flex-col items-center justify-between overflow-x-hidden px-5 py-6">
    <!-- Ambient Glow -->
    <div class="pointer-events-none fixed inset-x-0 top-0 h-72 bg-gradient-to-b from-[#D90429]/25 to-transparent" />

    <!-- Top Bar -->
    <header class="relative z-10 flex w-full max-w-md items-center justify-between">
      <span class="rounded-full border border-[#FFD700]/40 bg-[#2A0606]/80 px-3 py-1 text-[11px] font-bold tracking-wider text-[#FFD700] uppercase">
        Ghế Nóng 2027
      </span>

      <button
        type="button"
        class="rounded-full border border-white/15 bg-black/30 px-3 py-1 text-xs font-semibold text-[#FFE8B6]"
        @click="toggleMute"
      >
        {{ isMuted ? '🔇 Đang tắt tiếng' : '🔊 Âm thanh' }}
      </button>
    </header>

    <!-- Main Stage -->
    <section class="relative z-10 my-auto flex w-full max-w-md flex-col items-center py-6 text-center">
      <!-- LOADING -->
      <div v-if="stage === 'loading'" class="space-y-3 py-16">
        <div class="mx-auto h-10 w-10 animate-spin rounded-full border-4 border-[#FFD700]/30 border-t-[#FFD700]" />
        <p class="text-sm font-medium text-[#FFE8B6]/80">
          Đang kiểm tra phong bao lì xì...
        </p>
      </div>

      <!-- INVALID / CANCELLED / CLAIMED -->
      <div
        v-else-if="stage === 'invalid' || stage === 'cancelled' || stage === 'claimed_by_other'"
        class="w-full rounded-3xl border border-[#FFD700]/30 bg-[#2A0606]/90 p-7 shadow-2xl"
      >
        <div class="text-4xl">
          {{ stage === 'claimed_by_other' ? '👀' : stage === 'cancelled' ? '🚫' : '⚠️' }}
        </div>
        <h1 class="mt-3 text-xl font-extrabold text-[#FFD700]">
          {{
            stage === 'cancelled'
              ? 'Lượt này đã bị Chủ Xị thu hồi!'
              : stage === 'claimed_by_other'
                ? 'Ghế nóng đang có người ngồi!'
                : errorTitle
          }}
        </h1>
        <p class="mt-2 text-sm text-[#FFE8B6]/80">
          {{
            stage === 'cancelled'
              ? 'Chủ Xị vừa bấm hủy mã QR này. Chờ quét mã mới nha!'
              : stage === 'claimed_by_other'
                ? 'Có người nhanh tay hơn đang lắc lượt này rồi. Đợi lượt sau nhé!'
                : errorDetail
          }}
        </p>
      </div>

      <!-- STEP 1: READY -->
      <div v-else-if="stage === 'step1_ready'" class="flex w-full flex-col items-center gap-6">
        <Envelope3D state="idle" size="md" />

        <div class="w-full space-y-4">
          <div v-if="turn?.playerNameLocked">
            <p class="text-xs font-bold tracking-widest text-[#F4A261] uppercase">
              Xin mời lên ghế nóng
            </p>
            <h1 class="mt-1 font-display text-3xl font-extrabold text-[#FFD700]">
              {{ turn.playerName }}
            </h1>
          </div>

          <div v-else class="text-left">
            <label for="player-name" class="mb-1.5 block text-xs font-bold text-[#FFD700]">
              Tên của bạn (để in lên Thẻ Lộc &amp; Bảng Vàng)
            </label>
            <input
              id="player-name"
              v-model="playerNameInput"
              type="text"
              maxlength="30"
              placeholder="Nhập tên bạn vào đây..."
              class="w-full rounded-2xl border-2 border-[#FFD700]/45 bg-[#2A0606] px-4 py-3.5 text-base font-bold text-[#FFF8E7] placeholder:text-neutral-500 focus:border-[#FFD700] focus:outline-none"
            >
          </div>

          <p v-if="nameError" class="rounded-xl bg-[#D90429]/25 px-3 py-2 text-xs font-semibold text-[#FFB3B3]">
            {{ nameError }}
          </p>

          <button
            type="button"
            :disabled="isJoining"
            class="animate-lixi-glow w-full rounded-2xl bg-gradient-to-r from-[#FFD700] via-[#FFC300] to-[#F4A261] px-6 py-4 text-base font-extrabold text-[#3B0606] shadow-xl transition active:scale-[0.97] disabled:opacity-60"
            @click="startStep2Scan"
          >
            {{ isJoining ? 'Đang kết nối...' : '🖐️ Đặt tay khai ấn nhân phẩm' }}
          </button>
        </div>
      </div>

      <!-- STEP 2: SCANNING (2s) -->
      <div v-else-if="stage === 'step2_scan'" class="flex w-full flex-col items-center gap-6">
        <Envelope3D state="scanning" size="md" />

        <div class="w-full space-y-3">
          <p class="text-sm font-bold text-[#FFD700] animate-pulse">
            {{ currentScanLine }}
          </p>

          <div class="h-3 w-full overflow-hidden rounded-full bg-[#2A0606] ring-1 ring-[#FFD700]/40">
            <div
              class="h-full rounded-full bg-gradient-to-r from-[#D90429] via-[#F4A261] to-[#FFD700] transition-all duration-75"
              :style="{ width: `${scanProgress}%` }"
            />
          </div>

          <p class="tabular-nums text-xs font-semibold text-[#FFE8B6]/70">
            Đang quét khí vận: {{ scanProgress }}%
          </p>
        </div>
      </div>

      <!-- STEP 3: SHAKING / TAP-HOLD FALLBACK -->
      <div v-else-if="stage === 'step3_shake'" class="flex w-full flex-col items-center gap-5">
        <Envelope3D state="shaking" size="md" :progress="shake.progress.value" />

        <div class="w-full space-y-3">
          <h2 class="text-xl font-extrabold text-[#FFD700]">
            {{ shake.mode.value === 'motion' ? 'LẮC MẠNH ĐIỆN THOẠI!' : 'CHẠM LIÊN TỤC TỤ KHÍ!' }}
          </h2>
          <p class="text-xs text-[#FFE8B6]/80">
            {{
              shake.mode.value === 'motion'
                ? 'Lắc đều tay để mở phong bao! (Cũng có thể bấm nút bên dưới)'
                : 'Chạm liên tục hoặc nhấn giữ nút vàng bên dưới để nạp đủ 100%!'
            }}
          </p>

          <div class="h-4 w-full overflow-hidden rounded-full bg-[#2A0606] ring-2 ring-[#FFD700]/50">
            <div
              class="h-full rounded-full bg-gradient-to-r from-[#D90429] via-[#F4A261] to-[#FFD700] transition-all duration-100"
              :style="{ width: `${shake.progress.value}%` }"
            />
          </div>
          <p class="tabular-nums text-sm font-extrabold text-[#FFD700]">
            {{ Math.round(shake.progress.value) }}%
          </p>

          <button
            type="button"
            class="w-full select-none rounded-2xl border-2 border-[#FFF3B0] bg-gradient-to-r from-[#D90429] to-[#B0041E] py-4 text-base font-extrabold text-[#FFD700] shadow-[0_10px_30px_rgba(217,4,41,0.5)] active:scale-95"
            @click="shake.triggerManualTap()"
            @pointerdown="shake.setManualHolding(true)"
            @pointerup="shake.setManualHolding(false)"
            @pointercancel="shake.setManualHolding(false)"
            @pointerleave="shake.setManualHolding(false)"
          >
            🔥 CHẠM / GIỮ ĐỂ TỤ KHÍ
          </button>
        </div>
      </div>

      <!-- STEP 4A: WAITING FOR DRAW / REVEAL -->
      <div v-else-if="stage === 'step4_loading_draw'" class="space-y-4 py-12">
        <Envelope3D state="cracking" size="md" />
        <p class="text-sm font-bold text-[#FFD700] animate-pulse">
          {{ drawError ? 'Ối, mạng hơi lag!' : 'Đang thỉnh Thần Tài chốt số...' }}
        </p>
        <div v-if="drawError" class="space-y-3">
          <p class="text-xs text-rose-200">{{ drawError }}</p>
          <button
            type="button"
            class="rounded-2xl bg-[#FFD700] px-6 py-3 text-sm font-extrabold text-[#3B0606]"
            @click="retryReveal"
          >
            Thử mở bao lại
          </button>
        </div>
      </div>

      <!-- STEP 4B: FAKEOUT REVEAL ANIMATION -->
      <FakeoutReveal
        v-else-if="stage === 'step4_reveal' && finalResult"
        :result="finalResult"
        :player-name="playerDisplayName"
        :play-audio="!isMuted"
        @done="stage = 'step5_card'"
      />

      <!-- STEP 5: 9:16 RESULT CARD -->
      <ResultCard
        v-else-if="stage === 'step5_card' && finalResult"
        :result="finalResult"
        :player-name="playerDisplayName"
        :already-revealed-note="alreadyRevealedNote"
      />
    </section>

    <footer class="relative z-10 text-[11px] text-[#FFE8B6]/40">
      Lì Xì Ghế Nóng • Đinh Mùi 2027
    </footer>
  </main>
</template>
