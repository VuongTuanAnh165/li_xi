<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import {
  DEFAULT_ROOM_ID,
  QUICK_DENOMINATIONS,
} from '../../../shared/constants/lixi'
import type {
  AdminLedgerEntry,
  AdminStateResponse,
  AiTone,
  LixiOption,
  LixiPreset,
  LixiRoomPublic,
  LixiTurnPublic,
  WalletSummary,
} from '../../../shared/types/lixi'
import AdminQrModal from '../../components/AdminQrModal.vue'
import { formatShortTime, formatVnd } from '../../utils/format'

const loading = ref(true)
const errorBanner = ref('')
const toastMsg = ref('')

const room = ref<LixiRoomPublic | null>(null)
const presets = ref<LixiPreset[]>([])
const ledger = ref<AdminLedgerEntry[]>([])
const wallet = ref<WalletSummary>({ totalCommitted: 0, totalPaid: 0, totalUnpaid: 0, turnCount: 0 })
const activeTurn = ref<LixiTurnPublic | null>(null)
const activeTurnQrUrl = ref<string | null>(null)

// Room edit state
const editingTitle = ref(false)
const titleDraft = ref('')
const showRoomSettings = ref(false)

// Turn builder state
const selectedPresetName = ref<string | null>(null)
const selectedOptions = ref<LixiOption[]>([
  { amount: 20000, weight: 25 },
  { amount: 50000, weight: 45 },
  { amount: 100000, weight: 25 },
  { amount: 200000, weight: 5 },
])
const customAmountInput = ref('')
const showWeights = ref(false)
const playerName = ref('')
const secretHint = ref('')
const turnAiTone = ref<AiTone>('lay_loi')
const turnEnableFakeout = ref(true)
const creatingTurn = ref(false)

// Preset creation
const showSavePreset = ref(false)
const newPresetName = ref('')

// QR modal
const qrModalOpen = ref(false)
const modalTurnId = ref('')
const modalQrUrl = ref('')
const modalInitialTurn = ref<LixiTurnPublic | null>(null)

// Ledger filter & archive confirm
const ledgerFilter = ref<'all' | 'unpaid'>('all')
const showArchiveConfirm = ref(false)
const archiveNextTitle = ref('')
const archiving = ref(false)

function flashToast(msg: string) {
  toastMsg.value = msg
  setTimeout(() => {
    if (toastMsg.value === msg) toastMsg.value = ''
  }, 2600)
}

async function fetchState(silent = false) {
  if (!silent) loading.value = true
  errorBanner.value = ''
  try {
    const data = await $fetch<AdminStateResponse>(`/api/admin/state?roomId=${DEFAULT_ROOM_ID}`)
    room.value = data.room
    presets.value = data.presets
    ledger.value = data.ledger
    wallet.value = data.wallet
    activeTurn.value = data.activeTurn
    activeTurnQrUrl.value = data.activeTurnQrUrl

    if (!silent) {
      titleDraft.value = data.room.title
      turnAiTone.value = data.room.settings.aiTone
      turnEnableFakeout.value = data.room.settings.enableFakeout
      if (data.presets.length > 0 && !selectedPresetName.value) {
        applyPreset(data.presets[1] ?? data.presets[0]!)
      }
    }
  } catch (err: unknown) {
    const status = (err as { statusCode?: number; response?: { status?: number } })?.statusCode
      ?? (err as { response?: { status?: number } })?.response?.status
    if (status === 401) {
      await navigateTo('/admin/login', { replace: true })
      return
    }
    errorBanner.value = 'Không tải được dữ liệu Admin. Hãy thử tải lại.'
  } finally {
    loading.value = false
  }
}

onMounted(() => fetchState(false))

const screenUrl = computed(() => {
  if (typeof window === 'undefined') return `/screen/${DEFAULT_ROOM_ID}`
  return `${window.location.origin}/screen/${DEFAULT_ROOM_ID}`
})

function applyPreset(preset: LixiPreset) {
  selectedPresetName.value = preset.name
  selectedOptions.value = preset.options.map((o) => ({ ...o }))
}

function isAmountSelected(amount: number): boolean {
  return selectedOptions.value.some((o) => o.amount === amount)
}

