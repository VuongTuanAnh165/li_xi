<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import type {
  LeaderboardEntry,
  LixiRoomPublic,
  LixiTurnPublic,
} from '../../../shared/types/lixi'
import Envelope3D from '../../components/Envelope3D.vue'
import FakeoutReveal from '../../components/FakeoutReveal.vue'
import QrDisplay from '../../components/QrDisplay.vue'
import { useFirebaseClient } from '../../composables/useFirebaseClient'
import { useSound } from '../../composables/useSound'
import { formatVnd } from '../../utils/format'

const route = useRoute()
const roomId = computed(() => String(route.params.roomId || 'tet-2027').trim())

const { subscribeRoom, subscribeTurn } = useFirebaseClient()
const { isMuted, unlockAudio, play, stop, stopAll, toggleMute } = useSound()

const audioPromptOpen = ref(true)
const room = ref<LixiRoomPublic | null>(null)
const activeTurn = ref<LixiTurnPublic | null>(null)
const showBoardOverride = ref(false)
const revealSummaryPhase = ref(false)
const shakeVisualProgress = ref(15)

let unsubRoom: (() => void) | null = null
let unsubTurn: (() => void) | null = null
let lastTurnId = ''
let lastStatus = ''
let returnToBoardTimer: ReturnType<typeof setTimeout> | null = null
let shakePulseTimer: ReturnType<typeof setInterval> | null = null

function clearTimers() {
  if (returnToBoardTimer) {
    clearTimeout(returnToBoardTimer)
    returnToBoardTimer = null
  }
  if (shakePulseTimer) {
    clearInterval(shakePulseTimer)
    shakePulseTimer = null
  }
}

function handleEnableTvAudio(goFullscreen = false) {
  unlockAudio()
  audioPromptOpen.value = false
  if (goFullscreen && typeof document !== 'undefined' && document.documentElement.requestFullscreen) {
    document.documentElement.requestFullscreen().catch(() => {})
  }
}

function toggleFullscreen() {
  if (typeof document === 'undefined') return
  if (!document.fullscreenElement) {
    document.documentElement.requestFullscreen?.().catch(() => {})
  } else {
    document.exitFullscreen?.().catch(() => {})
  }
}

onMounted(() => {
  unsubRoom = subscribeRoom(roomId.value, (nextRoom) => {
    room.value = nextRoom
    const nextTurnId = nextRoom?.activeTurnId || ''

    if (nextTurnId !== lastTurnId) {
      lastTurnId = nextTurnId
      lastStatus = ''
      showBoardOverride.value = false
      revealSummaryPhase.value = false
      clearTimers()
      stopAll()

      if (unsubTurn) {
        unsubTurn()
        unsubTurn = null
      }
      activeTurn.value = null

      if (nextTurnId) {
        unsubTurn = subscribeTurn(nextTurnId, (turn) => {
          activeTurn.value = turn
        })
      }
    }
  })
})

watch(
  () => [activeTurn.value?.turnId, activeTurn.value?.status] as const,
  ([tid, status]) => {
    if (!tid || !status || status === lastStatus) return
    const prev = lastStatus
    lastStatus = status
    clearTimers()

    if (status === 'scanning') {
      showBoardOverride.value = false
      revealSummaryPhase.value = false
      play('scan')
    } else if (status === 'shaking') {
      showBoardOverride.value = false
      revealSummaryPhase.value = false
      stop('scan')
      play('drumroll', { loop: true, volume: 0.85 })
      shakeVisualProgress.value = 12
      shakePulseTimer = setInterval(() => {
        shakeVisualProgress.value = Math.min(98, shakeVisualProgress.value + 3.2)
      }, 120)
    } else if (status === 'revealed') {
      stop('scan')
      stop('drumroll')
      // Only play reveal animation when transitioning live or newly spotlighted
      if (prev === '' || prev === 'ready' || prev === 'scanning' || prev === 'shaking') {
        showBoardOverride.value = false
        revealSummaryPhase.value = false
      }
    } else if (status === 'cancelled') {
      stopAll()
      showBoardOverride.value = true
    }
  },
)

