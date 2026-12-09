<template>
  <main class="safe-area-inset relative flex min-h-dvh flex-col items-center justify-center overflow-hidden px-5 py-10 text-center">
    <div class="pointer-events-none absolute -top-32 left-1/2 h-96 w-96 -translate-x-1/2 rounded-full bg-[#D90429]/25 blur-3xl" />

    <div class="relative z-10 w-full max-w-md rounded-3xl border border-[#FFD700]/35 bg-[#2A0606]/85 p-7 shadow-[0_24px_70px_rgba(0,0,0,0.65)] backdrop-blur">
      <span class="inline-block rounded-full border border-[#FFD700]/50 bg-[#FFD700]/10 px-4 py-1 text-xs font-bold tracking-[0.2em] text-[#FFD700] uppercase">
        Tết Đinh Mùi 2027
      </span>

      <h1 class="font-display mt-4 bg-gradient-to-b from-[#FFF3B0] via-[#FFD700] to-[#F4A261] bg-clip-text text-4xl font-extrabold text-transparent sm:text-5xl">
        Lì Xì Ghế Nóng
      </h1>

      <p class="mt-3 text-sm leading-relaxed text-[#FFE8B6]/80">
        Quét QR từng lượt — Lắc tụ khí — Cú lừa nghẹt thở &amp; Lời phán AI cực mặn cho buổi tiệc khai xuân.
      </p>

      <div class="mt-8 flex flex-col gap-3.5">
        <NuxtLink
          to="/admin"
          class="flex w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-[#FFD700] to-[#F4A261] px-5 py-4 text-base font-extrabold text-[#3B0606] shadow-lg transition active:scale-[0.98]"
        >
          <span>🧧</span>
          <span>Chủ Xị Tạo QR &amp; Quản Lý</span>
        </NuxtLink>

        <NuxtLink
          to="/screen/tet-2027"
          class="flex w-full items-center justify-center gap-2 rounded-2xl border border-[#FFD700]/45 bg-[#8B0000]/50 px-5 py-3.5 text-sm font-bold text-[#FFE8B6] transition hover:bg-[#8B0000]/75 active:scale-[0.98]"
        >
          <span>📺</span>
          <span>Mở Màn Hình Chiếu TV</span>
        </NuxtLink>
      </div>
    </div>
  </main>
</template>