function toggleDenomination(amount: number) {
  selectedPresetName.value = null
  const idx = selectedOptions.value.findIndex((o) => o.amount === amount)
  if (idx >= 0) {
    selectedOptions.value.splice(idx, 1)
  } else {
    selectedOptions.value.push({ amount, weight: 25 })
    selectedOptions.value.sort((a, b) => a.amount - b.amount)
  }
}

function addCustomDenomination() {
  const num = Number(customAmountInput.value.replace(/[^\d]/g, ''))
  if (!Number.isFinite(num) || num < 1000) {
    flashToast('Nhập số tiền hợp lệ (>= 1.000đ)')
    return
  }
  if (!isAmountSelected(num)) {
    selectedPresetName.value = null
    selectedOptions.value.push({ amount: num, weight: 20 })
    selectedOptions.value.sort((a, b) => a.amount - b.amount)
  }
  customAmountInput.value = ''
}

const extraCustomOptions = computed(() =>
  selectedOptions.value.filter(
    (o) => !(QUICK_DENOMINATIONS as readonly number[]).includes(o.amount),
  ),
)

const totalWeight = computed(() =>
  selectedOptions.value.reduce((s, o) => s + (o.weight > 0 ? o.weight : 0), 0),
)

function weightPercent(weight: number): string {
  if (!totalWeight.value) return '0%'
  return `${Math.round((weight / totalWeight.value) * 100)}%`
}

async function saveRoomConfig(patch: {
  title?: string
  settings?: { enableFakeout: boolean; aiTone: AiTone }
  presets?: LixiPreset[]
}) {
  try {
    const res = await $fetch<{ room: LixiRoomPublic; presets: LixiPreset[] }>('/api/admin/room', {
      method: 'POST',
      body: { roomId: DEFAULT_ROOM_ID, ...patch },
    })
    room.value = res.room
    presets.value = res.presets
    editingTitle.value = false
    flashToast('Đã lưu cài đặt tiệc!')
  } catch {
    flashToast('Lỗi lưu cài đặt phòng')
  }
}

async function saveCurrentAsPreset() {
  const name = newPresetName.value.trim()
  if (!name || selectedOptions.value.length === 0) return
  const id = `custom-${Date.now()}`
  const nextPresets = [
    ...presets.value,
    { id, name, options: selectedOptions.value.map((o) => ({ ...o })) },
  ]
  await saveRoomConfig({ presets: nextPresets })
  selectedPresetName.value = name
  newPresetName.value = ''
  showSavePreset.value = false
}

async function createTurnQr() {
  if (selectedOptions.value.length === 0) {
    flashToast('Chọn ít nhất 1 mệnh giá trước khi tạo QR!')
    return
  }
  creatingTurn.value = true
  try {
    const res = await $fetch<{
      turnId: string
      qrUrl: string
      turn: LixiTurnPublic
    }>('/api/admin/turn', {
      method: 'POST',
      body: {
        roomId: DEFAULT_ROOM_ID,
        playerName: playerName.value.trim(),
        secretHint: secretHint.value.trim(),
        allowedOptions: selectedOptions.value,
        presetName: selectedPresetName.value,
        aiTone: turnAiTone.value,
        enableFakeout: turnEnableFakeout.value,
      },
    })

    activeTurn.value = res.turn
    activeTurnQrUrl.value = res.qrUrl
    modalTurnId.value = res.turnId
    modalQrUrl.value = res.qrUrl
    modalInitialTurn.value = res.turn
    qrModalOpen.value = true

    playerName.value = ''
    secretHint.value = ''
  } catch {
    flashToast('Không tạo được QR, kiểm tra kết nối!')
  } finally {
    creatingTurn.value = false
  }
}

function reopenActiveTurnModal() {
  if (!activeTurn.value || !activeTurnQrUrl.value) return
  modalTurnId.value = activeTurn.value.turnId
  modalQrUrl.value = activeTurnQrUrl.value
  modalInitialTurn.value = activeTurn.value
  qrModalOpen.value = true
}