function onRevealAnimationDone() {
  revealSummaryPhase.value = true
  clearTimers()
  returnToBoardTimer = setTimeout(() => {
    showBoardOverride.value = true
  }, 8000)
}

onUnmounted(() => {
  clearTimers()
  stopAll()
  if (unsubTurn) unsubTurn()
  if (unsubRoom) unsubRoom()
})

const fullQrUrl = computed(() => {
  if (!room.value?.activeTurnPath) return ''
  if (typeof window === 'undefined') return room.value.activeTurnPath
  return `${window.location.origin}${room.value.activeTurnPath}`
})

const currentScene = computed<'board' | 'qr' | 'scan' | 'shake' | 'reveal'>(() => {
  if (showBoardOverride.value || !activeTurn.value) return 'board'
  const s = activeTurn.value.status
  if (s === 'ready') return 'qr'
  if (s === 'scanning') return 'scan'
  if (s === 'shaking') return 'shake'
  if (s === 'revealed' && activeTurn.value.result) return 'reveal'
  return 'board'
})

const topRich = computed<LeaderboardEntry[]>(() => {
  const list = [...(room.value?.leaderboard ?? [])]
  return list.sort((a, b) => b.amount - a.amount || b.revealedAt - a.revealedAt).slice(0, 5)
})

const topResilient = computed<LeaderboardEntry[]>(() => {
  const list = [...(room.value?.leaderboard ?? [])]
  return list.sort((a, b) => a.amount - b.amount || b.revealedAt - a.revealedAt).slice(0, 5)
})
</script>

