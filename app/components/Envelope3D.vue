<script setup lang="ts">
import { computed } from 'vue'

const props = withDefaults(defineProps<{
  state?: 'idle' | 'scanning' | 'shaking' | 'cracking' | 'opened'
  size?: 'md' | 'lg'
  progress?: number
}>(), {
  state: 'idle',
  size: 'md',
  progress: 0,
})

const boxClass = computed(() =>
  props.size === 'lg'
    ? 'w-56 h-76 sm:w-64 sm:h-88'
    : 'w-44 h-60 sm:w-52 sm:h-72',
)
</script>

<template>
  <div class="relative flex items-center justify-center select-none">
    <!-- Outer Festive Halo -->
    <div
      class="pointer-events-none absolute -inset-6 rounded-full blur-2xl transition-all duration-500"
      :class="state === 'opened' || state === 'cracking'
        ? 'bg-[#FFD700]/45 scale-110'
        : state === 'shaking'
          ? 'bg-[#D90429]/55 scale-105'
          : 'bg-[#FFD700]/15'"
    />

    <!-- Envelope Body -->
    <div
      class="relative overflow-hidden rounded-3xl border-2 border-[#FFD700]/75 bg-gradient-to-b from-[#D90429] via-[#9E031A] to-[#6E0010] shadow-[0_20px_50px_rgba(0,0,0,0.65)] transition-transform duration-300"
      :class="[
        boxClass,
        state === 'shaking' ? 'animate-lixi-shake' : '',
        state === 'cracking' ? 'scale-105 animate-lixi-glow' : '',
        state === 'opened' ? 'scale-110 brightness-110' : '',
      ]"
    >
      <!-- Top Flap -->
      <div
        class="absolute inset-x-0 top-0 h-[34%] rounded-b-[45%] border-b-2 border-[#FFD700]/60 bg-gradient-to-b from-[#E51636] to-[#B0041E] shadow-md transition-transform duration-500 origin-top"
        :class="state === 'opened' ? '-translate-y-4 scale-y-75 opacity-80' : ''"
      />

      <!-- Inner Gold Frame -->
      <div class="pointer-events-none absolute inset-3 rounded-2xl border border-[#FFD700]/30" />

      <!-- Scanning Laser Line -->
      <div
        v-if="state === 'scanning'"
        class="pointer-events-none absolute inset-x-2 top-1/2 h-1 -translate-y-1/2 animate-pulse rounded-full bg-[#FFD700] shadow-[0_0_20px_#FFD700]"
      />

      <!-- Center Gold Seal -->
      <div class="relative z-10 flex h-full flex-col items-center justify-center px-4 text-center">
        <div
          class="flex h-20 w-20 items-center justify-center rounded-full border-4 border-[#FFF3B0] bg-gradient-to-br from-[#FFD700] to-[#F4A261] text-[#6E0010] shadow-[0_0_28px_rgba(255,215,0,0.6)] transition-transform duration-300"
          :class="state === 'cracking' ? 'scale-110 rotate-12' : ''"
        >
          <span class="font-display text-3xl font-extrabold">福</span>
        </div>

        <p class="mt-4 text-xs font-bold tracking-[0.22em] text-[#FFD700]/90 uppercase">
          {{ state === 'shaking' ? `Tụ Khí ${Math.round(progress)}%` : 'Đinh Mùi 2027' }}
        </p>
      </div>

      <!-- Crack Lines during Fakeout Upgrade -->
      <svg
        v-if="state === 'cracking'"
        viewBox="0 0 200 280"
        class="pointer-events-none absolute inset-0 z-20 h-full w-full"
      >
        <path
          d="M100 10 L86 72 L114 118 L78 176 L108 232 L95 270"
          fill="none"
          stroke="#FFF3B0"
          stroke-width="4"
          stroke-linecap="round"
        />
        <path
          d="M114 118 L156 142 M86 72 L45 96"
          fill="none"
          stroke="#FFD700"
          stroke-width="3"
          stroke-linecap="round"
        />
      </svg>
    </div>
  </div>
</template>