async function handleCancelTurn(turnId: string) {
  try {
    await $fetch('/api/admin/turn', {
      method: 'DELETE',
      body: { roomId: DEFAULT_ROOM_ID, turnId },
    })
    qrModalOpen.value = false
    activeTurn.value = null
    activeTurnQrUrl.value = null
    flashToast('Đã hủy lượt chờ')
    await fetchState(true)
  } catch {
    flashToast('Không hủy được lượt (có thể khách đã mở xong)')
  }
}

async function handleForceReveal(turnId: string) {
  try {
    await $fetch('/api/admin/force-reveal', {
      method: 'POST',
      body: { roomId: DEFAULT_ROOM_ID, turnId },
    })
    flashToast('Đã ép chốt kết quả!')
    await fetchState(true)
  } catch {
    flashToast('Không thể ép hiện kết quả')
  }
}

async function handleTogglePaid(turnId: string, isPaid: boolean) {
  try {
    const res = await $fetch<{ ledger: AdminLedgerEntry[]; wallet: WalletSummary }>('/api/admin/paid', {
      method: 'PATCH',
      body: { roomId: DEFAULT_ROOM_ID, turnId, isPaid },
    })
    ledger.value = res.ledger
    wallet.value = res.wallet
  } catch {
    flashToast('Lỗi cập nhật trạng thái trao tiền')
  }
}

const modalTurnPaid = computed(() =>
  ledger.value.find((e) => e.turnId === modalTurnId.value)?.isPaid ?? false,
)

const filteredLedger = computed(() =>
  ledgerFilter.value === 'unpaid'
    ? ledger.value.filter((e) => !e.isPaid)
    : ledger.value,
)

async function copyScreenLink() {
  if (typeof navigator === 'undefined') return
  try {
    await navigator.clipboard.writeText(screenUrl.value)
    flashToast('Đã copy link Màn Hình TV!')
  } catch {
    // ignore
  }
}

async function confirmArchive() {
  archiving.value = true
  try {
    await $fetch('/api/admin/archive', {
      method: 'POST',
      body: {
        roomId: DEFAULT_ROOM_ID,
        nextTitle: archiveNextTitle.value.trim() || undefined,
      },
    })
    showArchiveConfirm.value = false
    archiveNextTitle.value = ''
    activeTurn.value = null
    activeTurnQrUrl.value = null
    flashToast('Đã lưu trữ đợt cũ & mở đợt lì xì mới!')
    await fetchState(false)
  } catch {
    flashToast('Lỗi khi lưu trữ đợt chơi')
  } finally {
    archiving.value = false
  }
}

async function handleLogout() {
  await $fetch('/api/admin/logout', { method: 'POST' })
  await navigateTo('/admin/login', { replace: true })
}
</script>