<template>
  <main class="safe-area-inset relative flex min-h-dvh flex-col justify-between overflow-hidden px-6 py-6 sm:px-10">
    <!-- Festive radial lighting -->
    <div class="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_top,rgba(217,4,41,0.3),transparent_60%)]" />

    <!-- Top TV Header -->
    <header class="relative z-10 flex items-center justify-between gap-4">
      <div>
        <p class="text-xs font-bold tracking-[0.24em] text-[#F4A261] uppercase">
          Màn Hình Chiếu Ghế Nóng
        </p>
        <h1 class="font-display text-2xl font-extrabold text-[#FFD700] sm:text-4xl">
          {{ room?.title || 'Lì Xì Khai Xuân Đinh Mùi 2027' }}
        </h1>
      </div>

      <div class="flex items-center gap-2">
        <button
          type="button"
          class="rounded-xl border border-[#FFD700]/35 bg-black/40 px-3.5 py-2 text-xs font-bold text-[#FFE8B6]"
          @click="toggleMute"
        >
          {{ isMuted ? '🔇 Đang tắt tiếng TV' : '🔊 Loa TV đang bật' }}
        </button>
        <button
          type="button"
          class="rounded-xl border border-white/15 bg-black/40 px-3.5 py-2 text-xs font-bold text-[#FFE8B6]"
          @click="toggleFullscreen"
        >
          ⛶ Toàn màn hình
        </button>
      </div>
    </header>

    <!-- Main Spotlight Area -->
    <section class="relative z-10 my-auto flex flex-1 flex-col items-center justify-center py-6">
      <!-- SCENE 1: QR WAITING -->
      <div
        v-if="currentScene === 'qr' && fullQrUrl"
        class="flex flex-col items-center gap-6 text-center"
      >
        <div class="space-y-2">
          <span class="rounded-full border border-[#FFD700]/50 bg-[#FFD700]/15 px-4 py-1 text-xs font-bold tracking-widest text-[#FFD700] uppercase">
            Lượt Mới Đang Chờ
          </span>
          <h2 class="font-display text-3xl font-extrabold text-[#FFF8E7] sm:text-5xl">
            {{ activeTurn?.playerName ? `Mời ${activeTurn.playerName} lên Ghế Nóng!` : 'Ai là người tiếp theo?' }}
          </h2>
          <p class="text-sm text-[#FFE8B6]/80 sm:text-base">
            Mở Camera hoặc Zalo quét mã QR để khai ấn nhận lộc 2027!
          </p>
        </div>

        <QrDisplay :value="fullQrUrl" :size="310" />
      </div>

      <!-- SCENE 2: SCANNING -->
      <div
        v-else-if="currentScene === 'scan'"
        class="flex flex-col items-center gap-6 text-center"
      >
        <Envelope3D state="scanning" size="lg" />
        <h2 class="font-display text-3xl font-extrabold text-[#FFD700] sm:text-5xl">
          {{ activeTurn?.playerName || 'Người chơi' }} đang quét nhân phẩm...
        </h2>
        <p class="text-base font-medium text-[#FFE8B6]/85 animate-pulse">
          Hệ thống đang đo độ uy tín &amp; lịch sử trả nợ 2026...
        </p>
      </div>

      <!-- SCENE 3: SHAKING -->
      <div
        v-else-if="currentScene === 'shake'"
        class="flex w-full max-w-xl flex-col items-center gap-6 text-center"
      >
        <Envelope3D state="shaking" size="lg" :progress="shakeVisualProgress" />
        <h2 class="font-display text-3xl font-extrabold text-[#FFD700] sm:text-5xl">
          {{ activeTurn?.playerName || 'Người chơi' }} đang lắc tụ khí!
        </h2>
        <div class="h-5 w-full overflow-hidden rounded-full bg-[#2A0606] ring-2 ring-[#FFD700]/60">
          <div
            class="h-full rounded-full bg-gradient-to-r from-[#D90429] via-[#F4A261] to-[#FFD700] transition-all duration-150"
            :style="{ width: `${shakeVisualProgress}%` }"
          />
        </div>
      </div>

      <!-- SCENE 4: REVEAL (FAKEOUT + SUMMARY) -->
      <div
        v-else-if="currentScene === 'reveal' && activeTurn?.result"
        class="flex w-full max-w-3xl flex-col items-center gap-6 text-center"
      >
        <FakeoutReveal
          v-if="!revealSummaryPhase"
          :result="activeTurn.result"
          :player-name="activeTurn.playerName"
          :play-audio="!isMuted"
          @done="onRevealAnimationDone"
        />

        <div
          v-else
          class="w-full rounded-3xl border-2 border-[#FFD700]/60 bg-gradient-to-b from-[#6E0010]/85 to-[#2A0404]/95 p-8 shadow-2xl"
        >
          <p class="text-sm font-bold tracking-widest text-[#F4A261] uppercase">
            Chúc mừng {{ activeTurn.playerName || 'Người chơi' }}
          </p>
          <p class="mt-2 tabular-nums text-6xl font-extrabold text-[#FFD700] sm:text-7xl">
            {{ formatVnd(activeTurn.result.amount) }}
          </p>
          <p class="font-display mt-3 text-2xl font-bold text-[#FFE8B6]">
            “{{ activeTurn.result.title }}”
          </p>
          <p class="mx-auto mt-4 max-w-xl text-base leading-relaxed text-[#FFF8E7]/90">
            {{ activeTurn.result.wish }}
          </p>
          <p class="mx-auto mt-4 max-w-xl rounded-2xl bg-black/35 px-5 py-3 text-sm font-medium text-[#FFD700]">
            🔮 {{ activeTurn.result.prophecy }}
          </p>
        </div>
      </div>

      <!-- SCENE 5: BẢNG VÀNG NHÂN PHẨM -->
      <div v-else class="grid w-full max-w-6xl grid-cols-1 gap-6 lg:grid-cols-2">
        <!-- Top Đại Gia -->
        <div class="rounded-3xl border border-[#FFD700]/40 bg-[#2A0606]/85 p-6 shadow-2xl">
          <div class="flex items-center justify-between border-b border-[#FFD700]/20 pb-3">
            <h2 class="font-display text-2xl font-extrabold text-[#FFD700]">
              👑 Bảng Vàng Đại Gia
            </h2>
            <span class="text-xs font-semibold text-[#F4A261]">Top Lộc To</span>
          </div>

          <div v-if="topRich.length === 0" class="py-12 text-center text-sm text-[#FFE8B6]/50">
            Chưa có người chơi nào. Đợi Chủ Xị chiếu mã QR đầu tiên!
          </div>

          <ul v-else class="mt-4 space-y-3">
            <li
              v-for="(entry, idx) in topRich"
              :key="entry.turnId"
              class="flex items-center justify-between gap-3 rounded-2xl bg-[#1A0505]/80 px-4 py-3"
            >
              <div class="flex min-w-0 items-center gap-3">
                <span class="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#FFD700]/20 text-sm font-extrabold text-[#FFD700]">
                  #{{ idx + 1 }}
                </span>
                <div class="min-w-0">
                  <p class="truncate text-base font-bold text-[#FFF8E7]">
                    {{ entry.playerName }}
                  </p>
                  <p class="truncate text-xs text-[#F4A261]">
                    {{ entry.title }}
                  </p>
                </div>
              </div>
              <span class="tabular-nums shrink-0 text-xl font-extrabold text-[#FFD700]">
                {{ formatVnd(entry.amount) }}
              </span>
            </li>
          </ul>
        </div>

        <!-- Top Vượt Khó -->
        <div class="rounded-3xl border border-rose-400/30 bg-[#2A0606]/85 p-6 shadow-2xl">
          <div class="flex items-center justify-between border-b border-rose-400/20 pb-3">
            <h2 class="font-display text-2xl font-extrabold text-rose-300">
              🫶 Bảng Vàng Vượt Khó
            </h2>
            <span class="text-xs font-semibold text-rose-200/75">Giàu Tình Cảm</span>
          </div>

          <div v-if="topResilient.length === 0" class="py-12 text-center text-sm text-[#FFE8B6]/50">
            Đang chờ những chiến thần đầu tiên lên Ghế Nóng...
          </div>

          <ul v-else class="mt-4 space-y-3">
            <li
              v-for="(entry, idx) in topResilient"
              :key="entry.turnId"
              class="flex items-center justify-between gap-3 rounded-2xl bg-[#1A0505]/80 px-4 py-3"
            >
              <div class="flex min-w-0 items-center gap-3">
                <span class="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-rose-500/20 text-sm font-extrabold text-rose-200">
                  #{{ idx + 1 }}
                </span>
                <div class="min-w-0">
                  <p class="truncate text-base font-bold text-[#FFF8E7]">
                    {{ entry.playerName }}
                  </p>
                  <p class="truncate text-xs text-rose-200/75">
                    {{ entry.title }}
                  </p>
                </div>
              </div>
              <span class="tabular-nums shrink-0 text-xl font-extrabold text-rose-200">
                {{ formatVnd(entry.amount) }}
              </span>
            </li>
          </ul>
        </div>
      </div>
    </section>

    <footer class="relative z-10 flex items-center justify-between text-xs text-[#FFE8B6]/45">
      <span>Phòng: {{ roomId }}</span>
      <span>Tổng lượt đã mở: {{ room?.leaderboard.length ?? 0 }}</span>
    </footer>

    <!-- 1-Tap Audio & Fullscreen Unlock Overlay -->
    <div
      v-if="audioPromptOpen"
      class="fixed inset-0 z-50 flex flex-col items-center justify-center bg-[#1A0505]/92 p-6 text-center backdrop-blur-md"
    >
      <div class="max-w-md rounded-3xl border border-[#FFD700]/50 bg-[#2A0606] p-8 shadow-2xl">
        <div class="text-5xl">🔊📺</div>
        <h2 class="font-display mt-4 text-3xl font-extrabold text-[#FFD700]">
          Sẵn Sàng Chiếu TV!
        </h2>
        <p class="mt-2 text-sm text-[#FFE8B6]/80">
          Trình duyệt cần 1 cú chạm để mở khóa loa phát trống hội, tiếng phanh xe &amp; pháo hoa tự động.
        </p>

        <div class="mt-6 flex flex-col gap-3">
          <button
            type="button"
            class="w-full rounded-2xl bg-gradient-to-r from-[#FFD700] to-[#F4A261] py-4 text-base font-extrabold text-[#3B0606] shadow-lg active:scale-[0.98]"
            @click="handleEnableTvAudio(true)"
          >
            Chạm bật Âm thanh &amp; Toàn màn hình
          </button>
          <button
            type="button"
            class="w-full rounded-xl border border-white/15 py-2.5 text-xs font-semibold text-[#FFE8B6]/80"
            @click="handleEnableTvAudio(false)"
          >
            Chỉ bật âm thanh (giữ cửa sổ)
          </button>
        </div>
      </div>
    </div>
  </main>
</template>
