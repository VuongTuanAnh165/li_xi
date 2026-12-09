<script setup lang="ts">
import QRCode from 'qrcode'
import { ref, watch } from 'vue'

const props = withDefaults(defineProps<{
  value: string
  size?: number
  label?: string
}>(), {
  size: 280,
  label: '',
})

const qrDataUrl = ref('')

watch(
  () => [props.value, props.size] as const,
  async ([text, size]) => {
    if (!text) {
      qrDataUrl.value = ''
      return
    }
    try {
      qrDataUrl.value = await QRCode.toDataURL(text, {
        width: size,
        margin: 3,
        errorCorrectionLevel: 'M',
        color: {
          dark: '#000000',
          light: '#FFFFFF',
        },
      })
    } catch {
      qrDataUrl.value = ''
    }
  },
  { immediate: true },
)
</script>

<template>
  <div class="inline-flex flex-col items-center gap-2">
    <div
      class="rounded-2xl bg-white p-3.5 shadow-[0_12px_40px_rgba(0,0,0,0.55)] ring-4 ring-[#FFD700]/70"
    >
      <img
        v-if="qrDataUrl"
        :src="qrDataUrl"
        :width="size"
        :height="size"
        alt="QR Lì Xì Ghế Nóng"
        class="block rounded-lg select-none"
      >
      <div
        v-else
        :style="{ width: `${size}px`, height: `${size}px` }"
        class="flex items-center justify-center rounded-lg bg-neutral-100 text-sm text-neutral-500"
      >
        Đang tạo mã QR...
      </div>
    </div>
    <p v-if="label" class="text-xs font-medium text-[#FFE8B6]/80">
      {{ label }}
    </p>
  </div>
</template>