<template>
  <div class="safe-area-inset min-h-dvh pb-14">
    <!-- Toast -->
    <div
      v-if="toastMsg"
      class="fixed top-4 left-1/2 z-50 -translate-x-1/2 rounded-full border border-[#FFD700]/60 bg-[#3B0606] px-4 py-2 text-xs font-bold text-[#FFD700] shadow-xl"
    >
      {{ toastMsg }}
    </div>

    <!-- Header -->
    <header class="sticky top-0 z-30 border-b border-[#FFD700]/20 bg-[#1A0505]/95 backdrop-blur">
      <div class="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-2 px-4 py-3">
        <div class="min-w-0 flex-1">
          <div v-if="!editingTitle" class="flex items-center gap-2">
            <h1 class="truncate font-display text-lg font-extrabold text-[#FFD700] sm:text-xl">
              {{ room?.title || 'Lì Xì Ghế Nóng 2027' }}
            </h1>
            <button
              type="button"
              class="shrink-0 rounded-lg border border-white/15 px-2 py-0.5 text-[11px] text-[#FFE8B6]/80 hover:border-[#FFD700]/50"
              @click="editingTitle = true; titleDraft = room?.title || ''"
            >
              Sửa
            </button>
          </div>

          <form v-else class="flex items-center gap-2" @submit.prevent="saveRoomConfig({ title: titleDraft })">
            <input
              v-model="titleDraft"
              type="text"
              maxlength="80"
              class="w-full max-w-xs rounded-lg border border-[#FFD700]/50 bg-[#2A0606] px-2.5 py-1 text-sm text-[#FFF8E7] focus:outline-none"
            >
            <button type="submit" class="rounded-lg bg-[#FFD700] px-2.5 py-1 text-xs font-bold text-[#3B0606]">
              Lưu
            </button>
            <button type="button" class="text-xs text-neutral-400" @click="editingTitle = false">
              Hủy
            </button>
          </form>
        </div>

        <div class="flex items-center gap-2">
          <button
            type="button"
            class="rounded-xl border border-[#FFD700]/35 bg-[#FFD700]/10 px-3 py-1.5 text-xs font-bold text-[#FFD700]"
            @click="copyScreenLink"
          >
            📺 Link TV
          </button>
          <NuxtLink
            :to="`/screen/${DEFAULT_ROOM_ID}`"
            target="_blank"
            class="hidden rounded-xl border border-white/15 bg-white/5 px-3 py-1.5 text-xs font-semibold text-[#FFE8B6] sm:inline-block"
          >
            Mở TV ↗
          </NuxtLink>
          <button
            type="button"
            class="rounded-xl border border-white/15 bg-white/5 px-3 py-1.5 text-xs font-semibold text-[#FFE8B6]"
            @click="showRoomSettings = !showRoomSettings"
          >
            ⚙️
          </button>
          <button
            type="button"
            class="rounded-xl border border-rose-500/30 bg-rose-950/40 px-3 py-1.5 text-xs font-semibold text-rose-200"
            @click="handleLogout"
          >
            Thoát
          </button>
        </div>
      </div>

      <!-- Room default settings drawer -->
      <div v-if="showRoomSettings && room" class="border-t border-white/10 bg-[#240606] px-4 py-3">
        <div class="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 text-xs">
          <div class="flex flex-wrap items-center gap-4">
            <label class="flex items-center gap-2 font-medium text-[#FFE8B6]">
              <input
                type="checkbox"
                :checked="room.settings.enableFakeout"
                class="accent-[#FFD700]"
                @change="saveRoomConfig({ settings: { ...room.settings, enableFakeout: ($event.target as HTMLInputElement).checked } })"
              >
              Bật Cú Lừa mặc định
            </label>
            <div class="flex items-center gap-2">
              <span class="text-[#FFE8B6]/70">Tone AI mặc định:</span>
              <button
                type="button"
                class="rounded-lg px-2.5 py-1 font-bold"
                :class="room.settings.aiTone === 'lay_loi' ? 'bg-[#FFD700] text-[#3B0606]' : 'bg-white/10 text-[#FFE8B6]'"
                @click="saveRoomConfig({ settings: { ...room.settings, aiTone: 'lay_loi' } })"
              >
                Lầy lội
              </button>
              <button
                type="button"
                class="rounded-lg px-2.5 py-1 font-bold"
                :class="room.settings.aiTone === 'lich_su' ? 'bg-[#FFD700] text-[#3B0606]' : 'bg-white/10 text-[#FFE8B6]'"
                @click="saveRoomConfig({ settings: { ...room.settings, aiTone: 'lich_su' } })"
              >
                Lịch sự
              </button>
            </div>
          </div>
        </div>
      </div>
    </header>

    <main class="mx-auto max-w-6xl px-4 pt-4">
      <div v-if="loading" class="py-16 text-center text-sm text-[#FFE8B6]/70">
        Đang tải bảng điều khiển Chủ Xị...
      </div>

      <div v-else-if="errorBanner" class="rounded-2xl border border-rose-500/40 bg-rose-950/50 p-4 text-center text-sm text-rose-200">
        {{ errorBanner }}
        <button type="button" class="ml-2 underline" @click="fetchState(false)">Thử lại</button>
      </div>

      <template v-else>
        <!-- Active turn recovery banner -->
        <div
          v-if="activeTurn && activeTurn.status !== 'revealed' && activeTurn.status !== 'cancelled'"
          class="mb-4 flex items-center justify-between gap-3 rounded-2xl border border-[#FFD700]/50 bg-[#FFD700]/10 px-4 py-3"
        >
          <div class="text-xs">
            <p class="font-bold text-[#FFD700]">
              Đang có lượt chờ ({{ activeTurn.status === 'ready' ? 'Chưa quét' : activeTurn.status === 'scanning' ? 'Đang quét' : 'Đang lắc' }})
            </p>
            <p class="text-[#FFE8B6]/80">
              Khách: {{ activeTurn.playerName || 'Chưa nhập tên' }}
            </p>
          </div>
          <button
            type="button"
            class="shrink-0 rounded-xl bg-[#FFD700] px-3.5 py-2 text-xs font-extrabold text-[#3B0606]"
            @click="reopenActiveTurnModal"
          >
            Mở lại QR
          </button>
        </div>

        <!-- Responsive Grid: Mobile 1-col / PC 2-col -->
        <div class="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <!-- LEFT: Turn Builder (7 cols on PC) -->
          <section class="rounded-3xl border border-[#FFD700]/25 bg-[#2A0606]/80 p-4 sm:p-6 lg:col-span-7">
            <div class="flex items-center justify-between">
              <h2 class="text-base font-extrabold text-[#FFD700] sm:text-lg">
                1. Chọn Mệnh Giá Cho Lượt Này
              </h2>
              <button
                type="button"
                class="text-xs font-semibold text-[#F4A261] hover:underline"
                @click="showSavePreset = !showSavePreset"
              >
                + Lưu thành Preset
              </button>
            </div>

            <!-- Save preset inline -->
            <div v-if="showSavePreset" class="mt-3 flex gap-2 rounded-2xl bg-black/30 p-3">
              <input
                v-model="newPresetName"
                type="text"
                maxlength="40"
                placeholder="Tên gói (VD: Gói Sếp Lớn)..."
                class="flex-1 rounded-xl border border-[#FFD700]/30 bg-[#1A0505] px-3 py-2 text-xs text-[#FFF8E7] focus:outline-none"
              >
              <button
                type="button"
                class="rounded-xl bg-[#FFD700] px-3.5 py-2 text-xs font-bold text-[#3B0606]"
                @click="saveCurrentAsPreset"
              >
                Lưu gói
              </button>
            </div>

            <!-- 1-Tap Presets -->
            <div class="mt-3 flex flex-wrap gap-2">
              <button
                v-for="preset in presets"
                :key="preset.id"
                type="button"
                class="rounded-xl border px-3 py-2 text-xs font-bold transition active:scale-95"
                :class="selectedPresetName === preset.name
                  ? 'border-[#FFD700] bg-[#FFD700] text-[#3B0606]'
                  : 'border-[#FFD700]/30 bg-[#1A0505]/70 text-[#FFE8B6] hover:border-[#FFD700]/60'"
                @click="applyPreset(preset)"
              >
                {{ preset.name }}
              </button>
            </div>

            <!-- Quick Denomination Chips -->
            <div class="mt-4">
              <p class="mb-2 text-xs font-semibold text-[#FFE8B6]/75">
                Chạm để bật/tắt nhanh mệnh giá được phép bốc:
              </p>
              <div class="grid grid-cols-3 gap-2 sm:grid-cols-6">
                <button
                  v-for="amt in QUICK_DENOMINATIONS"
                  :key="amt"
                  type="button"
                  class="tabular-nums rounded-xl border py-2.5 text-sm font-extrabold transition active:scale-95"
                  :class="isAmountSelected(amt)
                    ? 'border-[#FFD700] bg-[#D90429] text-[#FFF3B0] shadow-[0_0_15px_rgba(217,4,41,0.45)]'
                    : 'border-white/15 bg-[#1A0505]/60 text-neutral-400'"
                  @click="toggleDenomination(amt)"
                >
                  {{ amt / 1000 }}k
                </button>
              </div>

              <!-- Extra custom chips -->
              <div v-if="extraCustomOptions.length > 0" class="mt-2 flex flex-wrap gap-2">
                <button
                  v-for="opt in extraCustomOptions"
                  :key="opt.amount"
                  type="button"
                  class="tabular-nums rounded-xl border border-[#FFD700] bg-[#D90429] px-3 py-1.5 text-xs font-extrabold text-[#FFF3B0]"
                  @click="toggleDenomination(opt.amount)"
                >
                  {{ formatVnd(opt.amount) }} ×
                </button>
              </div>

              <!-- Add custom amount -->
              <div class="mt-3 flex gap-2">
                <input
                  v-model="customAmountInput"
                  type="number"
                  inputmode="numeric"
                  min="1000"
                  step="1000"
                  placeholder="Thêm mệnh giá khác (VD: 150000)..."
                  class="flex-1 rounded-xl border border-white/15 bg-[#1A0505] px-3 py-2 text-xs text-[#FFF8E7] placeholder:text-neutral-500 focus:border-[#FFD700]/60 focus:outline-none"
                  @keyup.enter="addCustomDenomination"
                >
                <button
                  type="button"
                  class="rounded-xl border border-[#FFD700]/40 bg-[#FFD700]/15 px-3.5 py-2 text-xs font-bold text-[#FFD700]"
                  @click="addCustomDenomination"
                >
                  + Thêm
                </button>
              </div>
            </div>

            <!-- Collapsible Weights -->
            <div class="mt-4 rounded-2xl border border-white/10 bg-[#1A0505]/60 px-3.5 py-2.5">
              <button
                type="button"
                class="flex w-full items-center justify-between text-xs font-semibold text-[#FFE8B6]/80"
                @click="showWeights = !showWeights"
              >
                <span>Chỉnh xác suất từng mệnh giá ({{ selectedOptions.length }} mức)</span>
                <span>{{ showWeights ? '▲ Thu gọn' : '▼ Mở rộng' }}</span>
              </button>

              <div v-if="showWeights" class="mt-3 space-y-2">
                <div
                  v-for="opt in selectedOptions"
                  :key="opt.amount"
                  class="flex items-center justify-between gap-3 text-xs"
                >
                  <span class="tabular-nums w-24 font-bold text-[#FFD700]">
                    {{ formatVnd(opt.amount) }}
                  </span>
                  <input
                    v-model.number="opt.weight"
                    type="range"
                    min="1"
                    max="100"
                    class="flex-1 accent-[#FFD700]"
                  >
                  <span class="tabular-nums w-12 text-right text-[#FFE8B6]">
                    {{ weightPercent(opt.weight) }}
                  </span>
                </div>
              </div>
            </div>

            <!-- Player Info & Secret Hint -->
            <div class="mt-5 space-y-3 border-t border-white/10 pt-4">
              <h2 class="text-base font-extrabold text-[#FFD700]">
                2. Mời Người Lên Ghế Nóng
              </h2>

              <div class="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label class="mb-1 block text-xs font-semibold text-[#FFE8B6]/80">
                    Tên người chơi (bỏ trống để khách tự điền)
                  </label>
                  <input
                    v-model="playerName"
                    type="text"
                    maxlength="30"
                    placeholder="VD: Anh Tuấn..."
                    class="w-full rounded-xl border border-white/15 bg-[#1A0505] px-3.5 py-2.5 text-sm text-[#FFF8E7] placeholder:text-neutral-500 focus:border-[#FFD700] focus:outline-none"
                  >
                </div>

                <div>
                  <label class="mb-1 block text-xs font-semibold text-[#FFE8B6]/80">
                    Ghi chú bí mật cho AI khịa (ẩn hoàn toàn)
                  </label>
                  <input
                    v-model="secretHint"
                    type="text"
                    maxlength="200"
                    placeholder="VD: Mới chia tay ny, hay đi trễ..."
                    class="w-full rounded-xl border border-white/15 bg-[#1A0505] px-3.5 py-2.5 text-sm text-[#FFF8E7] placeholder:text-neutral-500 focus:border-[#FFD700] focus:outline-none"
                  >
                </div>
              </div>

              <div class="flex flex-wrap items-center justify-between gap-3 pt-1 text-xs">
                <div class="flex items-center gap-2">
                  <span class="text-[#FFE8B6]/70">Tone AI:</span>
                  <button
                    type="button"
                    class="rounded-lg px-2.5 py-1 font-bold"
                    :class="turnAiTone === 'lay_loi' ? 'bg-[#FFD700] text-[#3B0606]' : 'bg-white/10 text-[#FFE8B6]'"
                    @click="turnAiTone = 'lay_loi'"
                  >
                    Lầy lội
                  </button>
                  <button
                    type="button"
                    class="rounded-lg px-2.5 py-1 font-bold"
                    :class="turnAiTone === 'lich_su' ? 'bg-[#FFD700] text-[#3B0606]' : 'bg-white/10 text-[#FFE8B6]'"
                    @click="turnAiTone = 'lich_su'"
                  >
                    Lịch sự
                  </button>
                </div>

                <label class="flex items-center gap-2 font-medium text-[#FFE8B6]">
                  <input v-model="turnEnableFakeout" type="checkbox" class="accent-[#FFD700]">
                  Cú lừa Fakeout
                </label>
              </div>
            </div>

            <button
              type="button"
              :disabled="creatingTurn || selectedOptions.length === 0"
              class="mt-5 w-full rounded-2xl bg-gradient-to-r from-[#FFD700] via-[#FFC300] to-[#F4A261] py-4 text-base font-extrabold text-[#3B0606] shadow-[0_10px_30px_rgba(255,215,0,0.3)] transition active:scale-[0.98] disabled:opacity-50"
              @click="createTurnQr"
            >
              {{ creatingTurn ? 'Đang tạo mã QR...' : '🧧 Tạo Mã QR Ghế Nóng' }}
            </button>
          </section>

          <!-- RIGHT: Wallet & Ledger (5 cols on PC) -->
          <section class="flex flex-col gap-4 lg:col-span-5">
            <!-- Wallet Summary -->
            <div class="rounded-3xl border border-[#FFD700]/25 bg-[#2A0606]/80 p-4 sm:p-5">
              <div class="flex items-center justify-between">
                <h2 class="text-base font-extrabold text-[#FFD700]">
                  Ví Tiền Chủ Xị ({{ wallet.turnCount }} lượt)
                </h2>
                <button
                  type="button"
                  class="text-xs font-semibold text-rose-300 hover:underline"
                  @click="showArchiveConfirm = true"
                >
                  Đợt mới / Reset
                </button>
              </div>

              <div class="mt-3 grid grid-cols-3 gap-2 text-center">
                <div class="rounded-2xl bg-[#1A0505]/80 p-3">
                  <p class="text-[11px] text-[#FFE8B6]/65">Tổng đã chốt</p>
                  <p class="mt-1 tabular-nums text-sm font-extrabold text-[#FFD700] sm:text-base">
                    {{ formatVnd(wallet.totalCommitted) }}
                  </p>
                </div>
                <div class="rounded-2xl bg-[#1A0505]/80 p-3">
                  <p class="text-[11px] text-emerald-300/80">Đã trao</p>
                  <p class="mt-1 tabular-nums text-sm font-extrabold text-emerald-300 sm:text-base">
                    {{ formatVnd(wallet.totalPaid) }}
                  </p>
                </div>
                <div class="rounded-2xl bg-[#1A0505]/80 p-3">
                  <p class="text-[11px] text-rose-300/80">Chưa trao</p>
                  <p class="mt-1 tabular-nums text-sm font-extrabold text-rose-300 sm:text-base">
                    {{ formatVnd(wallet.totalUnpaid) }}
                  </p>
                </div>
              </div>
            </div>

            <!-- Ledger List -->
            <div class="flex-1 rounded-3xl border border-[#FFD700]/25 bg-[#2A0606]/80 p-4 sm:p-5">
              <div class="flex items-center justify-between gap-2">
                <h3 class="text-sm font-extrabold text-[#FFF8E7]">
                  Sổ Phát Lì Xì
                </h3>
                <div class="flex gap-1 rounded-xl bg-[#1A0505] p-1 text-[11px]">
                  <button
                    type="button"
                    class="rounded-lg px-2.5 py-1 font-bold"
                    :class="ledgerFilter === 'all' ? 'bg-[#FFD700] text-[#3B0606]' : 'text-[#FFE8B6]/70'"
                    @click="ledgerFilter = 'all'"
                  >
                    Tất cả
                  </button>
                  <button
                    type="button"
                    class="rounded-lg px-2.5 py-1 font-bold"
                    :class="ledgerFilter === 'unpaid' ? 'bg-[#FFD700] text-[#3B0606]' : 'text-[#FFE8B6]/70'"
                    @click="ledgerFilter = 'unpaid'"
                  >
                    Chưa trao
                  </button>
                </div>
              </div>

              <div v-if="filteredLedger.length === 0" class="py-10 text-center text-xs text-[#FFE8B6]/50">
                Chưa có lượt nào được mở trong danh sách này.
              </div>

              <ul v-else class="mt-3 max-h-[460px] space-y-2.5 overflow-y-auto pr-1">
                <li
                  v-for="item in filteredLedger"
                  :key="item.turnId"
                  class="flex items-center justify-between gap-3 rounded-2xl border border-white/10 bg-[#1A0505]/75 p-3"
                >
                  <div class="min-w-0">
                    <div class="flex items-center gap-2">
                      <span class="truncate text-sm font-bold text-[#FFF8E7]">
                        {{ item.playerName }}
                      </span>
                      <span class="text-[11px] text-[#FFE8B6]/50">
                        {{ formatShortTime(item.revealedAt) }}
                      </span>
                    </div>
                    <p class="tabular-nums text-base font-extrabold text-[#FFD700]">
                      {{ formatVnd(item.amount) }}
                    </p>
                    <p v-if="item.presetName || item.secretHint" class="truncate text-[11px] text-[#FFE8B6]/55">
                      {{ [item.presetName, item.secretHint].filter(Boolean).join(' • ') }}
                    </p>
                  </div>

                  <button
                    type="button"
                    class="shrink-0 rounded-xl border px-3 py-2 text-xs font-bold transition active:scale-95"
                    :class="item.isPaid
                      ? 'border-emerald-400/40 bg-emerald-500/20 text-emerald-200'
                      : 'border-amber-400/50 bg-amber-500/15 text-amber-200'"
                    @click="handleTogglePaid(item.turnId, !item.isPaid)"
                  >
                    {{ item.isPaid ? '✓ Đã trao' : 'Chưa trao' }}
                  </button>
                </li>
              </ul>
            </div>
          </section>
        </div>
      </template>
    </main>

    <!-- Fullscreen / Modal QR -->
    <AdminQrModal
      :open="qrModalOpen"
      :turn-id="modalTurnId"
      :qr-url="modalQrUrl"
      :initial-turn="modalInitialTurn"
      :is-paid="modalTurnPaid"
      @close="qrModalOpen = false; fetchState(true)"
      @cancel="handleCancelTurn"
      @force-reveal="handleForceReveal"
      @toggle-paid="handleTogglePaid"
      @revealed="fetchState(true)"
    />

    <!-- Archive Confirmation Modal -->
    <Teleport to="body">
      <div
        v-if="showArchiveConfirm"
        class="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm"
      >
        <div class="w-full max-w-sm rounded-3xl border border-[#FFD700]/40 bg-[#2A0606] p-6 shadow-2xl">
          <h3 class="text-lg font-extrabold text-[#FFD700]">
            Lưu trữ &amp; Bắt đầu đợt mới?
          </h3>
          <p class="mt-2 text-xs leading-relaxed text-[#FFE8B6]/80">
            Toàn bộ lịch sử &amp; tổng tiền hiện tại sẽ được lưu an toàn vào kho lưu trữ (<code>lixi_archives</code>), sau đó Bảng Vàng và Sổ Phát sẽ về 0 cho đợt tiếp theo.
          </p>
          <input
            v-model="archiveNextTitle"
            type="text"
            maxlength="80"
            placeholder="Tên đợt mới (VD: Lì Xì Mùng 2)..."
            class="mt-4 w-full rounded-xl border border-white/20 bg-[#1A0505] px-3.5 py-2.5 text-sm text-[#FFF8E7] focus:border-[#FFD700] focus:outline-none"
          >
          <div class="mt-5 flex gap-2.5">
            <button
              type="button"
              class="flex-1 rounded-xl bg-white/10 py-2.5 text-xs font-bold text-[#FFF8E7]"
              @click="showArchiveConfirm = false"
            >
              Hủy
            </button>
            <button
              type="button"
              :disabled="archiving"
              class="flex-1 rounded-xl bg-[#FFD700] py-2.5 text-xs font-extrabold text-[#3B0606] disabled:opacity-50"
              @click="confirmArchive"
            >
              {{ archiving ? 'Đang lưu...' : 'Xác nhận Reset' }}
            </button>
          </div>
        </div>
      </div>
    </Teleport>
  </div>
</template>
