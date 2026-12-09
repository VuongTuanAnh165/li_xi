<script setup lang="ts">
import { onMounted, ref, watch } from 'vue'
import type { LixiTurnResult } from '../../shared/types/lixi'
import { formatVnd } from '../utils/format'
import { renderResultCardDataUrl } from '../utils/resultCardCanvas'

const props = withDefaults(defineProps<{
  result: LixiTurnResult
  playerName: string
  eventTitle?: string
  alreadyRevealedNote?: string
}>(), {
  eventTitle: 'Lì Xì Khai Xuân Đinh Mùi 2027',
  alreadyRevealedNote: '',
})

const cardDataUrl = ref('')
const isRendering = ref(true)
const shareMessage = ref('')

async function generateCard() {
  isRendering.value = true
  try {
    cardDataUrl.value = await renderResultCardDataUrl({
      playerName: props.playerName || 'Ẩn danh',
      amount: props.result.amount,
      tier: props.result.tier,
      title: props.result.title,
      wish: props.result.wish,
      prophecy: props.result.prophecy,
      eventTitle: props.eventTitle,
    })
  } catch {
    cardDataUrl.value = ''
  } finally {
    isRendering.value = false
  }
}

async function handleShareOrDownload() {
  shareMessage.value = ''
  if (!cardDataUrl.value) return

  try {
    const res = await fetch(cardDataUrl.value)
    const blob = await res.blob()
    const file = new File([blob], 'lixi-2027.png', { type: 'image/png' })

    if (typeof navigator !== 'undefined' && navigator.share) {
      const shareData: ShareData = {
        title: `Lì Xì 2027 - ${formatVnd(props.result.amount)}`,
        text: `${props.playerName} vừa bốc được ${formatVnd(props.result.amount)} (${props.result.title})!`,
      }
      if (!navigator.canShare || navigator.canShare({ files: [file] })) {
        shareData.files = [file]
      }
      await navigator.share(shareData)
      return
    }
  } catch {
    // Fallback to direct download below
  }

  const link = document.createElement('a')
  link.href = cardDataUrl.value
  link.download = `lixi-2027-${Date.now()}.png`
  document.body.appendChild(link)
  link.click()
  document.body.removeChild(link)
  shareMessage.value = 'Đã tải ảnh thẻ lộc về máy!'
}

onMounted(generateCard)
watch(() => [props.result, props.playerName], generateCard)
</script>

<template>
  <div class="mx-auto flex w-full max-w-sm flex-col items-center gap-4">
    <div
      v-if="alreadyRevealedNote"
      class="w-full rounded-xl border border-[#FFD700]/40 bg-[#FFD700]/10 px-4 py-2.5 text-center text-xs font-medium text-[#FFE8B6]"
    >
      {{ alreadyRevealedNote }}
    </div>

    <!-- Real <img> 9:16 card for iOS / Zalo long-press save -->
    <div class="relative w-full overflow-hidden rounded-3xl border border-[#FFD700]/45 bg-[#2A0404] shadow-[0_18px_50px_rgba(0,0,0,0.65)]">
      <img
        v-if="cardDataUrl"
        :src="cardDataUrl"
        alt="Thẻ Lì Xì Đinh Mùi 2027"
        class="block aspect-[9/16] w-full object-cover"
      >

      <!-- HTML fallback preview while canvas renders -->
      <div
        v-else
        class="flex aspect-[9/16] w-full flex-col items-center justify-center p-6 text-center"
      >
        <p class="text-xs font-bold tracking-widest text-[#F4A261] uppercase">
          {{ eventTitle }}
        </p>
        <p class="mt-4 text-2xl font-extrabold text-[#FFF8E7]">
          {{ playerName || 'Ẩn danh' }}
        </p>
        <p class="mt-2 font-display text-lg text-[#FFD700]">
          “{{ result.title }}”
        </p>
        <p class="mt-4 tabular-nums text-5xl font-extrabold text-[#FFD700]">
          {{ formatVnd(result.amount) }}
        </p>
        <p class="mt-6 text-sm leading-relaxed text-[#FFF8E7]/90">
          {{ result.wish }}
        </p>
        <p class="mt-4 rounded-xl bg-black/30 p-3 text-xs text-[#FFE8B6]">
          🔮 {{ result.prophecy }}
        </p>
      </div>
    </div>

    <p class="text-center text-xs text-[#FFE8B6]/75">
      Mẹo Zalo / iPhone: <strong>Nhấn giữ trực tiếp vào ảnh</strong> ở trên để lưu vào Album ngay!
    </p>

    <button
      type="button"
      :disabled="isRendering || !cardDataUrl"
      class="w-full rounded-2xl bg-gradient-to-r from-[#FFD700] to-[#F4A261] px-5 py-3.5 text-base font-extrabold text-[#3B0606] shadow-lg active:scale-[0.98] disabled:opacity-50"
      @click="handleShareOrDownload"
    >
      Chia sẻ / Lưu thẻ lộc 9:16
    </button>

    <p v-if="shareMessage" class="text-xs font-medium text-[#FFD700]">
      {{ shareMessage }}
    </p>
  </div>
</template>
