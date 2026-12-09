<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { DEFAULT_ROOM_ID } from '../../../shared/constants/lixi'

const secretKey = ref('')
const showKey = ref(false)
const loading = ref(false)
const checking = ref(true)
const errorMsg = ref('')

onMounted(async () => {
  try {
    await $fetch(`/api/admin/state?roomId=${DEFAULT_ROOM_ID}`)
    await navigateTo('/admin', { replace: true })
  } catch {
    checking.value = false
  }
})

async function submitLogin() {
  errorMsg.value = ''
  if (!secretKey.value.trim()) {
    errorMsg.value = 'Vui lòng nhập mã bí mật Chủ Xị'
    return
  }

  loading.value = true
  try {
    await $fetch('/api/admin/login', {
      method: 'POST',
      body: { secretKey: secretKey.value },
    })
    await navigateTo('/admin', { replace: true })
  } catch (err: unknown) {
    const fetchErr = err as { statusMessage?: string; data?: { statusMessage?: string; message?: string } }
    errorMsg.value = fetchErr?.data?.statusMessage || fetchErr?.statusMessage || 'Đăng nhập thất bại, kiểm tra lại mã bí mật!'
  } finally {
    loading.value = false
  }
}
</script>

<template>
  <main class="safe-area-inset flex min-h-dvh items-center justify-center px-4 py-8">
    <div v-if="checking" class="text-sm text-[#FFE8B6]/70">
      Đang kiểm tra phiên Chủ Xị...
    </div>

    <div
      v-else
      class="w-full max-w-sm rounded-3xl border border-[#FFD700]/35 bg-[#2A0606]/90 p-6 shadow-[0_20px_60px_rgba(0,0,0,0.6)]"
    >
      <div class="text-center">
        <span class="text-3xl">🧧</span>
        <h1 class="font-display mt-2 text-2xl font-extrabold text-[#FFD700]">
          Đăng Nhập Chủ Xị
        </h1>
        <p class="mt-1 text-xs text-[#FFE8B6]/70">
          Nhập mã bí mật để tạo QR &amp; quản lý lì xì
        </p>
      </div>

      <form class="mt-6 space-y-4" @submit.prevent="submitLogin">
        <div>
          <label for="admin-secret" class="mb-1.5 block text-xs font-semibold text-[#FFE8B6]">
            Mã bí mật (ADMIN_SECRET_KEY)
          </label>
          <div class="relative">
            <input
              id="admin-secret"
              v-model="secretKey"
              :type="showKey ? 'text' : 'password'"
              autocomplete="current-password"
              placeholder="Nhập mã Chủ Xị..."
              class="w-full rounded-xl border border-[#FFD700]/30 bg-[#1A0505] px-4 py-3 pr-14 text-sm text-[#FFF8E7] placeholder:text-neutral-500 focus:border-[#FFD700] focus:outline-none"
            >
            <button
              type="button"
              class="absolute top-1/2 right-3 -translate-y-1/2 text-xs font-semibold text-[#F4A261]"
              @click="showKey = !showKey"
            >
              {{ showKey ? 'Ẩn' : 'Hiện' }}
            </button>
          </div>
        </div>

        <p v-if="errorMsg" class="rounded-xl bg-[#D90429]/25 px-3 py-2 text-xs font-medium text-[#FFB3B3]">
          {{ errorMsg }}
        </p>

        <button
          type="submit"
          :disabled="loading"
          class="w-full rounded-2xl bg-gradient-to-r from-[#FFD700] to-[#F4A261] py-3.5 text-sm font-extrabold text-[#3B0606] shadow-lg active:scale-[0.98] disabled:opacity-60"
        >
          {{ loading ? 'Đang xác thực...' : 'Vào Bảng Điều Khiển' }}
        </button>
      </form>

      <div class="mt-5 text-center">
        <NuxtLink to="/" class="text-xs text-[#FFE8B6]/60 hover:text-[#FFD700]">
          ← Về trang bìa
        </NuxtLink>
      </div>
    </div>
  </main>
</template>
